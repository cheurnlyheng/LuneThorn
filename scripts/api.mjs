import { media } from "./media.mjs";
import { mediaFile } from "../src/backend/admin.ts";
import { scrypt, randomBytes, timingSafeEqual } from "node:crypto";
import { promisify } from "node:util";
import { z } from "zod";
import { store } from "./storage.mjs";
import { dispatch, Problem, limit } from "../src/backend/api.ts";
const derive = promisify(scrypt);
async function identify(token) {
  const record = token && (await store.get("session:" + token));
  if (!record || record.value.expiry < Date.now()) return null;
  const { id, email } = record.value;
  const account = await store.get("account:" + email);
  if (!account || (record.value.revision ?? 1) !== account.rev) return null;
  return { id, email, admin: (await store.get("config:owner"))?.value === id };
}
async function auth(path, data, token, ip) {
  if (path === "logout") {
    const key = "session:" + token,
      old = await store.get(key);
    if (old) await store.put(key, { expiry: 0 }, old.rev);
    return {};
  }
  await limit(store, "auth:" + ip, 16);
  const changing = path === "change-password";
  const actor = changing ? await identify(token) : null;
  if (changing && !actor) throw new Problem(401, "Sign in first.");
  const { email, password } = z
    .object({
      email: z.email().max(200).toLowerCase(),
      password: z.string().min(10).max(128),
    })
    .parse(
      changing ? { email: actor.email, password: data.currentPassword } : data,
    );
  const account = await store.get("account:" + email);
  const salt = account?.value.salt || randomBytes(24).toString("hex");
  const hash = await derive(password, salt, 64, {
    N: 32768,
    r: 8,
    p: 3,
    maxmem: 64 * 1024 * 1024,
  });
  const id = account?.value.id || crypto.randomUUID();
  if (path === "signup") {
    if (
      account ||
      !(await store.put(
        "account:" + email,
        { id, salt, hash: hash.toString("hex") },
        0,
      ))
    )
      throw new Problem(409, "Email in use. Try signing in.");
  } else if (
    !account ||
    !timingSafeEqual(hash, Buffer.from(account.value.hash, "hex"))
  )
    throw new Problem(401, "Check your email and password.");
  if (changing) {
    const next = z.string().min(10).max(128).parse(data.newPassword);
    if (next === password)
      throw new Problem(400, "Choose a different password.");
    const newSalt = randomBytes(24).toString("hex");
    const newHash = await derive(next, newSalt, 64, {
      N: 32768,
      r: 8,
      p: 3,
      maxmem: 64 * 1024 * 1024,
    });
    if (
      !(await store.put(
        "account:" + email,
        { id, salt: newSalt, hash: newHash.toString("hex") },
        account.rev,
      ))
    )
      throw new Problem(409, "Please sign in again.");
    const row = await store.get("session:" + token);
    await store.put(
      "session:" + token,
      { ...row.value, revision: account.rev + 1 },
      row.rev,
    );
    return {};
  }
  const session = randomBytes(32).toString("hex");
  await store.put(
    "session:" + session,
    {
      id,
      email,
      revision: account?.rev ?? 1,
      expiry: Date.now() + 7 * 86400000,
    },
    0,
  );
  return { session, user: await identify(session) };
}
export async function handleApi(req, res) {
  res.setHeader("Cache-Control", "private, no-store");
  res.setHeader("Content-Type", "application/json");
  try {
    const path = req.url.slice(5);
    if (req.method === "GET" && path.startsWith("media/")) {
      const actor = await identify(
        req.headers.authorization?.replace(/^Bearer /, ""),
      );
      const bytes = await mediaFile(store, media, path, actor);
      if (!bytes) throw new Problem(404, "Missing sound.");
      res.setHeader("Content-Type", "application/octet-stream");
      res.end(bytes);
      return;
    }
    if (
      req.method !== "POST" ||
      !req.headers["content-type"]?.startsWith("application/json") ||
      (req.headers.origin &&
        new URL(req.headers.origin).host !== req.headers.host)
    )
      throw new Problem(403, "Invalid origin or method.");
    const chunks = [];
    let size = 0;
    for await (const chunk of req) {
      size += chunk.length;
      if (size > 4000000) throw new Problem(413, "Payload too large.");
      chunks.push(chunk);
    }
    const body = JSON.parse(Buffer.concat(chunks).toString());
    const token = req.headers.authorization?.replace(/^Bearer /, "");
    const ip = req.socket.remoteAddress;
    const result = ["signup", "login", "logout", "change-password"].includes(
      path,
    )
      ? await auth(path, body, token, ip)
      : await dispatch(store, await identify(token), path, body, ip, media);
    res.end(JSON.stringify(result));
  } catch (error) {
    res.statusCode = error.status || 400;
    res.end(
      JSON.stringify({
        error:
          error instanceof Problem
            ? error.message
            : "Request rejected. Check your input.",
      }),
    );
  }
}
