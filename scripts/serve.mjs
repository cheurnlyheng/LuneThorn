import { handleApi } from "./api.mjs";
import { responseHeaders } from "../src/backend/headers.ts";
import http from "node:http";
import https from "node:https";
import { readdirSync, createReadStream, statSync } from "node:fs";
import { extname, join } from "node:path";
import { credentials, localAddress } from "./phone.mjs";
const phone = process.argv.includes("--phone");
const ip = phone ? localAddress() : "127.0.0.1";
const port = phone ? 8444 : Number(process.env.PORT || 3000);
const types = {
  ".svg": "image/svg+xml",
  ".html": "text/html; charset=utf-8",
  ".js": "application/javascript",
  ".css": "text/css",
  ".pcm": "application/octet-stream",
  ".png": "image/png",
  ".webp": "image/webp",
  ".webmanifest": "application/manifest+json",
  ".txt": "text/plain",
  ".woff2": "font/woff2",
};
// The phone certificate lives only for this process. Pick up new hashed
// assets after a rebuild without restarting the server or changing trust.
let revision = statSync("release/sw.js").mtimeMs;
function indexFiles() {
  const files = new Map();
  for (const name of readdirSync("release", { recursive: true })) {
    const path = join("release", name);
    if (types[extname(path)] && statSync(path).isFile())
      files.set("/" + name.replaceAll("\\", "/"), path);
  }
  return files;
}
let files = indexFiles();
function handle(req, res) {
  for (const [header, value] of Object.entries(responseHeaders))
    res.setHeader(header, value);
  const url = req.url.split("?")[0];
  if (url.startsWith("/api/")) return void handleApi(req, res);
  if (url === "/sw.js" || !files.has(url)) {
    const updated = statSync("release/sw.js", {
      throwIfNoEntry: false,
    })?.mtimeMs;
    if (updated !== undefined && updated !== revision) {
      files = indexFiles();
      revision = updated;
    }
  }
  const file =
    files.get(url) || files.get((url.replace(/\/$/, "") || "/index") + ".html");
  if (!file || !["GET", "HEAD"].includes(req.method)) {
    res.writeHead(404);
    res.end();
    return;
  }
  res.writeHead(200, {
    "Content-Type": types[extname(file)],
    "Cache-Control": "no-cache",
  });
  createReadStream(file)
    .on("error", () => res.destroy())
    .pipe(res);
}
const server = phone
  ? https.createServer(credentials(ip), handle)
  : http.createServer(handle);
server.listen(port, ip, () =>
  console.log(
    "Lunethorn: " + (phone ? "https" : "http") + "://" + ip + ":" + port + "/",
  ),
);
