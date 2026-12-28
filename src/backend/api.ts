import { admin, type MediaStore } from "./admin.ts";
import { z } from "zod";
import { mixSchema, key } from "../lib/mix.ts";
import { empty, librarySchema } from "../lib/library.ts";
import { builtins } from "../lib/catalog.ts";
export type RecordValue = { rev: number; value: any };
export interface Repository {
  get(k: string): Promise<RecordValue | null>;
  put(k: string, v: unknown, expected: number): Promise<boolean>;
  list(prefix: string): Promise<RecordValue[]>;
}
export type Actor = { id: string; email: string; admin: boolean };
export class Problem extends Error {
  status: number;
  constructor(status: number, message: string) {
    super(message);
    this.status = status;
  }
}
export async function limit(repo: Repository, scope: string, max: number) {
  const k = "rate:" + scope,
    old = await repo.get(k);
  const time = Math.floor(Date.now() / 60000);
  const count = old?.value.time === time ? old.value.count + 1 : 1;
  if (count > max || !(await repo.put(k, { time, count }, old?.rev || 0)))
    throw new Problem(429, "Please wait a minute and try again.");
}
export async function dispatch(
  repo: Repository,
  actor: Actor | null,
  path: string,
  input: unknown,
  ip: string,
  media?: MediaStore,
): Promise<unknown> {
  if (path === "catalog" || path.startsWith("admin"))
    return admin(repo, actor, path, input, media);
  if (path === "session") return { user: actor };
  if (path === "library" || path === "save") {
    if (!actor) throw new Problem(401, "Sign in first.");
    const expected = z.object({ owner: key.optional() }).parse(input).owner;
    if (expected && actor.id !== expected)
      throw new Problem(401, "Account changed. Reload this page.");
    const k = "library:" + actor.id;
    if (path === "library") {
      const record = await repo.get(k);
      return { rev: record?.rev || 0, data: record?.value || empty() };
    }
    const { rev, data } = z
      .object({ rev: z.number().int().nonnegative(), data: librarySchema })
      .parse(input);
    if (!(await repo.put(k, data, rev)))
      throw new Problem(409, "Library changed on another device.");
    return { rev: rev + 1 };
  }
  if (path === "share") {
    await limit(repo, "share:" + ip, 25);
    const { photo: _privatePhoto, ...mix } = mixSchema.parse(input);
    const valid = new Set(builtins.map((s) => s.id));
    for (const record of await repo.list("sound:")) {
      const item = record.value;
      if (item.retired) valid.delete(item.id);
      else if (item.published) valid.add(item.published.id);
    }
    if (!mix.layers.length || !mix.layers.every((l) => valid.has(l.soundId)))
      throw new Problem(400, "Only published sounds can be shared.");
    const token = crypto.randomUUID(),
      manage = actor ? null : crypto.randomUUID();
    const record = {
      token,
      manage,
      owner: actor?.id || null,
      mix,
      created: Date.now(),
    };
    if (!(await repo.put("share:" + token, record, 0)))
      throw new Problem(409, "Try sharing again.");
    return { token, manage, name: mix.name };
  }
  if (path === "links") {
    if (!actor) throw new Problem(401, "Sign in first.");
    return (await repo.list("share:"))
      .map((r) => r.value)
      .filter((r) => r.owner === actor.id && !r.revoked)
      .map((r) => ({ token: r.token, name: r.mix.name }));
  }
  if (path === "resolve" || path === "revoke") {
    const { token, manage } = z
      .object({ token: z.uuid(), manage: z.uuid().optional().nullable() })
      .parse(input);
    const row = await repo.get("share:" + token);
    if (!row || row.value.revoked)
      throw new Problem(404, "This link is unavailable or has been revoked.");
    const { value, rev } = row;
    if (path === "resolve") return mixSchema.parse(value.mix);
    if (
      value.owner
        ? actor?.id !== value.owner
        : !manage || manage !== value.manage
    )
      throw new Problem(403, "Only the creator can revoke this link.");
    await repo.put("share:" + token, { revoked: true }, rev);
    return { ok: true };
  }
  throw new Problem(404, "Unknown request.");
}
