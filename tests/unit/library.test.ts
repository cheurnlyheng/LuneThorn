import { test, expect } from "vitest";
import { save, empty, merge, importGuest } from "../../src/lib/library";
import { starter, migrate, mixSchema } from "../../src/lib/mix";
import { catalog, builtins } from "../../src/lib/catalog";
import { scenes, asMix } from "../../src/lib/presets";
import {
  dispatch,
  type Repository,
  type RecordValue,
} from "../../src/backend/api";
import { transform } from "../../src/audio/studio/samples";
import { fieldBytes } from "../../src/lib/fieldBytes";
test("recorded clips have versioned URLs and exact offline sizes", () => {
  const recorded = builtins.filter((s) => s.category !== "Noise");
  expect(Object.keys(fieldBytes).sort()).toEqual(
    recorded.map((s) => s.id).sort(),
  );
  for (const s of recorded) {
    expect(s.version).toBeGreaterThan(1);
    expect(s.files).toHaveLength(s.event ? 3 : 1);
    expect(s.bytes).toBe(fieldBytes[s.id].reduce((a, b) => a + b, 0));
    s.files.forEach((url, i) => {
      expect(url).toBe(`/sounds/${s.id}-${s.version}-${i}.pcm`);
      expect(fieldBytes[s.id][i]).toBeLessThanOrEqual(60 * 32000);
    });
  }
});
test("new ambience loops continuously and each foley event has three takes", () => {
  for (const id of ["cat-purr", "bamboo-leaves", "courtyard-fountain"]) {
    expect(catalog.get(id)).toMatchObject({ event: false, version: 3 });
  }
  for (const id of ["pen-strokes", "timber-creaks"]) {
    expect(catalog.get(id)).toMatchObject({ event: true, version: 3 });
    expect(new Set(catalog.get(id)?.files).size).toBe(3);
  }
  expect(catalog.get("window-rain")?.version).toBe(3);
  expect(catalog.get("ocean-waves")?.version).toBe(2);
  expect(catalog.get("pink-noise")?.version).toBe(1);
});
test("catalog and scene references", () => {
  expect(catalog.size).toBe(65);
  expect(builtins.length).toBe(catalog.size);
  expect(scenes.length).toBe(10);
  for (const scene of scenes) {
    const copy = asMix(scene);
    expect(migrate(JSON.parse(JSON.stringify(copy)))).toEqual(copy);
    for (const layer of scene.layers)
      expect(catalog.has(layer.soundId)).toBe(true);
  }
  expect(
    migrate({
      version: 1,
      levels: { rain: 33, wind: 0, thunder: 38 },
      windSeconds: 60,
    }).layers[1].timer,
  ).toBe(60);
});
test("pitch and speed act on separate axes", () => {
  const pcm = Float32Array.from({ length: 16000 }, (_, i) =>
    Math.sin((i * Math.PI) / 16),
  );
  const up = transform(pcm, { pitch: 12, speed: 1 }),
    fast = transform(pcm, { pitch: 0, speed: 2 });
  const crossings = (x: Float32Array) =>
    x.filter((v, i) => v > 0 && x[i - 1] <= 0).length;
  expect(up.length).toBe(16000);
  expect(fast.length).toBe(8000);
  expect(crossings(up)).toBeCloseTo(1000, -1);
  expect(crossings(fast)).toBeCloseTo(250, -1);
});
test("guest import idempotence and concurrent revisions", () => {
  const cloud = save(empty(), starter, "one");
  const guest = { ...save(empty(), starter, "two"), favorites: ["a"] };
  const once = importGuest(cloud, guest, "import");
  expect(importGuest(once, guest, "import")).toEqual(once);
  expect(once.items.length).toBe(2);
  const both = merge(
    cloud,
    save(cloud, { ...starter, name: "Local" }, "one"),
    save(cloud, { ...starter, name: "Remote" }, "one"),
  );
  expect(both.items.map((i) => i.mix.name).sort()).toEqual([
    "Local (conflict copy)",
    "Remote",
  ]);
});
test("strict snapshots, isolated private libraries and revocation", async () => {
  const rows = new Map<string, RecordValue>();
  const db: Repository = {
    async get(k) {
      return rows.get(k) || null;
    },
    async put(k, value, rev) {
      if ((rows.get(k)?.rev || 0) !== rev) return false;
      rows.set(k, { value, rev: rev + 1 });
      return true;
    },
    async list(p) {
      return [...rows.entries()]
        .filter(([k]) => k.startsWith(p))
        .map(([, v]) => v);
    },
  };
  const a = { id: "one", email: "a", admin: false },
    b = { ...a, id: "two" };
  const req = (path: string, input: unknown, user: typeof a | null = null) =>
    dispatch(db, user, path, input, "test");
  await req("save", { data: save(empty(), starter), rev: 0 }, a);
  await expect(req("save", { data: empty(), rev: 0 }, a)).rejects.toThrow();
  await expect(req("library", {}, b)).resolves.toEqual({
    rev: 0,
    data: empty(),
  });
  await expect(req("library", {})).rejects.toThrow();
  expect(mixSchema.safeParse({ ...starter, url: "malformed" }).success).toBe(
    false,
  );
  await expect(
    req("share", {
      ...starter,
      layers: [{ ...starter.layers[0], soundId: "not-in-catalog" }],
    }),
  ).rejects.toThrow();
  const link = (await req("share", starter)) as {
    token: string;
    manage: string;
  };
  await expect(req("resolve", { token: link.token })).resolves.toEqual(starter);
  await expect(req("revoke", { token: link.token }, b)).rejects.toThrow();
  await req("revoke", link);
  await expect(req("resolve", link)).rejects.toThrow();
});
