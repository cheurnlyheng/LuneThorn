import {
  copyFileSync,
  mkdirSync,
  readdirSync,
  writeFileSync,
  readFileSync,
} from "node:fs";
import { builtins } from "../src/lib/catalog.ts";
import { fieldBytes } from "../src/lib/fieldBytes.ts";
import { rate as hz } from "../src/audio/wav.ts";

// Preserve the original four noise colors and their existing offline downloads.
function noise(id) {
  const color = [
    "white-noise",
    "pink-noise",
    "brown-noise",
    "green-noise",
  ].indexOf(id);
  if (color < 0) throw Error("Unknown noise " + id);
  const index = 56 + color;
  let seed = 73921 + index * 775;
  const n = hz * 12,
    data = new Float32Array(n);
  let a = 0,
    b = 0,
    c = 0,
    d = 0,
    slow = 0;
  for (let i = 0; i < n + hz; i++) {
    seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
    const x = seed / 2147483648 - 1;
    a += 0.35 * (x - a);
    b += 0.08 * (x - b);
    c += 0.018 * (x - c);
    d += 0.005 * (x - d);
    slow += 0.0008 * (x - slow);
    const y = [
      x,
      0.18 * x + 0.48 * a + b + c * 1.8 + d * 3,
      d + slow * 2,
      b - c,
    ][color];
    if (i < n) data[i] = y;
    else {
      const f = (i - n) / hz;
      data[i - n] = data[i - n] * f + y * (1 - f);
    }
  }
  const rms = Math.sqrt(data.reduce((sum, x) => sum + x * x, 0) / n);
  const scale = 0.048 / rms;
  return Buffer.from(
    Int16Array.from(data, (x) =>
      Math.round(0.56 * Math.tanh((x * scale) / 0.56) * 32767),
    ).buffer,
  );
}

mkdirSync("public/sounds", { recursive: true });
// A cached app and the hosted catalog may switch releases at different times.
// Serve both generations on demand. The offline shell excludes /sounds/.
const current = new Set(builtins.flatMap((s) => s.files));
for (const file of readdirSync("assets/delivery")) {
  if (/-[23]-\d+\.pcm$/.test(file) && !current.has("/sounds/" + file))
    copyFileSync("assets/delivery/" + file, "public/sounds/" + file);
}
for (const s of builtins) {
  for (const [i, url] of s.files.entries()) {
    const bytes =
      s.category === "Noise"
        ? noise(s.id)
        : readFileSync("assets/delivery/" + url.split("/").pop());
    if (bytes.length !== (fieldBytes[s.id]?.[i] ?? s.bytes))
      throw Error("Invalid delivery size for " + url);
    writeFileSync("public" + url, bytes);
  }
}
