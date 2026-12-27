export const takes = ["low", "roll", "echo"] as const;
export type Take = (typeof takes)[number];
export const ids = ["rain", "wind", ...takes] as const;
export type Asset = (typeof ids)[number];
export type Samples = Record<Asset, Float32Array>;
export const layers = ["rain", "wind", "thunder"] as const;
export type Layer = (typeof layers)[number];
export type Mode = "live" | "media";
export const modeNames = { live: "Web Audio", media: "Media" };
export type Mix = {
  version: 1;
  master: number;
  windSeconds: number;
  levels: Record<Layer, number>;
};
export const defaults: Mix = {
  version: 1,
  master: 60,
  windSeconds: 0,
  levels: { rain: 55, wind: 45, thunder: 50 },
};
export const takeDuration = 4;
export const fade = 0.3;
export const gap = (random = Math.random) => 6 + random() * 8;
export function choose(except?: Take, random = Math.random) {
  const options = takes.filter((t) => t !== except);
  return options[Math.floor(random() * options.length)];
}
export function windGain(time: number, deadline: number | null) {
  return deadline === null
    ? 1
    : Math.max(0, Math.min(1, (deadline - time) / fade));
}
export function remaining(now: number, deadline: number | null) {
  return deadline === null ? null : Math.max(0, Math.ceil(deadline - now));
}
export type Cue = { at: number; take: Take };
export class Schedule {
  private queue: Cue[] = [];
  private previous?: Take;
  private next: number | null = null;
  constructor(private random = Math.random) {}
  reset(now: number, preview = false) {
    this.previous =
      this.queue.filter((e) => e.at <= now).at(-1)?.take ?? this.previous;
    this.queue = [];
    this.next = preview ? now : null;
  }
  fill(now: number, horizon: number) {
    while (this.queue.length && this.queue[0].at <= now)
      this.previous = this.queue.shift()!.take;
    // Re-anchor after a stalled scheduler. Never fire missed sounds in a burst.
    if (this.next === null || this.next < now - 0.5)
      this.next = now + gap(this.random);
    const fresh: Cue[] = [];
    while (this.next <= horizon) {
      const at = Math.max(now, this.next);
      const take = choose(
        this.queue.at(-1)?.take ?? this.previous,
        this.random,
      );
      const cue = { at, take };
      this.queue.push(cue);
      fresh.push(cue);
      this.next = at + takeDuration + gap(this.random);
    }
    return fresh;
  }
}
