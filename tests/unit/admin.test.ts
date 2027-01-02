import { test, expect } from "vitest";
import { builtins } from "../../src/lib/catalog";
import {
  dispatch,
  type Repository,
  type RecordValue,
  type Actor,
} from "../../src/backend/api";
import {
  mediaFile,
  type MediaStore,
  type Catalog,
} from "../../src/backend/admin";
import { starter } from "../../src/lib/mix";

test("owner controls a complete private upload and publication lifecycle", async () => {
  const records = new Map<string, RecordValue>(),
    files = new Map<string, Uint8Array>();
  const db: Repository = {
    async get(k) {
      return records.get(k) || null;
    },
    async put(k, value, rev) {
      if ((records.get(k)?.rev || 0) !== rev) return false;
      records.set(k, { value, rev: rev + 1 });
      return true;
    },
    async list(prefix) {
      return [...records.entries()]
        .filter(([k]) => k.startsWith(prefix))
        .map(([, v]) => v);
    },
  };
  const media: MediaStore = {
    async put(k, v) {
      files.set(k, v);
    },
    async get(k) {
      return files.get(k) || null;
    },
  };
  const owner = { admin: true, id: "verified", email: "test@example.com" };
  const call = (path: string, data: unknown, actor: Actor | null = owner) =>
    dispatch(db, actor, path, data, "test", media);
  const id = "field-rain",
    details = {
      name: "Field rain",
      category: "Rain",
      level: 32,
      tags: "soft",
      art: "rain",
      event: false,
    };
  const rights = {
    creator: "test",
    source: "private-master",
    license: "test",
    acquired: "2026-12-27",
    proof: "test",
    approved: false,
  };
  const pcm = btoa("A".repeat(1200));
  for (const actor of [
    null,
    { ...owner, id: "second", admin: false },
    { ...owner, id: "third", admin: false },
  ]) {
    await expect(
      call("admin/upload", { id, details, rights, pcm }, actor),
    ).rejects.toThrow(/Owner/);
    await expect(call("admin/publish", { id }, actor)).rejects.toThrow(/Owner/);
  }
  await call("admin/upload", { id, details, rights, pcm });
  await expect(call("admin/publish", { id })).rejects.toThrow(/rights/);
  rights.approved = true;
  await call("admin/upload", { id, details, rights, pcm });
  const key = (await db.get("sound:" + id))!.value.draft.files[0].slice(5);
  expect(await mediaFile(db, media, key, null)).toBeNull();
  expect((await mediaFile(db, media, key, owner))?.length).toBe(1200);
  await call("admin/publish", { id });
  const catalog = (await call("catalog", {}, null)) as Catalog;
  expect(JSON.stringify(catalog)).not.toContain("private-master");
  expect(catalog.sounds).toHaveLength(builtins.length + 1);
  expect((await mediaFile(db, media, key, null))?.length).toBe(1200);
  await call("admin/preset", {
    ...starter,
    use: "Focus",
    layers: [{ ...starter.layers[0], soundId: id }],
  });
  await expect(call("admin/retire", { id })).rejects.toThrow(/Replace/);
  await call("admin/preset", { ...starter, use: "Focus" });
  await call("admin/retire", { id });
  expect(await mediaFile(db, media, key, null)).toBeNull();
  const scene = {
    ...starter,
    name: "Test snowfall",
    art: crypto.randomUUID(),
    artwork: "aurora",
    use: "Relax",
  };
  await expect(call("admin/create-scene", scene, null)).rejects.toThrow(
    /Owner/,
  );
  await expect(
    call("admin/create-scene", { ...scene, art: "rain" }),
  ).rejects.toThrow(/new scene/);
  await expect(
    call("admin/create-scene", { ...scene, artwork: "absent" }),
  ).rejects.toThrow(/illustration/);
  await call("admin/create-scene", scene);
  await expect(call("admin/create-scene", scene)).rejects.toThrow(/new scene/);
  await expect(
    call("admin/create-scene", { ...scene, art: crypto.randomUUID() }),
  ).rejects.toThrow(/already exists/);
  const after = (await call("catalog", {}, null)) as Catalog;
  expect(after.presets).toHaveLength(catalog.presets.length + 1);
  expect(after.presets.find((p) => p.art === scene.art)).toEqual(scene);
  expect(after.presets.find((p) => p.art === starter.art)?.layers).toEqual(
    starter.layers,
  );
});
