import {
  ids,
  Schedule,
  windGain,
  fade,
  type Asset,
  type Layer,
  type Mix,
  type Samples,
} from "./model";
import { rate } from "./wav";

export class Live {
  private master: GainNode;
  private gains: Record<Layer, GainNode>;
  private windEnvelope: GainNode;
  private buffers = {} as Record<Asset, AudioBuffer>;
  private events = new Set<AudioBufferSourceNode>();
  private loops: AudioBufferSourceNode[] = [];
  private schedule = new Schedule();
  private startTime = 0;
  private thunderOn = false;
  constructor(
    private ctx: AudioContext,
    samples: Samples,
    private log: (s: string) => void,
    interrupt: () => void,
  ) {
    this.master = ctx.createGain();
    this.master.connect(ctx.destination);
    const gain = () => {
      const g = ctx.createGain();
      g.connect(this.master);
      return g;
    };
    this.gains = { rain: gain(), wind: gain(), thunder: gain() };
    this.windEnvelope = ctx.createGain();
    this.windEnvelope.connect(this.gains.wind);
    for (const id of ids) {
      const buffer = ctx.createBuffer(1, samples[id].length, rate);
      buffer.getChannelData(0).set(samples[id]);
      this.buffers[id] = buffer;
    }
    ctx.onstatechange = () => {
      log("AudioContext " + ctx.state + " at " + this.time.toFixed(2) + "s");
      if (ctx.state !== "running") interrupt();
    };
  }
  get time() {
    return Math.max(0, this.ctx.currentTime - this.startTime);
  }
  private source(id: Asset, output: GainNode, when: number, loop: boolean) {
    const node = this.ctx.createBufferSource();
    node.buffer = this.buffers[id];
    node.loop = loop;
    node.connect(output);
    node.onended = () => {
      this.events.delete(node);
      node.disconnect();
    };
    node.start(when);
    return node;
  }
  async play(mix: Mix, deadline: number | null) {
    const resume = this.ctx.resume();
    if (!this.loops.length) {
      this.startTime = this.ctx.currentTime;
      this.levels(mix, true);
      this.timer(deadline);
      this.loops = [
        this.source("rain", this.gains.rain, this.startTime, true),
        this.source("wind", this.windEnvelope, this.startTime, true),
      ];
      this.log("Started two loop sources");
    }
    this.tick();
    await resume;
    if (this.ctx.state !== "running")
      throw Error("Audio interrupted. Tap Resume.");
  }
  levels(mix: Mix, initial = false) {
    const adjust = (node: GainNode, value: number) => {
      if (initial) node.gain.value = value / 100;
      else node.gain.setTargetAtTime(value / 100, this.ctx.currentTime, 0.012);
    };
    adjust(this.master, mix.master);
    for (const id of ["rain", "wind", "thunder"] as const)
      adjust(this.gains[id], mix.levels[id]);
    this.thunderOn = mix.levels.thunder > 0;
    if (!this.thunderOn) this.cancelThunder();
  }
  timer(deadline: number | null) {
    const env = this.windEnvelope.gain;
    const t = this.ctx.currentTime;
    env.cancelScheduledValues(t);
    env.setValueAtTime(windGain(this.time, deadline), t);
    if (deadline !== null && deadline > this.time) {
      env.setValueAtTime(1, Math.max(t, this.startTime + deadline - fade));
      env.linearRampToValueAtTime(0, this.startTime + deadline);
    }
  }
  private cancelThunder(preview = false) {
    this.schedule.reset(this.time, preview);
    for (const node of this.events) {
      node.stop();
      node.disconnect();
    }
    this.events.clear();
  }
  preview() {
    this.cancelThunder(true);
    this.tick();
  }
  tick() {
    if (!this.thunderOn) return;
    for (const cue of this.schedule.fill(this.time, this.time + 60)) {
      this.events.add(
        this.source(
          cue.take,
          this.gains.thunder,
          this.startTime + cue.at,
          false,
        ),
      );
      this.log("Scheduled " + cue.take + " at " + cue.at.toFixed(1) + "s");
    }
  }
  pause() {
    return this.ctx.suspend();
  }
  dispose() {
    this.ctx.onstatechange = null;
    this.cancelThunder();
    for (const node of this.loops) {
      node.stop();
      node.disconnect();
    }
    this.master.disconnect();
    void this.ctx.suspend();
  }
}
