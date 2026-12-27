// The static export supplies cacheName, sizes and urls.
async function fetchSound(request) {
  try {
    const response = await fetch(request);
    if (![502, 503, 504].includes(response.status)) return response;
  } catch (error) {
    if (request.signal.aborted || !navigator.onLine) throw error;
  }
  // One fresh attempt for an interrupted connection. Keep the same version and range.
  return fetch(request, { cache: "reload" });
}

self.addEventListener("install", (event) =>
  event.waitUntil(
    caches
      .open(cacheName)
      .then((cache) =>
        cache.addAll(
          urls.map((url) =>
            /^\/(icon-\d+\.png|mark\.svg|manifest\.webmanifest)$/.test(url)
              ? new Request(url, { cache: "reload" })
              : url,
          ),
        ),
      ),
  ),
);
self.addEventListener("activate", (event) =>
  event.waitUntil(
    (async () => {
      for (const key of await caches.keys())
        if (key.startsWith("lunethorn-test-") && key !== cacheName)
          await caches.delete(key);
      await self.clients.claim();
    })(),
  ),
);
self.addEventListener("fetch", (event) => {
  const url = new URL(event.request.url);
  if (
    url.origin === location.origin &&
    event.request.method === "GET" &&
    event.request.cache !== "reload" &&
    (url.pathname.startsWith("/sounds/") ||
      url.pathname.startsWith("/api/media/"))
  ) {
    event.respondWith(
      (async () => {
        // An unavailable download cache must not prevent online playback.
        let hit;
        try {
          hit = await caches.match(url.pathname, {
            cacheName: "lunethorn-audio-v1",
          });
        } catch {
          return fetchSound(event.request);
        }
        if (!hit || hit.status !== 200) return fetchSound(event.request);
        const range = event.request.headers.get("range");
        if (!range) return hit;
        const bytes = await hit.arrayBuffer(),
          n = bytes.byteLength;
        const match = /^bytes=(\d*)-(\d*)$/.exec(range);
        const a = match?.[1]
          ? Number(match[1])
          : Math.max(0, n - Number(match?.[2]));
        const b =
          match?.[1] && match[2] ? Math.min(n - 1, Number(match[2])) : n - 1;
        if (!match || a > b || a >= n)
          return new Response(null, {
            status: 416,
            headers: { "Content-Range": "bytes */" + n },
          });
        return new Response(bytes.slice(a, b + 1), {
          status: 206,
          headers: {
            "Content-Range": "bytes " + a + "-" + b + "/" + n,
            "Accept-Ranges": "bytes",
            "Content-Length": String(b - a + 1),
            "Content-Type": "application/octet-stream",
          },
        });
      })(),
    );
    return;
  }
  if (
    event.request.method !== "GET" ||
    url.origin !== self.location.origin ||
    !urls.includes(url.pathname) ||
    event.request.headers.has("range")
  )
    return;
  event.respondWith(
    (async () => {
      const cache = await caches.open(cacheName);
      const hit = await cache.match(url.pathname);
      if (
        hit &&
        (!sizes[url.pathname] ||
          (await hit.clone().arrayBuffer()).byteLength === sizes[url.pathname])
      )
        return hit;
      const response = await fetch(event.request);
      if (response.status === 200)
        await cache.put(url.pathname, response.clone());
      return response;
    })(),
  );
});
self.addEventListener("message", (event) => {
  if (event.data === "activate-update") {
    event.waitUntil(self.skipWaiting());
    return;
  }
  if (event.data === "version") {
    event.ports[0]?.postMessage(cacheName);
    return;
  }
  if (event.data !== "check") return;
  event.waitUntil(
    (async () => {
      const cache = await caches.open(cacheName);
      const keys = new Set(
        (await cache.keys()).map((request) => new URL(request.url).pathname),
      );
      const missing = urls.filter((url) => !keys.has(url));
      for (const [url, size] of Object.entries(sizes)) {
        if (!keys.has(url)) continue;
        const response = await cache.match(url);
        if (!response || (await response.arrayBuffer()).byteLength !== size)
          missing.push(url);
      }
      event.ports[0].postMessage(missing);
    })(),
  );
});
