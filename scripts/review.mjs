import { readFileSync, writeFileSync } from "node:fs";
import { builtins } from "../src/lib/catalog.ts";
import { createHash } from "node:crypto";
import assert from "node:assert/strict";
import { fieldBytes } from "../src/lib/fieldBytes.ts";
const rows = ["id,take,seconds,rmsDBFS,peakDBFS,joinDelta,sha256"];
const seen = new Set();
for (const s of builtins) {
  let total = 0;
  for (const [i, url] of s.files.entries()) {
    const b = readFileSync("public" + url);
    const pcm = new Int16Array(b.buffer, b.byteOffset, b.length / 2);
    const digest = createHash("sha256").update(b).digest("hex");
    assert(!seen.has(digest), "Duplicate " + url);
    seen.add(digest);
    const rms =
      Math.sqrt(pcm.reduce((v, x) => v + x * x, 0) / pcm.length) / 32768;
    const peak = pcm.reduce((v, x) => Math.max(v, Math.abs(x)), 0) / 32768;
    const seam = Math.abs(pcm[0] - pcm.at(-1)) / 32768;
    const db = (x) => (20 * Math.log10(x)).toFixed(2);
    assert.equal(b.length, fieldBytes[s.id]?.[i] ?? s.bytes, url);
    total += b.length;
    assert(pcm.length >= 16000 && pcm.length <= 16000 * 60, url);
    if (s.event) assert.equal(seam, 0, url);
    if (s.version === 3) {
      assert(peak < 0.36, "Unexpected peak in " + url);
      if (!s.event) {
        // Compare the join to the ordinary sample-to-sample changes in this loop.
        let energy = 0;
        for (let j = 1; j < pcm.length; j++) {
          energy += (pcm[j] - pcm[j - 1]) ** 2;
        }
        const step = Math.sqrt(energy / (pcm.length - 1)) / 32768;
        assert(seam < 5 * step, "Abrupt loop join in " + url);
      }
    }
    assert(rms > 0.015 && peak < 0.72 && seam < 0.32, "Check " + url);
    rows.push(
      [
        s.id,
        url,
        pcm.length / 16000,
        db(rms),
        db(peak),
        seam.toFixed(5),
        digest,
      ].join(","),
    );
  }
  assert.equal(total, s.bytes, s.id);
}
writeFileSync("docs/audio-review.csv", rows.join("\n") + "\n");
console.log(builtins.length, "sounds,", seen.size, "unique clips verified");
