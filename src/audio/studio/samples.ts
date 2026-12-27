import { rate } from "../wav";
import type { Layer } from "../../lib/mix";
import type { Sound } from "../../lib/catalog";

export async function loadSamples(sound: Sound, signal?: AbortSignal) {
  return Promise.all(
    sound.files.map(async (url) => {
      const result = await fetch(url, { cache: "no-store", signal });
      if (!result.ok) throw Error("Unavailable");
      const data = await result.arrayBuffer();
      if (
        data.byteLength < 800 ||
        data.byteLength > rate * 2 * 60 ||
        data.byteLength % 2
      )
        throw Error("Invalid clip");
      // Convert directly into one allocation, even for long field recordings.
      const pcm = new Int16Array(data);
      const samples = new Float32Array(pcm.length);
      for (let i = 0; i < pcm.length; i++) samples[i] = pcm[i] / 32768;
      return samples;
    }),
  );
}
// Overlap-add grains at fixed output hops. Pitch determines sampling inside a
// grain. Speed determines how far the next grain travels through the source.
export function transform(
  pcm: Float32Array,
  { pitch, speed }: Pick<Layer, "pitch" | "speed">,
) {
  if (!pitch && speed === 1) return pcm;
  const ratio = 2 ** (pitch / 12),
    hop = 512,
    n = pcm.length;
  const output = new Float32Array(Math.round(n / speed));
  for (let t = -hop; t < output.length; t += hop) {
    for (let k = 0; k < hop * 2; k++) {
      const i = t + k;
      if (i < 0 || i >= output.length) continue;
      const p = (((t * speed + k * ratio) % n) + n) % n;
      const j = Math.floor(p),
        f = p - j;
      output[i] +=
        (pcm[j] * (1 - f) + pcm[(j + 1) % n] * f) *
        (0.5 - 0.5 * Math.cos((Math.PI * k) / hop));
    }
  }
  return output;
}
export function buffers(
  ctx: BaseAudioContext,
  source: Float32Array[],
  layer: Layer,
) {
  return source.map((pcm) => {
    const data = transform(pcm, layer);
    const b = ctx.createBuffer(1, data.length, rate);
    b.getChannelData(0).set(data);
    return b;
  });
}
