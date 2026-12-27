import type { Layer } from "../../lib/mix";
const impulses = new WeakMap<BaseAudioContext, AudioBuffer>();
function room(ctx: BaseAudioContext) {
  let buffer = impulses.get(ctx);
  if (!buffer) {
    const n = Math.floor(ctx.sampleRate * 0.7);
    buffer = ctx.createBuffer(1, n, ctx.sampleRate);
    const data = buffer.getChannelData(0);
    let seed = 17;
    for (let i = 0; i < n; i++) {
      seed = Math.imul(seed, 16807) | 0;
      data[i] = (seed / 2147483648) * (1 - i / n) ** 3;
    }
    impulses.set(ctx, buffer);
  }
  return buffer;
}
export function output(ctx: BaseAudioContext) {
  const master = ctx.createGain(),
    limit = ctx.createDynamicsCompressor();
  limit.threshold.value = -9;
  limit.ratio.value = 12;
  limit.knee.value = 6;
  limit.attack.value = 0.003;
  master.connect(limit).connect(ctx.destination);
  return master;
}
export function channel(ctx: BaseAudioContext, target: AudioNode) {
  const input = ctx.createGain(),
    tone = ctx.createBiquadFilter(),
    pan = ctx.createStereoPanner(),
    gain = ctx.createGain(),
    env = ctx.createGain();
  const wet = ctx.createGain();
  let reverb: ConvolverNode | undefined;
  tone.type = "lowpass";
  input.connect(tone).connect(pan).connect(gain).connect(env).connect(target);
  function update(l: Layer, initial = false) {
    function set(p: AudioParam, x: number) {
      if (initial) p.value = x;
      else p.setTargetAtTime(x, ctx.currentTime, 0.018);
    }
    set(gain.gain, l.mute ? 0 : (l.level / 100) * (1 - 0.007 * l.distance));
    set(
      tone.frequency,
      Math.min(
        ctx.sampleRate * 0.47,
        (l.environment === "indoors" ? 4400 : 14000) *
          Math.pow(0.07, l.distance / 100),
      ),
    );
    set(pan.pan, l.pan / 100);
    if (l.reverb && !reverb) {
      reverb = ctx.createConvolver();
      reverb.buffer = room(ctx);
      tone.connect(reverb).connect(wet).connect(pan);
    }
    set(wet.gain, l.reverb / 100);
  }
  return {
    input,
    env: env.gain,
    update,
    disconnect: () => {
      env.disconnect();
      input.disconnect();
      reverb?.disconnect();
    },
  };
}
export function envelope(
  param: AudioParam,
  l: Layer,
  start: number,
  end: number,
  now: number,
) {
  const attack = Math.min(l.fadeIn, (end - start) / 2),
    release = Math.min(l.fadeOut, (end - start) / 2);
  param.cancelScheduledValues(now);
  const level = Math.max(
    0,
    Math.min(
      1,
      (now - start) / Math.max(0.001, attack),
      (end - now) / Math.max(0.001, release),
    ),
  );
  param.setValueAtTime(now === start && !attack ? 1 : level, now);
  if (start + attack > now) param.linearRampToValueAtTime(1, start + attack);
  if (Number.isFinite(end) && end > now) {
    if (end - release > now) param.setValueAtTime(1, end - release);
    param.linearRampToValueAtTime(0, end);
  }
}
export function nextTake(count: number, prev = -1) {
  if (prev < 0 || count < 2) return Math.floor(Math.random() * count);
  return (prev + 1 + Math.floor(Math.random() * (count - 1))) % count;
}
export const interval = (l: Layer) => l.min + Math.random() * (l.max - l.min);
