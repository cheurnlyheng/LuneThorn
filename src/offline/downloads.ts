import { create } from "zustand";
import { read, write } from "../stores/library";
import { catalog, type Sound } from "../lib/catalog";
import { notify } from "../stores/studio";
const bucket = "lunethorn-audio-v1";
type Stored = { sound: Sound; sizes: number[] };
type State = {
  saved: Record<string, number>;
  progress: Record<string, number>;
  errors: Record<string, string>;
  ready: boolean;
};
export const useDownloads = create<State>(() => ({
  saved: {},
  progress: {},
  errors: {},
  ready: false,
}));
const set = useDownloads.setState,
  get = useDownloads.getState;
const inflight = new Map<string, AbortController>();
// A scan may finish after a download, a removal or a newer scan.
// Never let an older view of Cache Storage overwrite a completed action.
let revision = 0;
let scan = 0;
const storage = (id: string) => "download:" + id;
export function estimate(s: Sound) {
  return s.bytes || s.files.length * 32000 * (s.event ? 4 : 12);
}
export async function checkDownloads() {
  const start = revision;
  const current = ++scan;
  const saved: Record<string, number> = {};
  try {
    const cache = await caches.open(bucket);
    await Promise.all(
      Array.from(catalog.values(), async (s) => {
        const meta = await read<Stored>(storage(s.id));
        if (!meta || meta.sound.version !== s.version) return;
        const actual = await Promise.all(
          s.files.map(async (file, i) => {
            const r = await cache.match(file);
            return r && (await r.arrayBuffer()).byteLength === meta.sizes[i]
              ? meta.sizes[i]
              : 0;
          }),
        );
        if (actual.every(Boolean))
          saved[s.id] = actual.reduce((a, b) => a + b, 0);
      }),
    );
  } finally {
    if (current === scan) {
      if (start === revision) set({ saved, ready: true });
      else if (!inflight.size) await checkDownloads();
    }
  }
}
export function cancelDownload(id: string) {
  inflight.get(id)?.abort();
}
export async function download(s: Sound) {
  if (inflight.has(s.id)) return;
  const ctrl = new AbortController();
  inflight.set(s.id, ctrl);
  const progress = (n: number) =>
    set((v) => ({ progress: { ...v.progress, [s.id]: n } }));
  progress(0);
  set((v) => ({ errors: { ...v.errors, [s.id]: "" } }));
  try {
    const cache = await caches.open(bucket);
    const old = await read<Stored>(storage(s.id));
    const sizes: number[] = [];
    try {
      for (const file of s.files) {
        const result = await fetch(file, {
          signal: ctrl.signal,
          cache: "reload",
        });
        if (!result.ok) throw Error("File unavailable");
        const bytes = await result.arrayBuffer();
        if (!bytes.byteLength || bytes.byteLength % 2)
          throw Error("Incomplete download");
        sizes.push(bytes.byteLength);
        await cache.put(
          file,
          new Response(bytes, {
            headers: {
              "Content-Type": "application/octet-stream",
              "Content-Length": String(bytes.byteLength),
            },
          }),
        );
        progress(Math.round((100 * sizes.length) / s.files.length));
      }
      if (
        ctrl.signal.aborted ||
        sizes.reduce((a, b) => a + b, 0) !== estimate(s)
      )
        throw Error("Incomplete download");
      await write(storage(s.id), { sound: s, sizes });
      if (old)
        for (const f of old.sound.files)
          if (!s.files.includes(f)) await cache.delete(f);
      revision++;
      set((v) => ({ saved: { ...v.saved, [s.id]: estimate(s) } }));
    } catch (e) {
      for (const f of s.files) await cache.delete(f);
      throw e;
    }
  } catch {
    if (!ctrl.signal.aborted)
      set((v) => ({
        errors: {
          ...v.errors,
          [s.id]: "Download failed. Check storage and connection.",
        },
      }));
  } finally {
    inflight.delete(s.id);
    progress(-1);
    if (!inflight.size && !get().ready) await checkDownloads().catch(() => {});
  }
}
export async function removeDownload(s: Sound) {
  try {
    const cache = await caches.open(bucket);
    for (const file of s.files) await cache.delete(file);
    await write(storage(s.id), null);
    revision++;
    const saved = { ...get().saved };
    delete saved[s.id];
    set({ saved });
  } catch {
    notify("Could not remove download.");
  }
}
