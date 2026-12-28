import { rate } from "../wav";
import { sound } from "../../lib/catalog";
import type { Layer, Mix } from "../../lib/mix";
import { attachSession, reportState } from "../session";
import { channel, output, envelope, nextTake, interval } from "./graph";
import { buffers, loadSamples } from "./samples";

class Track {
  bus: ReturnType<typeof channel>;
  nodes = new Set<AudioBufferSourceNode>();
  clips: AudioBuffer[] = [];
  pcm?: Float32Array[];
  previous = -1;
  next = 0;
  begin = 0;
  end = Infinity;
  dead = false;
  event: boolean;
  private fireOnLoad = false;
  private heldAt?: number;
  // A preview can run the shared clock while the mix is paused.
  hold() {
    this.heldAt ??= this.ctx.currentTime;
    this.clear();
  }
  resume() {
    if (this.heldAt === undefined) return;
    const now = this.ctx.currentTime,
      elapsed = now - this.heldAt;
    this.heldAt = undefined;
    if (!this.pcm) return;
    this.begin += elapsed;
    this.end += elapsed;
    envelope(this.bus.env, this.l, this.begin, this.end, now);
    if (now >= this.end) return;
    if (!this.event)
      this.trigger(now, (now - this.begin) % this.clips[0].duration);
    else this.next = now + interval(this.l);
  }
  constructor(
    public l: Layer,
    private ctx: AudioContext,
    target: GainNode,
  ) {
    this.bus = channel(ctx, target);
    this.bus.update(l, true);
    this.event = sound(l.soundId).event;
  }
  start(samples: Float32Array[]) {
    if (this.dead) return;
    this.pcm = samples;
    this.begin = this.heldAt ?? this.ctx.currentTime;
    this.resetTimer();
    this.refresh();
    if (this.fireOnLoad) this.preview();
  }
  resetTimer() {
    const now = this.heldAt ?? this.ctx.currentTime;
    this.end = this.l.timer ? now + this.l.timer : Infinity;
    envelope(this.bus.env, this.l, this.begin, this.end, now);
  }
  clear() {
    for (const n of this.nodes) {
      n.stop();
      n.disconnect();
    }
    this.nodes.clear();
  }
  private refresh() {
    this.clear();
    this.clips = buffers(this.ctx, this.pcm!, this.l);
    if (this.heldAt !== undefined) return;
    if (!this.event) this.trigger(this.ctx.currentTime);
    this.next = this.ctx.currentTime + interval(this.l);
    this.tick();
  }
  edit(l: Layer) {
    const old = this.l;
    this.l = l;
    this.bus.update(l);
    if (!this.pcm) return;
    if (old.timer !== l.timer) this.resetTimer();
    if (old.fadeIn !== l.fadeIn || old.fadeOut !== l.fadeOut)
      envelope(this.bus.env, l, this.begin, this.end, this.ctx.currentTime);
    if (old.speed !== l.speed || old.pitch !== l.pitch) this.refresh();
    else if (
      this.event &&
      (old.mute !== l.mute ||
        !!old.level !== !!l.level ||
        old.min !== l.min ||
        old.max !== l.max ||
        old.timer !== l.timer)
    ) {
      this.clear();
      this.next = this.ctx.currentTime + interval(l);
      this.tick();
    } else if (
      !this.event &&
      !this.nodes.size &&
      this.end > this.ctx.currentTime
    )
      this.trigger(this.ctx.currentTime);
  }
  trigger(at: number, offset = 0) {
    if (this.heldAt !== undefined) return;
    const node = this.ctx.createBufferSource();
    this.previous = nextTake(this.clips.length, this.previous);
    node.buffer = this.clips[this.previous];
    node.loop = !this.event;
    node.connect(this.bus.input);
    this.nodes.add(node);
    node.onended = () => {
      this.nodes.delete(node);
      node.disconnect();
    };
    node.start(at, offset);
    this.next = at + node.buffer.duration + interval(this.l);
  }
  preview() {
    this.fireOnLoad = !this.pcm;
    if (this.clips.length && this.event && this.end > this.ctx.currentTime) {
      this.clear();
      this.trigger(this.ctx.currentTime);
      this.tick();
    }
  }
  tick() {
    if (this.heldAt !== undefined) return;
    const now = this.ctx.currentTime;
    if (now >= this.end) {
      this.clear();
      return;
    }
    if (!this.event || !this.clips.length || this.l.mute || !this.l.level)
      return;
    if (this.next < now) this.next = now + interval(this.l);
    while (this.next < Math.min(now + 60, this.end)) this.trigger(this.next);
  }
  dispose() {
    this.dead = true;
    this.clear();
    this.bus.disconnect();
    this.pcm = undefined;
    this.clips = [];
  }
}
type Hooks = {
  preview: (id?: string, loading?: boolean, error?: string) => void;
  error: (id: string, err: string) => void;
  status: (playing: boolean) => void;
  clock: (remaining: Record<string, number>) => void;
};
export class StudioPlayer {
  private ctx?: AudioContext;
  private master?: GainNode;
  private tracks = new Map<string, Track>();
  private active = false;
  private ticker?: number;
  private detach?: () => void;
  private scene?: GainNode;
  private version = 0;
  private finishBlend?: () => void;
  private cache = new Map<string, Promise<Float32Array[]>>();
  private name = "";
  private level = 0.62;
  private onPlay = () => {};
  constructor(private hooks: Hooks) {}
  get playing() {
    return this.active;
  }
  volume(n: number) {
    this.level = n / 100;
    this.master?.gain.setTargetAtTime(this.level, this.ctx!.currentTime, 0.018);
  }
  private context() {
    if (!this.ctx) {
      this.ctx = new AudioContext();
      this.master = output(this.ctx);
      this.master.gain.value = this.level;
      this.ctx.onstatechange = () => {
        if (this.ctx?.state !== "running" && this.audition) this.stopPreview();
        if (this.ctx?.state !== "running" && this.active) {
          this.pause();
          this.hooks.error(
            "player",
            "Playback interrupted. Tap Play to resume.",
          );
        }
      };
    }

    return this.ctx;
  }
  private audition?: {
    controller: AbortController;
    node?: AudioBufferSourceNode;
  };
  private resumeAfterPreview = false;
  stopPreview(resume = true) {
    const preview = this.audition;
    if (!preview) return;
    this.audition = undefined;
    preview.controller.abort();
    if (preview.node) {
      preview.node.onended = null;
      preview.node.stop();
      preview.node.disconnect();
    }
    this.hooks.preview();
    const restart = this.resumeAfterPreview;
    this.resumeAfterPreview = false;
    if (resume && restart) this.onPlay();
    else if (resume && !this.active) void this.ctx?.suspend();
  }
  async listen(id: string, source = id) {
    const restart = this.active || this.resumeAfterPreview;
    this.stopPreview(false);
    this.finishBlend?.();
    this.version++;
    if (this.active) {
      this.active = false;
      window.clearInterval(this.ticker);
      this.hooks.status(false);
      reportState("paused");
    }
    this.resumeAfterPreview = restart;
    const controller = new AbortController();
    this.audition = { controller };
    this.hooks.preview(id, true);
    try {
      const ctx = this.context(),
        item = sound(source);
      for (const t of this.tracks.values()) t.hold();
      const [, [samples]] = await Promise.all([
        ctx.resume(),
        loadSamples(
          { ...item, files: item.files.slice(0, 1) },
          controller.signal,
        ),
      ]);
      if (controller.signal.aborted) return;
      const node = ctx.createBufferSource(),
        fade = ctx.createGain();
      const clip = ctx.createBuffer(
        1,
        Math.min(rate * 8, samples.length),
        rate,
      );
      clip.getChannelData(0).set(samples.subarray(0, clip.length));
      node.buffer = clip;
      node.connect(fade).connect(this.master!);
      const now = ctx.currentTime,
        duration = clip.duration,
        level = 0.6;
      fade.gain.setValueAtTime(0, now);
      fade.gain.linearRampToValueAtTime(
        level,
        now + Math.min(duration / 4, 0.015),
      );
      fade.gain.setValueAtTime(
        level,
        now + duration - Math.min(duration / 2, 0.12),
      );
      fade.gain.linearRampToValueAtTime(0, now + duration);
      node.onended = () => {
        if (!controller.signal.aborted) this.stopPreview();
      };
      this.audition = { controller, node };
      node.start();
      this.hooks.preview(id, false);
    } catch {
      if (controller.signal.aborted) return;
      this.stopPreview();
      this.hooks.preview(undefined, false, id);
    }
  }
  private sample(id: string) {
    let pending = this.cache.get(id);
    if (!pending) {
      pending = loadSamples(sound(id));
      this.cache.set(id, pending);
      pending.catch(() => this.cache.delete(id));
    }
    return pending;
  }
  sync(mix: Mix) {
    if (!this.ctx || !this.scene) return;
    if (this.name !== mix.name) {
      this.name = mix.name;
      if (navigator.mediaSession?.metadata)
        navigator.mediaSession.metadata.title = mix.name;
    }
    for (const [id, t] of this.tracks) {
      if (!mix.layers.some((l) => l.id === id && l.soundId === t.l.soundId)) {
        t.dispose();
        this.tracks.delete(id);
      }
    }
    for (const id of this.cache.keys())
      if (!mix.layers.some((l) => l.soundId === id)) this.cache.delete(id);
    for (const l of mix.layers) {
      const current = this.tracks.get(l.id);
      if (current) {
        if (l !== current.l) current.edit(l);
        continue;
      }
      try {
        const t = new Track(l, this.ctx, this.scene);
        if (!this.active && this.audition) t.hold();
        this.tracks.set(l.id, t);
        this.sample(l.soundId)
          .then((pcm) => {
            if (t.dead) return;
            t.start(pcm);
            this.hooks.error(l.id, "");
          })
          .catch(() => {
            if (!t.dead)
              this.hooks.error(l.id, "Could not load " + sound(l.soundId).name);
          });
      } catch {
        this.hooks.error(l.id, "Unavailable · " + l.soundId);
      }
    }
  }
  retry(mix: Mix, id: string) {
    this.tracks.get(id)?.dispose();
    this.tracks.delete(id);
    this.sync(mix);
  }
  private tick = () => {
    const remaining: Record<string, number> = {};
    for (const [id, t] of this.tracks) {
      t.tick();
      if (Number.isFinite(t.end))
        remaining[id] = Math.max(0, Math.ceil(t.end - this.ctx!.currentTime));
    }
    this.hooks.clock(remaining);
  };
  async play(mix: Mix, again: () => void, replace = false) {
    this.stopPreview(false);
    this.onPlay = again;
    if (this.active && !replace) return;
    const version = ++this.version;
    try {
      const ctx = this.context();
      this.detach ??= attachSession(
        () => this.onPlay(),
        () => this.pause(),
        () => {},
        "Lunethorn",
      );
      const resumed = ctx.resume();
      if (!this.scene || replace) {
        this.finishBlend?.();
        const old = this.scene,
          tracks = this.tracks;
        const blend = !!old && this.active;
        if (old) {
          const cleanup = () => {
            for (const t of tracks.values()) t.dispose();
            old.disconnect();
          };
          if (blend) {
            old.gain.setTargetAtTime(0, ctx.currentTime, 0.16);
            const timer = window.setTimeout(() => this.finishBlend?.(), 900);
            this.finishBlend = () => {
              window.clearTimeout(timer);
              this.finishBlend = undefined;
              cleanup();
            };
          } else cleanup();
        }
        this.tracks = new Map();
        this.scene = ctx.createGain();
        this.scene.connect(this.master!);
        if (blend) {
          this.scene.gain.value = 0;
          this.scene.gain.linearRampToValueAtTime(1, ctx.currentTime + 0.65);
        }
      }
      this.sync(mix);
      for (const t of this.tracks.values()) t.resume();
      await resumed;
      if (version !== this.version) return;
      this.active = true;
      this.hooks.status(true);
      reportState("playing");
      window.clearInterval(this.ticker);
      this.ticker = window.setInterval(this.tick, 450);
      this.tick();
    } catch (e) {
      if (version !== this.version) return;
      this.pause();
      this.hooks.error("player", "Playback unavailable. " + String(e));
    }
  }
  preview(id: string) {
    this.tracks.get(id)?.preview();
  }
  pause() {
    this.finishBlend?.();
    this.stopPreview(false);
    this.version++;
    this.active = false;
    this.hooks.status(false);
    reportState("paused");
    window.clearInterval(this.ticker);
    void this.ctx?.suspend();
  }
  reset() {
    this.pause();
    this.detach?.();
    this.detach = undefined;
    this.name = "";
    for (const t of this.tracks.values()) t.dispose();
    this.tracks.clear();
    this.cache.clear();
    this.scene?.disconnect();
    this.scene = undefined;
    this.hooks.clock({});
    reportState("none");
  }
}
