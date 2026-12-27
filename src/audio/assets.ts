import { ids, type Asset, type Samples } from "./model";
import { header, rate } from "./wav";
export type Fixtures = { blobs: Record<Asset, Blob>; samples: Samples };
export async function loadFixtures(): Promise<Fixtures> {
  const blobs = {} as Fixtures["blobs"],
    samples = {} as Samples;
  const missing: string[] = [];
  await Promise.all(
    ids.map(async (id) => {
      try {
        const response = await fetch("/fixtures/" + id + ".pcm");
        if (!response.ok) throw Error();
        const bytes = await response.arrayBuffer();
        const seconds = id === "rain" ? 10 : id === "wind" ? 12 : 4;
        if (bytes.byteLength !== seconds * rate * 2) throw Error();
        samples[id] = Float32Array.from(
          new Int16Array(bytes),
          (n) => n / 32768,
        );
        blobs[id] = new Blob([header(samples[id].length), bytes], {
          type: "audio/wav",
        });
      } catch {
        missing.push(id);
      }
    }),
  );
  if (missing.length)
    throw Error(
      "Missing or invalid audio: " +
        missing.join(", ") +
        ". Reconnect and retry.",
    );
  return { blobs, samples };
}
