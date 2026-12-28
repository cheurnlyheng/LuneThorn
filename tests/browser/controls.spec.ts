import { joinToContinue } from "./account";
import { test, expect, type Page } from "@playwright/test";
const btn = (page: Page, name: string) =>
  page.getByRole("button", { name, exact: true });
const nav = (page: Page, name: string) =>
  page.getByRole("link", { name, exact: true }).click();
const draft = (page: Page) =>
  page.evaluate(() => localStorage.getItem("lt:draft"));

test.beforeEach(async ({ page }) => {
  page.on("pageerror", (error) => {
    throw error;
  });
  await page.goto("/studio");
  await expect(btn(page, "Play mix")).toBeEnabled();
  await expect(page.getByText(/Sleep mode|Prepare for sleep/)).toHaveCount(0);
});
test("clear from the player, undo and keep saved mixes after clearing and reloading", async ({
  page,
  browserName,
}) => {
  await btn(page, "Save").click();
  await joinToContinue(page);
  await page.getByLabel("Mix name").fill("Quiet garden");
  await btn(page, "Save mix").click();
  await expect(page.getByText("Mix saved to My Library.")).toBeVisible();
  if (browserName === "chromium") {
    await btn(page, "Play mix").click();
    await expect(btn(page, "Pause mix")).toBeVisible();
    await nav(page, "Home");
    await btn(page, "Pause").click();
    await btn(page, "Clear mix").click();
    await expect(page.locator(".player")).toHaveCount(0);
    await btn(page, "Undo").click();
    await expect(page.locator(".player")).toContainText("Quiet garden");
    await btn(page, "Customize Quiet garden").click();
  }
  await btn(page, "Clear all").click();
  await expect(page.locator("article.layer")).toHaveCount(0);
  await btn(page, "Undo mix").click();
  await expect(page.locator("article.layer")).toHaveCount(3);
  await btn(page, "Clear mix").click();
  await page.reload();
  await expect(page.getByRole("heading", { name: "New mix" })).toBeVisible();
  await expect(btn(page, "Play mix")).toBeDisabled();
  await nav(page, "My Library");
  await expect(btn(page, "Play Quiet garden")).toBeVisible();
  await expect(page.locator(".player")).toHaveCount(0);
});

test("rename a cleared draft before adding sounds and keep the name after reload", async ({
  page,
}) => {
  await btn(page, "Clear all").click();
  await expect(btn(page, "Undo")).toBeVisible();
  await expect(btn(page, "Undo")).toBeHidden({ timeout: 3300 });
  await expect(btn(page, "Undo mix")).toBeVisible();
  await btn(page, "Rename mix").click();
  const field = page.getByLabel("Mix name");
  await field.fill("   ");
  await expect(btn(page, "Done")).toBeDisabled();
  await field.fill("Night garden");
  await field.press("Enter");
  await page.reload();
  await expect(page.locator(".mix-heading h1")).toHaveText("Night garden");
  await btn(page, "Add").click();
  await btn(page, "Add Window rain Continuous").click();
  await btn(page, "Save").click();
  await expect(page.getByRole("dialog")).toHaveCount(0);
  await btn(page, "Continue as guest").click();
  await expect(page.locator(".mix-heading h1")).toHaveText("Night garden");
  await expect(btn(page, "Edit Window rain")).toBeVisible();
  await expect(page.getByRole("dialog")).toHaveCount(0);
});
test("the picker fits small screens with separate preview, add and remove targets", async ({
  page,
}) => {
  for (const width of [320, 393, 768, 1024]) {
    await page.setViewportSize({ width, height: 780 });
    await expect(btn(page, "Save")).toHaveText("Save");
    await expect(btn(page, "Play mix")).toHaveText("Play");
    const rows = await page
      .locator(".tools button")
      .evaluateAll((nodes) => nodes.map((n) => n.getBoundingClientRect().top));
    expect(new Set(rows).size).toBe(1);
    await btn(page, "Add").click();
    for (const label of [
      "Preview Window rain Continuous",
      "Add Window rain Continuous",
      "Favorite Window rain",
    ]) {
      const button = btn(page, label);
      await expect(button).toBeInViewport({ ratio: 0.99 });
      const box = await button.boundingBox();
      expect(Math.min(box!.height, box!.width)).toBeGreaterThanOrEqual(44);
    }
    expect(
      await page.evaluate(() => document.documentElement.scrollWidth),
    ).toBeLessThanOrEqual(width);
    if (width < 901) await btn(page, "Close").click();
    await expect(btn(page, "Remove Window rain")).toBeInViewport();
  }
});

