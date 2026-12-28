import { joinToContinue } from "./account";
import { expect, test, type Page } from "@playwright/test";

function button(page: Page, name: string) {
  return page.getByRole("button", { name, exact: true });
}
function nav(page: Page, name: string) {
  return page.getByRole("link", { name, exact: true }).click();
}
async function save(page: Page, name: string) {
  await button(page, "Save").click();
  await joinToContinue(page);
  await page.getByLabel("Mix name").fill(name);
  await button(page, "Save mix").click();
  await expect(page.getByText("Mix saved to My Library.")).toBeVisible();
}
test.beforeEach(async ({ page }) => {
  page.on("pageerror", (error) => {
    throw error;
  });
  await page.goto("/studio");
  await expect(button(page, "Edit Forest wind")).toBeVisible();
});
test("shared page lists layers in mix order before playback", async ({
  page,
}) => {
  await button(page, "Share").click();
  const link = await page.getByLabel("Share link").inputValue();
  await page.goto(link);
  await expect(button(page, "Play mix")).toBeVisible();
  const layers = page
    .getByRole("list", { name: "Included sounds" })
    .getByRole("listitem");
  await expect(layers).toHaveText(
    ["Window rain", "Forest wind", "Distant rumble"],
    { timeout: 2000 },
  );
  await button(page, "Customize").click();
  await expect(button(page, "Play")).toBeVisible();
  await expect(page.locator("article.layer")).toHaveCount(3);
});
test("Undo restores unsaved edits and the original update target", async ({
  page,
}) => {
  await save(page, "Tea at dusk");
  await button(page, "Mute Forest wind").click();
  await nav(page, "Home");
  await page
    .locator(".card")
    .first()
    .getByRole("button", { name: "Customize" })
    .click();
  await button(page, "Undo mix").click();
  await expect(button(page, "Unmute Forest wind")).toBeVisible();
  await button(page, "Save").click();
  await expect(button(page, "Update mix")).toBeVisible({ timeout: 2000 });
  await button(page, "Update mix").click();
  await nav(page, "My Library");
  await expect(page.locator("h3")).toHaveText(["Tea at dusk"]);
});
test("removing the last sound disables playback in both player views", async ({
  page,
}) => {
  for (const name of ["Window rain", "Forest wind", "Distant rumble"])
    await button(page, "Remove " + name).click();
  await expect(button(page, "Play")).toBeDisabled();
  await expect(button(page, "Share")).toBeDisabled();
  await expect(button(page, "Save")).toBeDisabled();
  await button(page, "Relaxation view").click();
  await expect(
    page.getByRole("dialog").getByRole("button", { name: "Play" }),
  ).toBeDisabled({ timeout: 1500 });
});
test("favorite sounds, scenes and motion preference survive reload and can be removed", async ({
  page,
}) => {
  await button(page, "Add").click();
  await button(page, "Favorite Forest wind").click();
  await joinToContinue(page);
  await nav(page, "Home");
  await button(page, "Favorite scene The Sleeping Dragon").click();
  await nav(page, "Profile");
  await page.getByLabel("Reduce motion").check();
  await nav(page, "My Library");
  await page.reload();
  await button(page, "Favorites").click();
  await expect(
    button(page, "Favorite scene The Sleeping Dragon"),
  ).toHaveAttribute("aria-pressed", "true");
  await expect(page.locator(".app")).toHaveClass(/reduced/);
  await button(page, "Favorite Forest wind").click();
  await button(page, "Favorite scene The Sleeping Dragon").click();
  await page.reload();
  await button(page, "Favorites").click();
  await expect(page.getByText("No favorite sounds yet.")).toBeVisible();
  await expect(page.locator(".card")).toHaveCount(0);
});
test("layer ranges stay ordered, Escape cancels and Apply persists after reload", async ({
  page,
}) => {
  const edit = button(page, "Edit Distant rumble");
  await edit.click();
  await button(page, "Rare").click();
  await page.keyboard.press("Escape");
  await expect(page.getByText("6–14s gap")).toBeVisible();
  await edit.click();
  const min = page.getByRole("slider", { name: "Minimum" });
  const max = page.getByRole("slider", { name: "Maximum" });
  await min.press("End");
  await expect(max).toHaveValue("600");
  await max.press("Home");
  await expect(min).toHaveValue("2");
  await button(page, "Frequent").click();
  await page.getByRole("slider", { name: "Pitch" }).press("End");
  await button(page, "Apply changes").click();
  await page.reload();
  await expect(page.getByText("3–10s gap")).toBeVisible();
  await edit.click();
  await expect(page.getByRole("slider", { name: "Pitch" })).toHaveValue("12");
  await button(page, "Reset effects").click();
  await expect(page.getByRole("slider", { name: "Pitch" })).toHaveValue("0");
  await expect(min).toHaveValue("3");
});
test("live output carries independent stereo channels, master gain and thunder preview", async ({
  page,
}) => {
  test.skip(
    !(await page.evaluate(() => typeof AudioContext === "function")),
    "This browser lacks Web Audio",
  );
  // Branch the live master signal into two silent meters. No speaker or microphone access.
  await page.evaluate(() => {
    const create = AudioContext.prototype.createDynamicsCompressor;
    AudioContext.prototype.createDynamicsCompressor = function () {
      const out = create.call(this);
      const split = this.createChannelSplitter(2);
      out.connect(split);
      const meters = [this.createAnalyser(), this.createAnalyser()];
      meters.forEach((meter, channel) => split.connect(meter, channel));
      Reflect.set(window, "qaLevels", () =>
        meters.map((meter) => {
          const samples = new Float32Array(meter.fftSize);
          meter.getFloatTimeDomainData(samples);
          return Math.sqrt(
            samples.reduce((sum, x) => sum + x * x, 0) / samples.length,
          );
        }),
      );
      return out;
    };
  });
  const levels = () =>
    page.evaluate(() => {
      const rms: number[] = Reflect.get(window, "qaLevels")();
      return rms.map((val) => val > 0.0001);
    });
  await button(page, "Mute Distant rumble").click();
  for (const [name, key] of [
    ["Window rain", "Home"],
    ["Forest wind", "End"],
  ]) {
    await button(page, "Edit " + name).click();
    await page.getByRole("slider", { name: "Pan", exact: true }).press(key);
    await button(page, "Apply changes").click();
  }
  await button(page, "Play").click();
  await expect(button(page, "Pause")).toBeVisible();
  await expect.poll(levels).toEqual([true, true]);
  await button(page, "Mute Forest wind").click();
  await expect.poll(levels).toEqual([true, false]);
  await button(page, "Unmute Forest wind").click();
  await button(page, "Mute Window rain").click();
  await expect.poll(levels).toEqual([false, true]);
  const master = page.getByRole("slider", { name: "Master volume" });
  await master.press("Home");
  await expect.poll(levels).toEqual([false, false]);
  await master.press("End");
  await expect.poll(levels).toEqual([false, true]);
  await button(page, "Mute Forest wind").click();
  await expect.poll(levels).toEqual([false, false]);
  await button(page, "Unmute Distant rumble").click();
  await button(page, "Preview Distant rumble").click();
  await expect.poll(levels).toEqual([true, true]);
  await button(page, "Remove Distant rumble").click();
  await expect.poll(levels).toEqual([false, false]);
});
test.describe("simulated network failure", () => {
  // The service worker can intercept requests before Playwright routing on WebKit.
  test.use({ serviceWorkers: "block" });
  test("a failed take rolls back the incomplete download and Retry restores all takes", async ({
    page,
  }) => {
    const fail = "**/sounds/distant-rumble-2-1.pcm";
    await page.route(fail, (route) => route.fulfill({ status: 503 }));
    await button(page, "Add").click();
    await button(page, "Download Distant rumble 624 kB").click();
    const retry = button(page, "Download Distant rumble Retry");
    await expect(retry).toBeVisible();
    const clips = () =>
      page.evaluate(
        async () =>
          (await (await caches.open("lunethorn-audio-v1")).keys()).filter((r) =>
            r.url.includes("/distant-rumble-"),
          ).length,
      );
    expect(await clips()).toBe(0);
    await page.unroute(fail);
    await retry.click();
    await expect(
      button(page, "Remove download Distant rumble Offline"),
    ).toBeVisible();
    expect(await clips()).toBe(3);
  });
});
test.describe("touch layout", () => {
  test.use({
    hasTouch: true,
    isMobile: true,
    viewport: { width: 393, height: 852 },
  });
  test("long names, rotation and desktop width do not push controls off the page", async ({
    page,
  }) => {
    const name = "A".repeat(90);
    await save(page, name);
    for (const [width, height] of [
      [393, 852],
      [852, 393],
      [1280, 800],
      [360, 800],
    ]) {
      await page.setViewportSize({ width, height });
      for (const tab of ["My Library", "Studio"]) {
        await page.getByRole("link", { name: tab, exact: true }).tap();
        await expect(
          page.getByRole("heading", { name, exact: true }),
        ).toBeVisible();
        expect(
          await page.evaluate(() => document.documentElement.scrollWidth),
        ).toBeLessThanOrEqual(width);
      }
    }
    await button(page, "Relaxation view").tap();
    const controls = page
      .getByRole("dialog")
      .getByRole("button", { name: "Play" });
    await expect(controls).toBeInViewport();
    await expect(page.locator(".veil")).toHaveAttribute("inert", "", {
      timeout: 6500,
    });
    await page.touchscreen.tap(160, 230);
    await expect(controls).toBeVisible();
    await button(page, "Exit relaxation").tap();
  });
});
