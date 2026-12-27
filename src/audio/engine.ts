import { state, update, log } from "../stores/test";
import { loadFixtures, type Fixtures } from "./assets";
import { Live } from "./live";
import { Media, canSetVolume } from "./media";
import { remaining, modeNames, type Mode, type Mix } from "./model";
import { attachSession, reportState } from "./session";

class TestEngine {
  private assets?: Fixtures;
  private ctx?: AudioContext;
  private backend?: Live | Media;
  private generation = 0;
  private interval?: number;
  private timeout?: number;
  private detach?: () => void;
  private deadline: number | null = null;
  private lastTick = 0;

  async load() {
    const generation = ++this.generation;
    update({ status: "loading", error: "" });
    try {
      const assets = await loadFixtures();
      if (this.generation !== generation) return;
      this.assets = assets;
      update({ status: "ready" });
      log(navigator.userAgent);
      log(
        "Mode " +
          modeNames[state().mode] +
          " · " +
          (matchMedia("(display-mode: standalone)").matches
            ? "standalone"
            : "browser") +
          " · WAV " +
          (new Audio().canPlayType("audio/wav") || "unsupported"),
      );
    } catch (e) {
      if (generation === this.generation)
        update({ status: "failed", error: String(e) });
    }
  }
  private clear() {
    this.generation++;
    window.clearInterval(this.interval);
    window.clearTimeout(this.timeout);
    this.backend?.dispose();
    this.backend = undefined;
    this.detach?.();
    this.detach = undefined;
    reportState("none");
  }
  reset(mode = state().mode) {
    this.clear();
    this.deadline = state().mix.windSeconds || null;
    if (this.deadline) log("Wind deadline " + this.deadline + "s");
    update({
      mode,
      status: this.assets ? "ready" : "failed",
      error: "",
      seconds: 0,
      left: this.deadline,
      fixed: mode === "media" && !canSetVolume(),
    });
    log("Reset · " + modeNames[mode]);
  }
  close() {
    this.clear();
    this.assets = undefined;
    void this.ctx?.close();
    this.ctx = undefined;
  }
  edit(mix: Mix) {
    if (this.backend && state().fixed) return;
    const prev = state().mix;
    update({ mix });
    if (mix.windSeconds !== prev.windSeconds) {
      this.deadline = mix.windSeconds
        ? (this.backend?.time ?? 0) + mix.windSeconds
        : null;
      this.backend?.timer(this.deadline);
      update({ left: mix.windSeconds || null });
      log(
        this.deadline
          ? "Wind deadline " + this.deadline.toFixed(2) + "s"
          : "Wind timer off",
      );
    } else {
      this.backend?.levels(mix);
      if (!mix.levels.thunder && prev.levels.thunder) log("Thunder cancelled");
    }
  }
  private tick = () => {
    const player = this.backend;
    if (!player || state().status !== "playing") return;
    const now = player.time;
    if (performance.now() - this.lastTick > 2000)
      log(
        "Callback gap " +
          ((performance.now() - this.lastTick) / 1000).toFixed(1) +
          "s · clock " +
          now.toFixed(1) +
          "s",
      );
    this.lastTick = performance.now();
    player.tick();
    const left = remaining(now, this.deadline);
    if (left === 0 && state().left !== 0)
      log("Wind deadline observed at " + now.toFixed(1) + "s");
    if (Math.floor(now) !== state().seconds || left !== state().left)
      update({ seconds: Math.floor(now), left });
  };
  preview() {
    if (state().status === "playing" && state().mix.levels.thunder) {
      this.backend?.preview();
      log("Preview requested");
    }
  }
  private interrupt = (message: string) => {
    if (!["playing", "starting"].includes(state().status)) return;
    log(message);
    this.pause();
    update({ error: message });
  };
  async play() {
    const { mode, status, mix } = state();
    if (!this.assets || !["ready", "paused"].includes(status)) return;
    const generation = ++this.generation;
    update({ status: "starting", error: "" });
    try {
      this.detach ??= attachSession(
        () => void this.play(),
        () => this.pause(),
        log,
      );
      if (!this.backend) {
        if (mode === "live") {
          if (typeof AudioContext === "undefined")
            throw Error("Web Audio unavailable in this browser. Try Media.");
          this.ctx ??= new AudioContext();
          this.backend = new Live(this.ctx, this.assets.samples, log, () => {
            if (state().status === "playing")
              this.interrupt("Audio interrupted. Tap Resume.");
          });
        } else this.backend = new Media(this.assets, mix, log, this.interrupt);
      }
      this.timeout = window.setTimeout(
        () => this.interrupt("Playback did not start. Tap Resume."),
        5000,
      );
      await this.backend.play(mix, this.deadline);
      if (generation !== this.generation) return;
      window.clearTimeout(this.timeout);
      log(
        (status === "paused" ? "Resumed " : "Started ") +
          modeNames[mode] +
          " · " +
          JSON.stringify(mix),
      );
      update({ status: "playing" });
      reportState("playing");
      this.lastTick = performance.now();
      this.interval = window.setInterval(this.tick, 100);
      this.tick();
    } catch (e) {
      if (generation !== this.generation) return;
      this.interrupt(
        "Playback failed: " + String(e) + " · Tap Resume or reset.",
      );
    }
  }
  pause() {
    if (!["starting", "playing"].includes(state().status)) return;
    this.generation++;
    window.clearInterval(this.interval);
    window.clearTimeout(this.timeout);
    update({ status: "paused" });
    reportState("paused");
    const paused = this.backend?.pause();
    if (paused) void paused.catch((e) => log("Audio suspend failed: " + e));
    log("Paused at " + (this.backend?.time ?? 0).toFixed(2) + "s");
  }
}
export const engine = new TestEngine();
