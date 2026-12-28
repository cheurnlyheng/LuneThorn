import { afterEach, expect, test, vi } from "vitest";
import config from "../../vercel.json";

afterEach(() => {
  vi.unstubAllEnvs();
  vi.resetModules();
});

test("production only lists Home and Studio and allows both to be indexed", async () => {
  vi.stubEnv("VERCEL_ENV", "production");
  const { default: sitemap } = await import("../../src/app/sitemap");
  const { default: robots } = await import("../../src/app/robots");
  const { searchMetadata } = await import("../../src/lib/search");
  const site = "https://www.lunethorn.rest";
  expect(sitemap()).toEqual([{ url: site + "/" }, { url: site + "/studio" }]);
  expect(robots().sitemap).toBe(site + "/sitemap.xml");
  for (const page of ["home", "studio"] as const) {
    const metadata = searchMetadata(page);
    expect(metadata.robots).toEqual({ index: true, follow: true });
    expect(metadata.alternates?.canonical).toBe(
      site + (page === "home" ? "/" : "/studio"),
    );
  }
});

test("preview builds stay out of search", async () => {
  vi.stubEnv("VERCEL_ENV", "preview");
  const { default: sitemap } = await import("../../src/app/sitemap");
  const { default: robots } = await import("../../src/app/robots");
  const { searchMetadata } = await import("../../src/lib/search");
  expect(sitemap()).toEqual([]);
  expect(robots().rules).toMatchObject({ disallow: "/" });
  expect(searchMetadata("home").robots).toMatchObject({ index: false });
  expect(searchMetadata("studio").robots).toMatchObject({ index: false });
});

test("Vercel noindex header excludes only the public pages and crawler files", () => {
  const rules = config.headers
    .filter((rule) =>
      rule.headers.some(
        (h) => h.key === "X-Robots-Tag" && h.value.includes("noindex"),
      ),
    )
    .map((rule) => new RegExp("^" + rule.source + "$"));
  const blocked = (path: string) => rules.some((rule) => rule.test(path));
  for (const path of ["/", "/studio", "/robots.txt", "/sitemap.xml"])
    expect(blocked(path), path).toBe(false);
  for (const path of [
    "/profile",
    "/library",
    "/mix",
    "/admin",
    "/lab",
    "/update",
    "/api/media",
    "/studio/private",
  ])
    expect(blocked(path), path).toBe(true);
});
