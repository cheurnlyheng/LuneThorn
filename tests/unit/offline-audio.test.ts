import { readFileSync } from "node:fs";
import { runInNewContext } from "node:vm";
import { expect, test, vi } from "vitest";

const worker = readFileSync("src/offline/sw.js", "utf8");
const url = "https://example.test/sounds/library-hush-2-0.pcm";
function play(
  match: () => Promise<Response | undefined>,
  fetch: typeof globalThis.fetch,
  onLine = true,
) {
  let handle!: (event: {
    request: Request;
    respondWith(value: Promise<Response>): void;
  }) => void;
  runInNewContext(worker, {
    URL,
    Response,
    fetch,
    caches: { match },
    navigator: { onLine },
    location: new URL(url),
    self: {
      addEventListener(type: string, fn: typeof handle) {
        if (type === "fetch") handle = fn;
      },
    },
  });
  return new Promise<Response>((resolve) =>
    handle({ request: new Request(url), respondWith: resolve }),
  );
}

test("a failed cache lookup still plays the online file", async () => {
  const fetch = vi.fn().mockResolvedValue(new Response("sound"));
  const r = await play(async () => {
    throw Error("storage unavailable");
  }, fetch);
  expect(await r.text()).toBe("sound");
  expect(fetch).toHaveBeenCalledOnce();
});

test("a dropped connection retries once with the same sound URL", async () => {
  const fetch = vi
    .fn()
    .mockRejectedValueOnce(TypeError("Load failed"))
    .mockResolvedValue(new Response("sound"));
  const r = await play(async () => undefined, fetch);
  expect(await r.text()).toBe("sound");
  expect(fetch).toHaveBeenCalledTimes(2);
  expect(fetch.mock.calls[1][0].url).toBe(url);
  expect(fetch.mock.calls[1][1]).toEqual({ cache: "reload" });
});

test("offline playback uses a saved copy and never retries a missing file offline", async () => {
  const fetch = vi.fn().mockRejectedValue(TypeError("Offline"));
  expect(
    await (await play(async () => new Response("saved"), fetch, false)).text(),
  ).toBe("saved");
  expect(fetch).not.toHaveBeenCalled();
  await expect(play(async () => undefined, fetch, false)).rejects.toThrow(
    "Offline",
  );
  expect(fetch).toHaveBeenCalledOnce();
});
