import { createServer } from "node:http";
import { timingSafeEqual } from "node:crypto";
import pg from "pg";
import { ZodError } from "zod";
import { passwordPaths } from "./passwords.mjs";
import { createHash } from "node:crypto";
import { accounts } from "./auth.mjs";
import { audioBucket, records } from "./storage.mjs";
import { dispatch, limit, Problem } from "../src/backend/api.ts";
import { mediaFile } from "../src/backend/admin.ts";
import { responseHeaders } from "../src/backend/headers.ts";

const env = process.env;
for (const key of [
  "DATABASE_URL",
  "RAILWAY_PUBLIC_DOMAIN",
  "BETTER_AUTH_SECRET",
  "LUNETHORN_PROXY_SECRET",
  "MEDIA_BUCKET",
  "MEDIA_REGION",
  "MEDIA_ENDPOINT",
  "MEDIA_ACCESS_KEY_ID",
  "MEDIA_SECRET_ACCESS_KEY",
]) {
  if (!env[key]) throw new Error("Missing configuration: " + key);
}
const secret = Buffer.from(env.LUNETHORN_PROXY_SECRET);
const pool = new pg.Pool({
  connectionString: env.DATABASE_URL,
  max: 6,
  connectionTimeoutMillis: 8000,
});
pool.on("error", () => console.error("Database connection interrupted"));
const repo = records(pool),
  media = audioBucket(env);
await repo.init();
const auth = await accounts(pool, env);
await media.check();

createServer(async (req, res) => {
  for (const [key, value] of Object.entries(responseHeaders))
    res.setHeader(key, value);
  res.setHeader("Cache-Control", "private, no-store");
  res.setHeader("Content-Type", "application/json");
  const json = (status, value) => {
    res.statusCode = status;
    res.end(JSON.stringify(value));
  };
  try {
    if (req.url === "/health" && req.method === "GET") {
      await pool.query("SELECT 1");
      return json(200, { ok: true });
    }
    const received = Buffer.from(req.headers["x-lunethorn-key"] || "");
    if (received.length !== secret.length || !timingSafeEqual(received, secret))
      throw new Problem(403, "Access denied.");
    if (!req.url.startsWith("/api/")) throw new Problem(404, "Unknown route.");
    const path = req.url.slice(5).split("?")[0];
    const headers = new Headers({ cookie: req.headers.cookie || "" });
    const ip = req.headers["x-listener-ip"] || "unknown";
    if (req.method === "GET" && path === "auth/callback/google")
      return await auth.callback(req.url, headers, res);
    if (path === "options" && req.method === "POST")
      return json(200, await auth.handle(path, {}, headers, res));
    if (req.method === "GET" && path.startsWith("media/")) {
      const clip = await mediaFile(
        repo,
        media,
        path,
        await auth.identify(headers),
      );
      if (!clip) throw new Problem(404, "Sound unavailable.");
      res.setHeader("Content-Type", "application/octet-stream");
      res.end(clip);
      return;
    }
    if (
      req.method !== "POST" ||
      !req.headers["content-type"]?.startsWith("application/json")
    )
      throw new Problem(405, "JSON POST required.");
    let length = 0;
    const chunks = [];
    for await (const chunk of req) {
      length += chunk.length;
      if (length > 4000000) throw new Problem(413, "Request too large.");
      chunks.push(chunk);
    }
    const data = JSON.parse(Buffer.concat(chunks).toString("utf8"));
    if (
      [
        ...passwordPaths,
        "forgot",
        "reset",
        "google",
        "signup",
        "login",
        "logout",
      ].includes(path)
    ) {
      if (path === "forgot") await limit(repo, "forgot:" + ip, 3);
      if (path !== "logout" && path !== "password-status")
        await limit(repo, "auth:" + ip, 16);
      if (
        ["signup", "resend", "request-code", "forgot"].includes(path) &&
        typeof data.email === "string"
      ) {
        const key = createHash("sha256")
          .update(data.email.trim().toLowerCase())
          .digest("hex");
        await limit(repo, "mail:" + key, 3);
      }
      return json(200, await auth.handle(path, data, headers, res));
    }
    const actor = await auth.identify(headers);
    json(200, await dispatch(repo, actor, path, data, ip, media));
  } catch (error) {
    if (error instanceof Problem)
      return json(error.status, { error: error.message });
    if (error instanceof ZodError || error instanceof SyntaxError)
      return json(400, { error: "Check your input." });
    console.error("Request failed", error.name, error.code);
    json(500, { error: "Service unavailable. Try again." });
  }
}).listen(Number(env.PORT || 8080), "0.0.0.0", () =>
  console.log("Lunethorn API ready"),
);
