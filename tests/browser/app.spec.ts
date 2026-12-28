import { joinToContinue } from "./account";
import { test, expect, type Page } from "@playwright/test";
import { icons } from "../../src/lib/icons";
async function expectCurrentArtwork(page: Page) {
  const url = new URL(icons[512], page.url());
  expect(url.searchParams.get("v")).toMatch(/^[a-f0-9]{12}$/);
  await expect
    .poll(() =>
      page.evaluate(() => navigator.mediaSession.metadata?.artwork[0]?.src),
    )
    .toBe(url.href);
  const manifest = await page.evaluate(async () =>
    (await fetch("/manifest.webmanifest")).json(),
  );
  expect(manifest.icons.map((icon: { src: string }) => icon.src)).toContain(
    icons[512],
  );
  await expect(page.locator('link[rel="apple-touch-icon"]')).toHaveAttribute(
    "href",
    icons[180],
  );
}
const button = (page: Page, name: string) =>
  page.getByRole("button", { name, exact: true });
const nav = (page: Page, name: string) =>
  page.getByRole("link", { name, exact: true }).click();
const width = async (page: Page) =>
  expect(
    await page.evaluate(() => document.documentElement.scrollWidth),
  ).toBeLessThanOrEqual(360);
const openStudio = async (page: Page) => {
  await page.goto("/studio");
  await expect(
    page.getByRole("heading", { name: "Window storm" }),
  ).toBeVisible();
};
const save = async (page: Page, name: string) => {
  await button(page, "Save").click();
  await joinToContinue(page);
  await page.getByLabel("Mix name").fill(name);
  await button(page, "Save mix").click();
  await expect(page.getByText("Mix saved to My Library.")).toBeVisible();
};
test.beforeEach(async ({ page }) => {
  page.on("pageerror", (e) => {
    throw e;
  });
});
test("app update preserves the library and downloaded recordings", async ({
  page,
}) => {
  await openStudio(page);
  await page.evaluate(async () => {
    await navigator.serviceWorker.ready;
  });
  await save(page, "Before update");
  await nav(page, "My Library");
  await button(page, "Download mix").click();
  await expect(page.getByText(/layers · Offline ready/)).toBeVisible();
  await page.goto("/update");
  await button(page, "Update and open Home").click();
  await expect(button(page, "Start listening")).toBeVisible();
  await nav(page, "My Library");
  await expect(button(page, "Play Before update")).toBeVisible();
  await expect(page.getByText(/layers · Offline ready/)).toBeVisible();
});
test("360px shell, ten scenes and navigation", async ({ page }) => {
  await page.goto("/");
  await width(page);
  await expect(page.locator(".card")).toHaveCount(10);
  await button(page, "Sleep").click();
  await expect(page.locator(".card")).toHaveCount(3);
  await button(page, "Open Studio").click();
  await width(page);
  await button(page, "Add").click();
  await page.getByLabel("Search sounds").last().fill("roof");
  await button(page, "Add Rooftop rain Continuous").click();
  await expect(page.locator("article.layer")).toHaveCount(4);
  await button(page, "Edit Rooftop rain").click();
  await page.getByLabel("Pitch", { exact: true }).press("ArrowRight");
  await button(page, "Apply changes").click();
  await save(page, "My rainy evening");
  await nav(page, "My Library");
  await expect(
    page.getByText("My rainy evening", { exact: true }).first(),
  ).toBeVisible();
  await page.reload();
  await expect(
    page.getByRole("heading", { name: "My rainy evening" }),
  ).toBeVisible();
  await width(page);
  await nav(page, "Studio");
  await expect(page.locator("article.layer")).toHaveCount(4);
  await expect(button(page, "Play")).toBeVisible();
  await nav(page, "Profile");
  await width(page);
});
test("share, open without autoplay, copy, revoke and keep saved snapshot", async ({
  page,
  browser,
}) => {
  await openStudio(page);
  await button(page, "Share").click();
  const url = await page.getByLabel("Share link").inputValue();
  await button(page, "Close").click();
  const guest = await browser.newPage();
  await guest.goto(url);
  await expect(button(guest, "Play mix")).toBeVisible();
  await button(guest, "Save a copy").click();
  await joinToContinue(guest);
  await expect(guest.getByText("Mix saved to My Library.")).toBeVisible();
  await nav(page, "Profile");
  await button(page, "Revoke").click();
  await expect(page.getByText("Link revoked.")).toBeVisible();
  await guest.reload();
  await expect(guest.getByText(/link is unavailable/)).toBeVisible();
  await nav(guest, "My Library");
  await expect(
    guest.getByRole("heading", { name: "Window storm" }),
  ).toBeVisible();
  await guest.close();
});
test("Studio sign-up preserves a draft and syncs it to a second device", async ({
  page,
  browser,
}) => {
  await openStudio(page);
  await button(page, "Rename mix").click();
  await page.getByLabel("Mix name").fill("Local draft");
  await button(page, "Done").click();
  await button(page, "Save").click();
  const { email, password: pword } = await joinToContinue(page);
  await expect(page.getByLabel("Mix name")).toHaveValue("Local draft");
  await button(page, "Save mix").click();
  await nav(page, "Profile");
  await expect(page.getByText("Saved", { exact: true })).toBeVisible();
  const second = await browser.newPage();
  await second.goto("/");
  const heart = button(second, "Favorite scene The Sleeping Dragon");
  await heart.click();
  await expect(second).toHaveURL(/\/profile$/);
  await second.getByLabel("Email").fill(email);
  await second.getByLabel("Password").fill(pword);
  await button(second, "Sign in").click();
  await expect(heart).toHaveAttribute("aria-pressed", "true");
  await nav(second, "My Library");
  await expect(
    second.getByRole("heading", { name: "Local draft" }),
  ).toHaveCount(1);
  await nav(page, "My Library");
  await expect(page.getByRole("heading", { name: "Local draft" })).toHaveCount(
    1,
  );
  await nav(page, "Profile");
  await button(page, "Sign out").click();
  await expect(button(page, "Sign in")).toBeVisible();
  await nav(page, "My Library");
  await expect(page.getByText("Your collection starts here")).toBeVisible();
  await second.close();
});
test("download all takes, request ranges, reopen offline and remove", async ({
  page,
  context,
}) => {
  await openStudio(page);
  await page.evaluate(async () => {
    await navigator.serviceWorker.ready;
  });
  await button(page, "Add").click();
  await button(page, "Download Distant rumble 624 kB").click();
  await expect(
    button(page, "Remove download Distant rumble Offline"),
  ).toBeVisible();
  await button(page, "Close").click();
  await save(page, "Offline storm");
  await context.setOffline(true);
  await page.reload();
  await expect(
    page.getByRole("heading", { name: "Offline storm" }),
  ).toBeVisible();
  await nav(page, "My Library");
  await expect(page.getByText(/Missing · Window rain/)).toBeVisible();
  await expect(button(page, "Play available sounds")).toBeVisible();
  await button(page, "Offline").click();
  await expect(
    button(page, "Remove download Distant rumble Offline"),
  ).toBeVisible();
  expect(
    await page.evaluate(async () => {
      const r = await fetch("/sounds/distant-rumble-2-2.pcm", {
        headers: { Range: "bytes=1-9" },
      });
      return [r.status, (await r.arrayBuffer()).byteLength];
    }),
  ).toEqual([206, 9]);
  page.on("dialog", (dialog) => dialog.accept());
  await button(page, "Remove download Distant rumble Offline").click();
  await expect(page.getByText(/0 sounds ·/)).toBeVisible();
});
test("admin routes reject a guest and an unrelated signed-in user", async ({
  request,
  page,
}) => {
  const body = {
    email: "user-" + crypto.randomUUID() + "@example.com",
    password: "Just-for-testing",
  };
  const { session } = await (
    await request.post("/api/signup", { data: body })
  ).json();
  expect(session).toBeTruthy();
  for (const headers of [
    { Authorization: "" },
    { Authorization: "Bearer " + session },
  ]) {
    for (const path of [
      "admin",
      "admin/upload",
      "admin/publish",
      "admin/retire",
      "admin/preset",
    ]) {
      expect(
        (await request.post("/api/" + path, { headers, data: {} })).status(),
      ).toBe(403);
    }
  }
  await page.goto("/admin");
  await expect(page.getByText("Owner access required")).toBeVisible();
});
test("a single active set of audio sources across routes, crossfade and relax", async ({
  page,
  browserName,
}) => {
  test.skip(browserName !== "chromium", "Windows WebKit lacks AudioContext");
  await page.addInitScript(() => {
    const proto = AudioBufferSourceNode.prototype,
      original = proto.start;
    Object.assign(window, { liveLoops: 0 });
    proto.start = function (...args) {
      if (this.loop) {
        Reflect.set(window, "liveLoops", Reflect.get(window, "liveLoops") + 1);
        this.addEventListener("ended", () =>
          Reflect.set(
            window,
            "liveLoops",
            Reflect.get(window, "liveLoops") - 1,
          ),
        );
      }
      original.apply(this, args);
    };
  });
  const count = () => page.evaluate(() => Reflect.get(window, "liveLoops"));
  await page.goto("/");
  await button(page, "Play The Witch’s Library").click();
  await expect.poll(count).toBe(2);
  await nav(page, "Studio");
  await nav(page, "My Library");
  await nav(page, "Home");
  await expect.poll(count).toBe(2);
  await button(page, "Play The Sleeping Dragon").click();
  await expect.poll(count).toBe(3);
  await button(page, "Relaxation view").click();
  await expect(page.getByRole("dialog")).toBeVisible();
  await button(page, "Exit relaxation").click();
  await nav(page, "Studio");
  await button(page, "Undo mix").click();
  await expect.poll(count).toBe(2);
  await button(page, "Pause").click();
  await expect(button(page, "Play")).toBeVisible();
});
test("the library scene uses current lock-screen artwork even offline", async ({
  page,
  context,
  browserName,
}) => {
  test.skip(browserName !== "chromium", "Windows WebKit lacks AudioContext");
  await page.goto("/");
  await page.getByRole("button", { name: /Play The Witch.s Library/ }).click();
  await expect
    .poll(() => page.evaluate(() => navigator.mediaSession.metadata?.title))
    .toBe("The Witch’s Library");
  await expectCurrentArtwork(page);
  await page.evaluate(async () => {
    await navigator.serviceWorker.ready;
  });
  await context.setOffline(true);
  const dimensions = await page.evaluate(async () => {
    const img = new Image();
    img.src = navigator.mediaSession.metadata!.artwork[0].src;
    await img.decode();
    return [img.naturalWidth, img.naturalHeight];
  });
  expect(dimensions).toEqual([512, 512]);
});
test("three, six and ten layers with individual pause-aware timer", async ({
  page,
  browserName,
}) => {
  test.skip(browserName !== "chromium", "Requires a working AudioContext");
  await openStudio(page);
  await button(page, "Edit Forest wind").click();
  await page
    .getByRole("combobox", { name: "Stop layer after" })
    .selectOption("15");
  await button(page, "Apply changes").click();
  await button(page, "Play").click();
  await expect(page.getByText("Loop · 15s left")).toBeVisible();
  await button(page, "Pause").click();
  const value = await page.locator("article.layer").nth(1).innerText();
  await page.waitForTimeout(1100);
  expect(await page.locator("article.layer").nth(1).innerText()).toBe(value);
  await button(page, "Play").click();
  for (const name of [
    "Tent rain",
    "Rooftop rain",
    "Glasshouse rain",
    "Fireplace",
    "Pink noise",
    "Clock ticking",
    "Night train",
  ]) {
    await button(page, "Add").click();
    await button(page, "Add " + name + " Continuous").click();
  }
  await expect(page.locator("article.layer")).toHaveCount(10);
  await expect(page.getByText("Timer ended")).toBeVisible({ timeout: 17000 });
  await expect(button(page, "Pause")).toBeVisible();
  await expect(page.locator("article .danger")).toHaveCount(0);
});
test("all samples cached for an offline mix, offline playback and updates", async ({
  page,
  context,
  browserName,
}) => {
  await openStudio(page);
  await page.evaluate(async () => {
    await navigator.serviceWorker.ready;
  });
  await save(page, "Offline cabin");
  await nav(page, "My Library");
  await button(page, "Download mix").click();
  await expect(page.getByText(/layers · Offline ready/)).toBeVisible();
  await button(page, "Edit Offline cabin").click();
  await button(page, "Save").click();
  await page.getByLabel("Mix name").fill("Offline cabin II");
  await button(page, "Update mix").click();
  await expect(
    page.getByRole("heading", { name: "Offline cabin II" }),
  ).toBeVisible();
  await context.setOffline(true);
  await page.close();
  const fresh = await context.newPage();
  await fresh.goto("/library");
  await expect(
    fresh.getByRole("heading", { name: "Offline cabin II" }),
  ).toBeVisible();
  await expect(fresh.getByText(/layers · Offline ready/)).toBeVisible();
  if (browserName === "chromium") {
    await button(fresh, "Play Offline cabin II").click();
    await expect(button(fresh, "Pause")).toBeVisible();
    await nav(fresh, "Studio");
    await button(fresh, "Preview Distant rumble").click();
    await expect(fresh.locator("article .danger")).toHaveCount(0);
  }
});
