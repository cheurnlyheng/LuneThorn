import { sync } from "./sync";
import { create } from "zustand";
import { openDB } from "idb";
import { empty, save, type Library } from "../lib/library";
import type { Mix } from "../lib/mix";
import { notify } from "./studio";
type State = {
  data: Library;
  recent: Mix[];
  status: string;
  owner: string;
  email: string;
  loaded: boolean;
  admin: boolean;
};
export const useLibrary = create<State>(() => ({
  data: empty(),
  recent: [],
  status: "On this device",
  owner: "guest",
  email: "",
  loaded: false,
  admin: false,
}));
export const lib = useLibrary.getState,
  patch = useLibrary.setState;
let connection: ReturnType<typeof openDB> | undefined;
function db() {
  return (connection ??= openDB("lunethorn", 1, {
    upgrade(db) {
      db.createObjectStore("records");
    },
  }));
}
export async function read<T>(key: string): Promise<T | undefined> {
  return (await db()).get("records", key);
}
export async function write(key: string, data: unknown) {
  await (await db()).put("records", data, key);
}
export async function drop(key: string) {
  await (await db()).delete("records", key);
}
export async function loadLibrary() {
  try {
    const data = (await read("claim"))
        ? empty()
        : (await read<Library>("lib:guest")) || empty(),
      recent = (await read<Mix[]>("recent:guest")) || [];
    patch({ data, recent, loaded: true });
  } catch {
    patch({ loaded: true, status: "Storage unavailable" });
  }
}
export async function updateLibrary(data: Library) {
  const { owner, data: previous } = lib();
  patch({ data });
  try {
    await write("lib:" + owner, data);
    if (owner !== "guest") void sync();
    return true;
  } catch {
    if (lib().owner === owner && lib().data === data)
      patch({ status: "Storage unavailable", data: previous });
    return false;
  }
}
export async function saveMix(mix: Mix, id?: string) {
  if (!lib().loaded || lib().owner === "guest") return false;
  const saved = await updateLibrary(save(lib().data, mix, id));
  notify(
    saved
      ? "Mix saved to My Library."
      : "Couldn’t save this mix. Check device storage and try again.",
  );
  return saved;
}
export function favorite(id: string) {
  const { data, loaded, owner } = lib();
  if (!loaded || owner === "guest") return;
  return updateLibrary({
    ...data,
    favorites: data.favorites.includes(id)
      ? data.favorites.filter((s) => s !== id)
      : [...data.favorites, id],
  });
}
export function remember(mix: Mix) {
  const recent = [
    mix,
    ...lib().recent.filter((m) => m.name !== mix.name),
  ].slice(0, 8);
  patch({ recent });
  void write("recent:" + lib().owner, recent).catch(() => {});
}
