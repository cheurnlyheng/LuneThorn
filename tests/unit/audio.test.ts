import { describe, it, expect, vi } from "vitest";
import {
  defaults,
  Schedule,
  remaining,
  windGain,
  takeDuration,
  ids,
  type Samples,
} from "../../src/audio/model";
import { Live } from "../../src/audio/live";

describe("event scheduling", () => {
  it.each([0, 0.25, 0.99999])(
    "respects gaps and alternates for random=%f",
    (r) => {
      const schedule = new Schedule(() => r);
      const events = schedule.fill(0, 600);
      let end = 0,
        previous;
      for (const { at, take } of events) {
        expect(at - end).toBeGreaterThanOrEqual(6);
        expect(at - end).toBeLessThanOrEqual(14);
        expect(previous).not.toBe(take);
        end = at + takeDuration;
        previous = take;
      }
      expect(schedule.fill(1, 600)).toEqual([]);
    },
  );
  it("discards missed events, clears a queue and previews immediately", () => {
    const s = new Schedule(() => 0);
    s.fill(0, 60);
    expect(s.fill(200, 205)).toEqual([]);
    expect(s.fill(200, 206)[0].at).toBe(206);
    s.reset(201, true);
    expect(s.fill(201, 201)[0].at).toBe(201);
    s.reset(202);
    expect(s.fill(202, 207)).toEqual([]);
  });
  it("cancels actual pending nodes on mute, leaves both loops running and pauses the clock", async () => {
    const nodes: { stop: ReturnType<typeof vi.fn>; loop: boolean }[] = [];
    const ctx = {
      state: "running",
      currentTime: 10,
      createGain: () => ({
        connect: vi.fn(),
        disconnect: vi.fn(),
        gain: {
          setTargetAtTime: vi.fn(),
          cancelScheduledValues: vi.fn(),
          setValueAtTime: vi.fn(),
          linearRampToValueAtTime: vi.fn(),
        },
      }),
      createBuffer: () => ({ getChannelData: () => new Float32Array(1) }),
      createBufferSource: () => {
        const node = {
          start: vi.fn(),
          stop: vi.fn(),
          loop: false,
          connect: vi.fn(),
          disconnect: vi.fn(),
        };
        nodes.push(node);
        return node;
      },
      suspend: () => {
        ctx.state = "suspended";
      },
      resume: () => {
        ctx.state = "running";
      },
    };
    const samples = Object.fromEntries(
      ids.map((id) => [id, new Float32Array(1)]),
    ) as Samples;
    const live = new Live(
      ctx as unknown as AudioContext,
      samples,
      vi.fn(),
      vi.fn(),
    );
    await live.play(defaults, 15);
    ctx.currentTime += 5;
    await live.pause();
    expect(ctx.state).toBe("suspended");
    expect(remaining(live.time, 15)).toBe(10);
    await live.play(defaults, 15);
    ctx.currentTime += 5;
    expect(remaining(live.time, 15)).toBe(5);
    live.levels({ ...defaults, levels: { ...defaults.levels, thunder: 0 } });
    expect(nodes.filter((n) => n.loop)).toHaveLength(2);
    expect(nodes.length).toBeGreaterThan(3);
    for (const n of nodes) expect(n.stop).toHaveBeenCalledTimes(n.loop ? 0 : 1);
    live.dispose();
    for (const n of nodes) expect(n.stop).toHaveBeenCalledOnce();
  });
});
it("fades the timed wind layer and leaves it off", () => {
  expect(windGain(14.85, 15)).toBeCloseTo(0.5);
  expect(windGain(1800, 15)).toBe(0);
});
