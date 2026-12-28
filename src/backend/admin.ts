import { z } from "zod";
import { builtins, type Sound } from "../lib/catalog.ts";
import { scenes, illustrations, asMix, type Preset } from "../lib/presets.ts";
import { key, mixSchema } from "../lib/mix.ts";
import { Problem, type Actor, type Repository } from "./api.ts";
export type MediaStore = {
  put: (path: string, bytes: Uint8Array) => Promise<void>;
  get: (path: string) => Promise<Uint8Array | null>;
};
export type Source = {
  creator: string;
  source: string;
  license: string;
  acquired: string;
  proof: string;
  approved: boolean;
};
export type Draft = {
  id: string;
  published?: Sound;
  draft?: Sound;
  retired?: boolean;
  source?: Source;
  draftSource?: Source;
};
export type Catalog = { sounds: Sound[]; presets: Preset[] };
export type AdminData = Catalog & {
  records: Draft[];
  usage: Record<string, number>;
};
const text = z.string().trim().min(1).max(500);
const source = z.object({
  creator: text,
  source: text,
  license: text,
  acquired: text,
  proof: text,
  approved: z.boolean(),
});
const defaults = z
  .object({
    min: z.number().min(2).max(600),
    max: z.number().min(2).max(600),
    fadeIn: z.number().min(0).max(30),
    fadeOut: z.number().min(0).max(30),
  })
  .refine((v) => v.min <= v.max);
const meta = z.object({
  defaults: defaults.optional(),
  name: text.max(75),
  category: text.max(35),
  tags: z.string().max(200),
  art: key,
  level: z.number().min(0).max(100),
  event: z.boolean(),
});
export async function collection(repo: Repository) {
  const records: Draft[] = (await repo.list("sound:")).map((r) => r.value);
  const sounds = new Map(builtins.map((s) => [s.id, s]));
  for (const r of records) {
    if (r.retired) sounds.delete(r.id);
    else if (r.published) sounds.set(r.id, r.published);
  }
  const presets = new Map(scenes.map((s) => [s.art, s]));
  for (const r of await repo.list("preset:")) presets.set(r.value.art, r.value);
  return { sounds: [...sounds.values()], presets: [...presets.values()] };
}
export async function mediaFile(
  repo: Repository,
  media: MediaStore,
  path: string,
  actor: Actor | null,
) {
  const parsed = /^media\/([a-z0-9-]+)\/(\d+)\.pcm$/.exec(path);
  if (!parsed) return null;
  const row = await repo.get("sound:" + parsed[1]);
  if (!row) return null;
  const { draft, published, retired } = row.value;
  if (
    !(actor?.admin && draft?.version === Number(parsed[2])) &&
    (retired || published?.version !== Number(parsed[2]))
  )
    return null;
  return media.get(path);
}
export async function admin(
  repo: Repository,
  actor: Actor | null,
  path: string,
  input: unknown,
  media?: MediaStore,
) {
  if (path === "catalog") return collection(repo);
  if (!actor?.admin) throw new Problem(403, "Owner access required.");
  const { sounds, presets } = await collection(repo);
  if (path === "admin") {
    const usage: Record<string, number> = {};
    for (const library of await repo.list("library:"))
      for (const item of library.value.items)
        if (!item.deleted)
          for (const l of item.mix.layers)
            usage[l.soundId] = (usage[l.soundId] || 0) + 1;
    return {
      sounds,
      presets,
      usage,
      records: (await repo.list("sound:")).map((r) => r.value),
    };
  }
  if (path === "admin/preset" || path === "admin/create-scene") {
    const creating = path === "admin/create-scene";
    const { use, artwork, ...fields } = z
      .looseObject({
        use: z.enum(["Focus", "Relax", "Sleep"]),
        artwork: key.optional(),
      })
      .parse(input);
    const mix = mixSchema.parse(fields);
    if (
      !mix.layers.length ||
      mix.layers.some((l) => !sounds.find((s) => s.id === l.soundId))
    )
      throw new Problem(400, "Select published sounds.");
    const current = presets.find((p) => p.art === mix.art);
    if (creating && (current || !z.uuid().safeParse(mix.art).success))
      throw new Problem(409, "Choose a new scene before publishing.");
    if (!creating && !current)
      throw new Problem(404, "Scene no longer available.");
    if (
      presets.some(
        (p) =>
          p.art !== mix.art && p.name.toLowerCase() === mix.name.toLowerCase(),
      )
    )
      throw new Problem(409, "A scene with that name already exists.");
    const cover = artwork ?? current?.artwork ?? mix.art;
    if (!Object.hasOwn(illustrations, cover))
      throw new Problem(400, "Choose a scene illustration.");
    const k = "preset:" + mix.art,
      r = creating ? null : await repo.get(k);
    if (
      !(await repo.put(k, { ...asMix(mix), artwork: cover, use }, r?.rev || 0))
    )
      throw new Problem(409, "Refresh to edit this scene.");
    return { ok: true };
  }
  const { id } = z.object({ id: key }).parse(input);
  const k = "sound:" + id,
    r = await repo.get(k);
  const current: Draft = r?.value || { id };
  const published = current.published || builtins.find((s) => s.id === id);
  let next: Draft;
  if (path === "admin/upload") {
    const { details, rights, pcm } = z
      .object({
        details: meta,
        rights: source,
        pcm: z.string().min(1080).max(2600000),
      })
      .parse(input);
    const bytes = Uint8Array.from(atob(pcm), (x) => x.charCodeAt(0));
    if (
      !media ||
      bytes.length % 2 ||
      bytes.length > 1920000 ||
      bytes.length < 800
    )
      throw new Problem(400, "Use a valid clip up to 60 seconds.");
    const version = Date.now();
    const file = "media/" + id + "/" + version + ".pcm";
    await media.put(file, bytes);
    await repo.put("source:" + id + ":" + version, rights, 0);
    next = {
      ...current,
      draft: {
        ...details,
        id,
        version,
        bytes: bytes.length,
        files: ["/api/" + file],
      },
      draftSource: rights,
    };
  } else if (path === "admin/verify") {
    if (!current.draft || !current.draftSource)
      throw new Problem(400, "No draft.");
    next = {
      ...current,
      draftSource: { ...current.draftSource, approved: true },
    };
  } else if (path === "admin/publish") {
    if (!current.draft || !current.draftSource?.approved)
      throw new Problem(
        400,
        "Verify hosting, mixing and offline rights first.",
      );
    next = { id, published: current.draft, source: current.draftSource };
  } else if (path === "admin/retire") {
    if (!published) throw new Problem(404, "Sound unavailable.");
    const refs = presets
      .filter((p) => p.layers.some((l) => l.soundId === id))
      .map((p) => p.name);
    if (refs.length)
      throw new Problem(
        409,
        "Replace this sound in " + refs.join(", ") + " first.",
      );
    next = { ...current, retired: true };
  } else if (path === "admin/restore") {
    next = { ...current, retired: false };
  } else throw new Problem(404, "Unknown admin action.");
  if (!(await repo.put(k, next, r?.rev || 0)))
    throw new Problem(409, "Refresh before editing again.");
  return { ok: true };
}
