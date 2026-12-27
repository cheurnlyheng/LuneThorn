import { z } from "zod";
import { mixSchema, key, type Mix } from "./mix.ts";
export const itemSchema = z.object({
  id: key,
  mix: mixSchema,
  updated: z.number(),
  deleted: z.boolean().optional(),
});
export const librarySchema = z.object({
  items: z.array(itemSchema).max(600),
  favorites: z.array(key).max(500),
  reduced: z.boolean(),
  imports: z.array(key).max(500),
});
export type Library = z.infer<typeof librarySchema>;
export const empty = (): Library => ({
  items: [],
  favorites: [],
  reduced: false,
  imports: [],
});
export function save(
  data: Library,
  mix: Mix,
  id: string = crypto.randomUUID(),
): Library {
  return {
    ...data,
    items: [
      { id, mix, updated: Date.now() },
      ...data.items.filter((x) => x.id !== id),
    ],
  };
}
export function merge(base: Library, local: Library, remote: Library) {
  const items = new Map(remote.items.map((i) => [i.id, i]));
  for (const item of local.items) {
    const before = base.items.find((i) => i.id === item.id),
      other = items.get(item.id);
    if (JSON.stringify(item) === JSON.stringify(before)) continue;
    if (
      other &&
      JSON.stringify(other) !== JSON.stringify(before) &&
      JSON.stringify(other) !== JSON.stringify(item)
    ) {
      const keep = item.deleted ? other : item;
      const mix = {
        ...keep.mix,
        name: keep.mix.name.slice(0, 73) + " (conflict copy)",
      };
      const id = crypto.randomUUID();
      items.set(id, { ...keep, id, mix });
    } else items.set(item.id, item);
  }
  const favorites = new Set(remote.favorites);
  for (const id of base.favorites)
    if (!local.favorites.includes(id)) favorites.delete(id);
  for (const id of local.favorites)
    if (!base.favorites.includes(id)) favorites.add(id);
  return {
    items: [...items.values()].sort((a, b) => b.updated - a.updated),
    favorites: [...favorites],
    reduced: base.reduced === local.reduced ? remote.reduced : local.reduced,
    imports: [...new Set([...remote.imports, ...local.imports])],
  };
}
export function importGuest(remote: Library, guest: Library, id: string) {
  if (remote.imports.includes(id)) return remote;
  return merge(empty(), { ...guest, imports: [id] }, remote);
}
