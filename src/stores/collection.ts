import { create } from "zustand";
import { api } from "../lib/client";
import { catalog } from "../lib/catalog";
import { scenes } from "../lib/presets";
import { read, write } from "./library";
import type { Catalog } from "../backend/admin";
export const useCollection = create(() => ({ revision: 0 }));
export async function refreshCatalog() {
  let result: Catalog | undefined;
  try {
    result = await api<Catalog>("catalog");
    void write("published", result).catch(() => {});
  } catch {
    result = await read<Catalog>("published").catch(() => undefined);
  }
  if (!result) return;
  if (
    !result.sounds.every((s) =>
      s.files.every((f) =>
        /^\/(sounds\/[a-z0-9-]+|api\/media\/[a-z0-9-]+\/\d+)\.pcm$/.test(f),
      ),
    )
  )
    return;
  catalog.clear();
  for (const s of result.sounds) catalog.set(s.id, s);
  scenes.splice(0, scenes.length, ...result.presets);
  useCollection.setState((s) => ({ revision: s.revision + 1 }));
}
