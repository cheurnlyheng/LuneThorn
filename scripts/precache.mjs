import { readdirSync, readFileSync, writeFileSync } from "node:fs";
import { createHash } from "node:crypto";
import { responseHeaders } from "../src/backend/headers.ts";
const policy =
  "/*\n" +
  Object.entries(responseHeaders)
    .map(([header, value]) => "  " + header + ": " + value + "\n")
    .join("");
writeFileSync("release/_headers", policy);
const urls = [
  "/",
  "/manifest.webmanifest",
  "/lab",
  "/studio",
  "/library",
  "/profile",
  "/mix",
  ...readdirSync("release", { recursive: true })
    .map((p) => "/" + p.replaceAll("\\", "/"))
    .filter(
      (p) =>
        /\.(js|css|pcm|png|webp|svg|woff2)$/.test(p) &&
        p != "/sw.js" &&
        !p.startsWith("/sounds/"),
    ),
];
const template = readFileSync("src/offline/sw.js", "utf8");
// Inline the recovery screen so older app caches never need a new JS URL.
const updater = readFileSync("src/offline/update.js", "utf8");
const lab = readFileSync("release/lab.html", "utf8").replace(
  /<script id="app-update">[\s\S]*?<\/script>/,
  "",
);
const hash = createHash("sha256")
  .update(template)
  .update(policy)
  .update(updater);
for (const path of urls)
  hash
    .update(path)
    .update(
      path === "/lab"
        ? lab
        : readFileSync(
            "release" +
              (path === "/"
                ? "/index.html"
                : path.includes(".")
                  ? path
                  : path + ".html"),
          ),
    );
const cache = "lunethorn-test-" + hash.digest("hex").slice(0, 12);
writeFileSync(
  "release/lab.html",
  lab.replace(
    "</body>",
    () =>
      '<script id="app-update">' +
      updater.replace("__RELEASE__", cache) +
      "</script></body>",
  ),
);
// Do not precache this recovery page. It must work even if stale chunks fail.
writeFileSync(
  "release/update.html",
  '<!doctype html><html lang="en"><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><title>Update Lunethorn</title><body style="background:#0d0e1a"><script>' +
    updater.replace("__RELEASE__", cache) +
    "</script></body></html>",
);
const sizes = Object.fromEntries(
  urls
    .filter((url) => url.endsWith(".pcm"))
    .map((url) => [url, readFileSync("release" + url).byteLength]),
);
writeFileSync(
  "release/sw.js",
  "const cacheName=" +
    JSON.stringify(cache) +
    ",sizes=" +
    JSON.stringify(sizes) +
    ",urls=" +
    JSON.stringify(urls) +
    ";\n" +
    template,
);
console.log("Offline build", cache, urls.length, "resources");
