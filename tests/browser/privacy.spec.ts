import { test, expect, type Page } from "@playwright/test";
import { readFileSync } from "node:fs";

test("local privacy headers cover HTML and JSON and match the static export", async ({
  request,
}) => {
  const manifest = readFileSync("release/_headers", "utf8");
  const page = await request.get("/studio");
  const session = await request.post("/api/session", { data: {} });
  for (const response of [page, session]) {
    expect(response.ok()).toBe(true);
    const headers = response.headers();
    expect(headers["content-security-policy"]).toContain(
      "frame-ancestors 'none'",
    );
    expect(headers["content-security-policy"]).toContain("object-src 'none'");
    expect(headers["referrer-policy"]).toBe("no-referrer");
    expect(headers["permissions-policy"]).toBe(
      "camera=(), microphone=(), geolocation=()",
    );
    expect(headers["x-content-type-options"]).toBe("nosniff");
    for (const name of [
      "content-security-policy",
      "referrer-policy",
      "permissions-policy",
      "x-content-type-options",
    ])
      expect(manifest.toLowerCase()).toContain(name + ": " + headers[name]);
  }
  expect(session.headers()["cache-control"]).toContain("no-store");
  expect(await session.json()).toEqual({ user: null });
});

async function createLocalAccount(page: Page) {
  await page.getByRole("button", { name: "New here? Create account" }).click();
  await page
    .getByLabel("Email")
    .fill("qa-" + crypto.randomUUID() + "@example.com");
  const password = crypto.randomUUID();
  await page.getByLabel("Password", { exact: true }).fill(password);
  await page.getByLabel("Confirm password").fill(password);
  await page
    .getByRole("button", { name: "Create account", exact: true })
    .click();
  await expect(page.getByText("Saved", { exact: true })).toBeVisible();
}

test("sign-out clears the current mix across tabs and a new listener starts with an empty library", async ({
  page,
  context,
}) => {
  await page.goto("/profile");
  await createLocalAccount(page);
  await page.getByRole("link", { name: "Studio" }).click();
  await page.getByRole("button", { name: "Save", exact: true }).click();
  await page.getByLabel("Mix name").fill("Private evening");
  await page.getByRole("button", { name: "Save mix", exact: true }).click();
  await page.getByRole("link", { name: "Profile" }).click();
  await expect(page.getByText("Saved", { exact: true })).toBeVisible();
  const second = await context.newPage();
  await second.goto("/library");
  await expect(
    second.getByRole("heading", { name: "Private evening" }),
  ).toBeVisible();
  await page.getByRole("button", { name: "Sign out" }).click();
  await expect(
    page.getByRole("button", { name: "Sign in", exact: true }),
  ).toBeVisible();
  await expect(second.getByText("Your collection starts here")).toBeVisible();
  await second.getByRole("link", { name: "Studio" }).click();
  await expect(
    second.getByRole("heading", { name: "Window storm" }),
  ).toBeVisible();
  await second.close();
  await createLocalAccount(page);
  await page.getByRole("link", { name: "My Library" }).click();
  await expect(page.getByText("Your collection starts here")).toBeVisible();
  await expect(page.getByText("Private evening")).toHaveCount(0);
  const privateEntries = await page.evaluate(async () => {
    await navigator.serviceWorker.ready;
    const entries = await Promise.all(
      (await caches.keys()).map(async (key) =>
        (await (await caches.open(key)).keys()).map(
          (r) => new URL(r.url).pathname,
        ),
      ),
    );
    return entries
      .flat()
      .filter((path) => path === "/admin" || path.startsWith("/api/"));
  });
  expect(privateEntries).toEqual([]);
});
