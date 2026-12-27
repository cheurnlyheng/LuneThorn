import { test, expect, type Page } from "@playwright/test";
const button = (page: Page, name: string) =>
  page.getByRole("button", { name, exact: true });
const timer = (page: Page) => page.getByLabel("Wind timer", { exact: true });
const clock = (page: Page) => page.locator(".readout strong");
test.beforeEach(async ({ page, browser }) => {
  console.log(browser.browserType().name(), browser.version());
  page.on("pageerror", (e) => {
    throw e;
  });
  await page.goto("/lab");
  await expect(button(page, "Play")).toBeEnabled();
});
test("cache check, offline reopen, missing clip and online repair", async ({
  page,
  context,
}) => {
  await expect(page.getByText("Offline ready", { exact: true })).toBeVisible({
    timeout: 10000,
  });
  await context.setOffline(true);
  await page.close();
  const fresh = await context.newPage();
  await fresh.goto("/lab");
  await expect(button(fresh, "Play")).toBeEnabled();
  if (await fresh.evaluate(() => typeof AudioContext !== "undefined")) {
    await button(fresh, "Play").click();
    await expect(clock(fresh)).toHaveText("00:01");
  }
  await expect(button(fresh, "Sleep")).toHaveCount(0);
  await fresh.evaluate(async () => {
    const name = (await caches.keys()).find((s) =>
      s.startsWith("lunethorn-test-"),
    )!;
    await (await caches.open(name)).delete("/fixtures/rain.pcm");
  });
  await fresh.reload();
  await expect(fresh.locator("main [role=alert]")).toContainText("rain");
  await context.setOffline(false);
  await button(fresh, "Retry").click();
  await expect(button(fresh, "Play")).toBeEnabled();
  await expect(fresh.locator(".offline")).toHaveText("Offline ready");
});
test("reports an unsupported Web Audio API and remains usable", async ({
  page,
}) => {
  await page.addInitScript(() => {
    Object.defineProperty(window, "AudioContext", { value: undefined });
  });
  await page.reload();
  await button(page, "Play").click();
  await expect(page.locator("main [role=alert]")).toContainText(
    "Web Audio unavailable",
  );
  await button(page, "Media").click();
  await expect(button(page, "Play")).toBeEnabled();
});
test("media capability and simulated Chrome Media Session controls", async ({
  page,
  browserName,
}) => {
  if (browserName !== "chromium") {
    await button(page, "Media").click();
    await button(page, "Play").click();
    await expect(
      page.locator('main [role=alert], .readout:has-text("playing")').first(),
    ).toBeVisible({ timeout: 8000 });
    console.log(
      "Media capability:",
      await page.locator("[aria-label=Playback]").innerText(),
    );
    return;
  }
  await page.addInitScript(() => {
    Object.defineProperty(HTMLMediaElement.prototype, "volume", {
      get: () => 1,
      set: () => {},
    });
    const actions = new Map<string, () => void>();
    navigator.mediaSession.setActionHandler = (name, fn) => {
      if (fn) actions.set(name, () => fn({ action: name }));
      else actions.delete(name);
    };
    window.addEventListener("test-pause", () => actions.get("pause")?.());
    window.addEventListener("test-play", () => actions.get("play")?.());
  });
  await page.reload();
  await button(page, "Media").click();
  await expect(page.locator(".hint")).toContainText("limits media volume");
  await button(page, "Play").click();
  await expect(button(page, "Pause")).toBeVisible();
  await expect(page.locator("#wind")).toBeDisabled();
  await page.evaluate(() => window.dispatchEvent(new Event("test-pause")));
  await expect(button(page, "Resume")).toBeVisible();
  await page.evaluate(() => window.dispatchEvent(new Event("test-play")));
  await expect(button(page, "Pause")).toBeVisible();
  await button(page, "Reset test").click();
  await expect(page.locator("#wind")).toBeEnabled();
});
test.describe("playback", () => {
  test.beforeEach(async ({ page }) => {
    test.skip(
      !(await page.evaluate(() => typeof AudioContext !== "undefined")),
      "Windows Playwright WebKit has no AudioContext and fails WAV playback",
    );
  });
  test("live loops stay single through edits, previews and resumes", async ({
    page,
  }, testInfo) => {
    await expect
      .poll(() => page.evaluate(() => document.documentElement.scrollWidth))
      .toBe(360);
    await page.screenshot({
      path: testInfo.outputPath("test-screen.png"),
      fullPage: true,
    });
    await timer(page).selectOption("15");
    await button(page, "Play").evaluate((el: HTMLButtonElement) => {
      el.click();
      el.click();
    });
    await expect(button(page, "Pause")).toBeVisible();
    await page.locator("#rain").press("ArrowRight");
    await expect(page.locator("#rain")).toHaveValue("56");
    await button(page, "Preview").click();
    await page.locator("#thunder").press("Home");
    await expect(button(page, "Preview")).toBeDisabled();
    await expect(clock(page)).toHaveText("00:02");
    await button(page, "Pause").click();
    const before = await clock(page).textContent();
    await page.waitForTimeout(1200);
    await expect(clock(page)).toHaveText(before!);
    await button(page, "Resume").click();
    await expect(clock(page)).toHaveText("00:04");
    const logs = await page.locator("pre").textContent();
    expect(logs?.match(/Started two loop sources/g)).toHaveLength(1);
    expect(logs).toContain("Thunder cancelled");
    await expect(page.getByText("Wind stopped", { exact: true })).toBeVisible({
      timeout: 16000,
    });
    await button(page, "Reset test").click();
    await expect(clock(page)).toHaveText("00:00");
  });
  test("media elements and repeated switching", async ({ page }) => {
    await button(page, "Web Audio").click();
    await button(page, "Play").click();
    await expect(button(page, "Pause")).toBeVisible();
    await button(page, "Media").click();
    await button(page, "Play").click();
    await expect(button(page, "Pause")).toBeVisible();
    await button(page, "Preview").click();
    await expect(page.locator("pre")).toContainText(/(echo|roll|low) playing/);
    await expect(page.locator("pre")).toContainText("wind playing");
    await expect(page.locator("pre")).toContainText("rain playing");
    await button(page, "Pause").click();
    await button(page, "Resume").click();
    await expect(clock(page)).toHaveText("00:01");
    await button(page, "Reset test").click();
    await expect(page.locator("#rain")).toBeEnabled();
    await button(page, "Web Audio").click();
    await button(page, "Play").click();
    await expect(button(page, "Pause")).toBeVisible();
  });
});
