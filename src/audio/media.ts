import { ids, Schedule, windGain, type Mix, type Take } from "./model";
import type { Fixtures } from "./assets";
import { header } from "./wav";

export function canSetVolume() {
  try {
    const test = new Audio();
    test.volume = 0.25;
    return test.volume === 0.25;
  } catch {
    return false;
  }
}
function scaled(pcm: Float32Array, value: number) {
  const samples = Int16Array.from(pcm, (n) => Math.round(n * 32767 * value));
  return new Blob([header(samples.length), samples], { type: "audio/wav" });
}

export class Media {
  private elements = new Map<string, HTMLAudioElement>();
  private primary: HTMLAudioElement;
  private schedule = new Schedule();
  private active?: Take;
  private startedAt: number | null = null;
  private elapsed = 0;
  private disposed = false;
  private deadline: number | null = null;
  private mix: Mix;
  readonly fixed: boolean;
  constructor(
    source: Fixtures,
    mix: Mix,
    private log: (s: string) => void,
    interrupt: (message: string) => void,
  ) {
    this.mix = mix;
    this.fixed = !canSetVolume();
    const add = (name: string, file: Blob, loop: boolean) => {
      const el = new Audio(URL.createObjectURL(file));
      el.loop = loop;
      this.elements.set(name, el);
      for (const event of [
        "error",
        "waiting",
        "playing",
        "pause",
        "ended",
        "stalled",
        "play",
      ]) {
        el.addEventListener(event, () => {
          if (this.disposed) return;
          log(name + " " + event + " at " + el.currentTime.toFixed(2) + "s");
          if (event === "play" && this.startedAt === null && !el.paused) {
            el.pause();
            log("Suppressed external single-layer restart. Resume the mix.");
          }
          if (event === "error")
            interrupt(
              "Cannot play " + name + " (media error " + el.error?.code + ").",
            );
          if (
            (el === this.primary || name === "wind") &&
            event === "pause" &&
            el.paused &&
            !el.ended &&
            this.startedAt !== null
          )
            interrupt("Media paused externally. Tap Resume.");
        });
      }
      return el;
    };
    for (const id of ids) {
      const loop = id === "rain" || id === "wind";
      const factor = (mix.master * mix.levels[loop ? id : "thunder"]) / 10000;
      add(
        id,
        this.fixed ? scaled(source.samples[id], factor) : source.blobs[id],
        loop,
      );
    }
    this.primary = this.elements.get("rain")!;
    this.levels(mix);
  }
  get time() {
    return (
      this.elapsed +
      (this.startedAt === null ? 0 : performance.now() / 1000 - this.startedAt)
    );
  }
  async play(mix: Mix, deadline: number | null) {
    this.deadline = deadline;
    this.startedAt = performance.now() / 1000;
    this.levels(mix);
    const pending = [this.primary.play()];
    const wind = this.elements.get("wind");
    if (wind) pending.push(wind.play());
    if (this.active) pending.push(this.elements.get(this.active)!.play());
    await Promise.all(pending);
  }
  pause() {
    this.elapsed = this.time;
    this.startedAt = null;
    for (const el of this.elements.values()) el.pause();
  }
  levels(mix: Mix) {
    this.mix = mix;
    for (const id of ids) {
      const el = this.elements.get(id)!;
      const factor =
        (mix.levels[id === "rain" || id === "wind" ? id : "thunder"] *
          mix.master) /
        10000;
      if (!this.fixed) el.volume = factor;
    }
    this.timer(this.deadline);
    if (!mix.levels.thunder) this.cancelThunder();
  }
  timer(deadline: number | null) {
    this.deadline = deadline;
    const wind = this.elements.get("wind");
    if (!wind) return;
    const value = windGain(this.time, deadline);
    wind.muted = value === 0;
    if (!this.fixed)
      wind.volume = (value * this.mix.master * this.mix.levels.wind) / 10000;
  }
  private cancelThunder(preview = false) {
    this.schedule.reset(this.time, preview);
    if (this.active) {
      const el = this.elements.get(this.active)!;
      el.pause();
      el.currentTime = 0;
      this.active = undefined;
    }
  }
  preview() {
    this.cancelThunder(true);
    this.tick();
  }
  tick() {
    this.timer(this.deadline);
    if (!this.mix.levels.thunder) return;
    const now = this.time;
    for (const { take, at } of this.schedule.fill(now, now)) {
      this.log("Requested " + take + " at " + at.toFixed(1) + "s");
      const el = this.elements.get(take)!;
      if (this.active) this.elements.get(this.active)!.pause();
      this.active = take;
      el.onended = () => {
        if (this.active === take) this.active = undefined;
      };
      el.currentTime = 0;
      void el.play().catch((error) => {
        if (!this.disposed && this.startedAt !== null && this.active === take) {
          this.active = undefined;
          this.log("Thunder failed: " + error);
        }
      });
    }
  }
  dispose() {
    this.disposed = true;
    this.pause();
    for (const el of this.elements.values()) {
      URL.revokeObjectURL(el.src);
      el.removeAttribute("src");
      el.load();
    }
    this.elements.clear();
  }
}