test.describe("Studio listening", () => {
  test.beforeEach(async ({ page }) => {
    test.skip(
      !(await page.evaluate(() => typeof AudioContext === "function")),
      "Requires Web Audio",
    );
    await page.evaluate(() => {
      const create = AudioContext.prototype.createDynamicsCompressor;
      AudioContext.prototype.createDynamicsCompressor = function () {
        const out = create.call(this),
          meter = this.createAnalyser();
        out.connect(meter);
        Reflect.set(window, "hasSignal", () => {
          const data = new Float32Array(meter.fftSize);
          meter.getFloatTimeDomainData(data);
          return (
            this.state === "running" && data.some((x) => Math.abs(x) > 0.0001)
          );
        });
        return out;
      };
    });
  });
  const audible = (page: Page) =>
    page.evaluate(() => Reflect.get(window, "hasSignal")?.() ?? false);

  test("every built-in sound produces an audio signal in preview without adding a layer", async ({
    page,
  }) => {
    test.setTimeout(120000);

    await btn(page, "Add").click();
    const dialog = page.getByRole("dialog");
    const rows = dialog.locator(".sound-row");
    await expect(rows).toHaveCount(60);
    const original = await draft(page);
    for (const row of await rows.all()) {
      const play = row.getByRole("button", { name: /^Preview / });
      const title = await play.getAttribute("title");
      await test.step(title ?? "Preview sound", async () => {
        await play.click();
        await expect.poll(() => audible(page), { timeout: 4000 }).toBe(true);
        await row.getByRole("button", { name: /^Stop preview / }).click();
        await expect.poll(() => audible(page)).toBe(false);
      });
    }
    await btn(page, "Close").click();
    expect(await draft(page)).toBe(original);
    await expect(page.locator("article.layer")).toHaveCount(3);
  });
  test("download, preview offline without adding, play just one layer, then remove it", async ({
    page,
    context,
  }) => {
    await page.evaluate(async () => {
      await navigator.serviceWorker.ready;
    });
    await btn(page, "Add").click();
    await page.getByRole("button", { name: /^Download Rooftop rain/ }).click();
    await expect(
      btn(page, "Remove download Rooftop rain Offline"),
    ).toBeVisible();
    await context.setOffline(true);
    await page.getByLabel("Sound category").last().selectOption("Offline");
    const original = await draft(page);
    await btn(page, "Preview Rooftop rain Continuous").click();
    await expect.poll(() => audible(page)).toBe(true);
    expect(await draft(page)).toBe(original);
    await btn(page, "Stop preview Rooftop rain Previewing").click();
    await expect.poll(() => audible(page)).toBe(false);
    await btn(page, "Preview Rooftop rain Continuous").click();
    await expect.poll(() => audible(page)).toBe(true);
    await btn(page, "Add Rooftop rain Continuous").click();
    await expect.poll(() => audible(page)).toBe(false);
    await expect(page.locator("article.layer")).toHaveCount(4);
    await expect(btn(page, "Play Rooftop rain")).toBeFocused();
    await btn(page, "Play Rooftop rain").click();
    await expect.poll(() => audible(page)).toBe(true);
    await expect(btn(page, "Play Window rain")).toBeVisible();
    await expect(page.locator("article .danger")).toHaveCount(0);
    await btn(page, "Remove Rooftop rain").click();
    await expect.poll(() => audible(page)).toBe(false);
    await expect(btn(page, "Play")).toBeVisible();
    await expect(page.locator("article.layer")).toHaveCount(3);
    await nav(page, "My Library");
    await btn(page, "Offline").click();
    await btn(page, "Preview Rooftop rain Continuous").click();
    await expect.poll(() => audible(page)).toBe(true);
    await nav(page, "Home");
    await expect.poll(() => audible(page)).toBe(false);
  });
  test("preview switch, dismiss and resume keep paused timers frozen and preserve playing layers", async ({
    page,
  }) => {
    await btn(page, "Edit Forest wind").click();
    await page.getByLabel("Stop layer after").selectOption("15");
    await btn(page, "Apply changes").click();
    await btn(page, "Play mix").click();
    await expect.poll(() => audible(page)).toBe(true);
    const timer = page.getByText(/s left/);
    await expect(timer).toBeVisible();
    await btn(page, "Pause mix").click();
    const time = await timer.innerText();
    await btn(page, "Add").click();
    await btn(page, "Preview Window rain Continuous").click();
    await expect.poll(() => audible(page)).toBe(true);
    await btn(page, "Preview Rooftop rain Continuous").click();
    await expect(
      btn(page, "Stop preview Rooftop rain Previewing"),
    ).toBeVisible();
    await expect(btn(page, "Preview Window rain Continuous")).toBeVisible();
    await page.waitForTimeout(2300);
    await btn(page, "Close").click();
    await expect.poll(() => audible(page)).toBe(false);
    await btn(page, "Play").click();
    await expect.poll(() => audible(page)).toBe(true);
    await page.waitForTimeout(550);
    expect(
      parseInt(time.match(/(\d+)s left/)![1]) -
        parseInt((await timer.innerText()).match(/(\d+)s left/)![1]),
    ).toBeLessThanOrEqual(1);
    await btn(page, "Add").click();
    await btn(page, "Preview Tent rain Continuous").click();
    await btn(page, "Stop preview Tent rain Previewing").click();
    await btn(page, "Close").click();
    await expect(btn(page, "Pause mix")).toBeVisible();
    await expect.poll(() => audible(page)).toBe(true);
    await btn(page, "Clear mix").click();
    await expect.poll(() => audible(page)).toBe(false);
  });
  test("Play on an intermittent sound is immediate and Play mix restores all layers", async ({
    page,
  }) => {
    await btn(page, "Play Distant rumble").click();
    await expect.poll(() => audible(page), { timeout: 3000 }).toBe(true);
    await expect(btn(page, "Play Forest wind")).toBeVisible();
    await btn(page, "Play mix").click();
    await expect(btn(page, "Stop Forest wind")).toBeVisible();
    await btn(page, "Stop Forest wind").click();
    await expect(btn(page, "Stop Window rain")).toBeVisible();
    await btn(page, "Stop Distant rumble").click();
    await btn(page, "Stop Window rain").click();
    await expect.poll(() => audible(page)).toBe(false);
    await expect(btn(page, "Play")).toBeVisible();
  });
  test.describe("without service worker", () => {
    test.use({ serviceWorkers: "block" });
    test("failed previews can be retried and closing cancels a pending clip", async ({
      page,
    }) => {
      const pattern = "**/sounds/rooftop-rain-*.pcm";
      await page.route(pattern, (r) => r.abort(), { times: 1 });
      await btn(page, "Add").click();
      await btn(page, "Preview Rooftop rain Continuous").click();
      await expect(page.getByRole("dialog").getByRole("alert")).toContainText(
        "Can’t preview",
      );
      await btn(page, "Preview Rooftop rain Continuous").click();
      await expect.poll(() => audible(page)).toBe(true);
      await btn(page, "Stop preview Rooftop rain Previewing").click();
      let release!: () => void;
      const waiting = new Promise<void>((resolve) => {
        release = resolve;
      });
      await page.route(pattern, async (r) => {
        await waiting;
        await r.continue();
      });
      await btn(page, "Preview Rooftop rain Continuous").click();
      await expect(
        btn(page, "Cancel preview Rooftop rain Loading…"),
      ).toBeVisible();
      await btn(page, "Close").click();
      release();
      await page.waitForTimeout(500);
      expect(await audible(page)).toBe(false);
      await expect(page.locator("article.layer")).toHaveCount(3);
    });
  });
});
