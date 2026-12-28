import { joinToContinue } from "./account";
import { test, expect, type Page } from "@playwright/test";
const button = (p: Page, name: string) =>
  p.getByRole("button", { name, exact: true });
const tap = (p: Page, name: string) => button(p, name).click();
const section = (p: Page, name: string) =>
  p.getByRole("heading", { name, exact: true });
const library = (p: Page) =>
  p.getByRole("link", { name: "My Library" }).click();
test.beforeEach(async ({ page }) => {
  await page.goto("/studio");
  await expect(button(page, "Save")).toBeEnabled();
});
test("find a sound without its accent, favorite it and add it from the library", async ({
  page,
}) => {
  await tap(page, "Add");
  await page.getByRole("searchbox").fill("  CAFE   mur ");
  await tap(page, "Favorite Café murmur");
  await joinToContinue(page);
  await library(page);
  await tap(page, "Favorites");
  await expect(section(page, "Indoors")).toBeVisible();
  await tap(page, "Add Café murmur Continuous");
  await expect(button(page, "Edit Café murmur")).toBeVisible();
  await page.reload();
  await expect(button(page, "Edit Café murmur")).toBeVisible();
});
test("after a reload update the same mix, save a copy and keep both versions", async ({
  page,
}) => {
  await tap(page, "Save");
  await joinToContinue(page);
  await page.getByLabel("Mix name").fill("Storm");
  await tap(page, "Save mix");
  await expect(page.getByText("Mix saved to My Library.")).toBeVisible();
  await page.reload();
  await tap(page, "Remove Forest wind");
  await tap(page, "Save");
  await tap(page, "Update mix");
  await expect(page.getByText("Mix saved to My Library.")).toBeVisible();
  await tap(page, "Save");
  await page.getByLabel("Mix name").fill("Quiet storm");
  await tap(page, "Save as new");
  await library(page);
  await expect(page.locator(".saved-mix")).toHaveCount(2);
  await expect(
    page.locator(".saved-mix").filter({ has: section(page, "Storm") }),
  ).toContainText("2 layers");
  await tap(page, "Edit Quiet storm");
  await tap(page, "Remove Distant rumble");
  await tap(page, "Save");
  await tap(page, "Update mix");
  await library(page);
  await expect(
    page.locator(".saved-mix").filter({ has: section(page, "Quiet storm") }),
  ).toContainText("1 layer");
  await expect(
    page.locator(".saved-mix").filter({ has: section(page, "Storm") }),
  ).toContainText("2 layers");
});
test("browse by headings then narrow results and clear search without losing category", async ({
  page,
}) => {
  await tap(page, "Add");
  const dialog = page.getByRole("dialog");
  await expect(dialog.getByRole("heading", { level: 3 })).toHaveCount(12);
  await expect(dialog.locator(".sound-row")).toHaveCount(60);
  await page.getByLabel("Sound category").last().selectOption("Thunder");
  await expect(dialog.getByRole("heading", { level: 3 })).toHaveCount(1);
  await expect(section(page, "Thunder")).toBeVisible();
  await expect(dialog.locator(".sound-row")).toHaveCount(8);
  await page.getByRole("searchbox").fill("  thunder   rolling ");
  await expect(dialog.locator(".sound-row")).toHaveCount(1);
  await tap(page, "Clear search");
  await expect(page.getByRole("searchbox")).toBeFocused();
  await expect(dialog.locator(".sound-row")).toHaveCount(8);
  await tap(page, "Add Rolling thunder Intermittent");
  await expect(button(page, "Edit Rolling thunder")).toBeVisible();
});
test("offline collection only shows downloaded groups and cleans up the last removal", async ({
  page,
  context,
}) => {
  await page.evaluate(async () => {
    await navigator.serviceWorker.ready;
  });
  await tap(page, "Add");
  await page.getByRole("button", { name: /^Download Window rain / }).click();
  await expect(
    button(page, "Remove download Window rain Offline"),
  ).toBeVisible();
  await tap(page, "Close");
  await library(page);
  await context.setOffline(true);
  await tap(page, "Offline");
  await expect(section(page, "Rain")).toBeVisible();
  await expect(page.getByRole("heading", { level: 3 })).toHaveCount(1);
  await expect(page.getByText(/1 sound ·/)).toBeVisible();
  page.once("dialog", (d) => d.accept());
  await tap(page, "Remove download Window rain Offline");
  await expect(section(page, "Rain")).toHaveCount(0);
  await expect(page.getByText("No offline sounds yet.")).toBeVisible();
});
test("landscape browsing keeps the final sound reachable and its heading in view", async ({
  page,
}) => {
  await page.setViewportSize({ width: 568, height: 320 });
  await tap(page, "Add");
  const list = page.getByRole("dialog").locator(".sound-list");
  const last = button(page, "Add Green noise Continuous");
  await last.scrollIntoViewIfNeeded();
  await expect(last).toBeInViewport({ ratio: 0.98 });
  await expect(section(page, "Noise")).toBeInViewport();
  expect(await list.evaluate((el) => el.scrollWidth - el.clientWidth)).toBe(0);
  await last.click();
  await expect(button(page, "Edit Green noise")).toBeVisible();
});
test("fill all ten layers, remove one and add a replacement", async ({
  page,
}) => {
  await page.setViewportSize({ width: 1280, height: 800 });
  const add = button(page, "Add Tent rain Continuous");
  for (let i = 0; i < 7; i++) await add.click();
  await expect(add).toBeDisabled();
  await expect(page.getByText(/All 10 layers/)).toBeVisible();
  await expect(button(page, "Preview Tent rain Continuous")).toBeEnabled();
  await tap(page, "Remove Window rain");
  await expect(add).toBeEnabled();
  await tap(page, "Add Glasshouse rain Continuous");
  await expect(page.locator("article.layer")).toHaveCount(10);
  await expect(button(page, "Edit Glasshouse rain")).toBeVisible();
  await page.reload();
  await expect(page.locator("article.layer")).toHaveCount(10);
});
test("unfavorite the last sound, then find it again through Studio", async ({
  page,
}) => {
  await tap(page, "Add");
  await tap(page, "Favorite Window rain");
  await joinToContinue(page);
  await library(page);
  await tap(page, "Favorites");
  await expect(section(page, "Rain")).toBeVisible();
  await tap(page, "Favorite Window rain");
  await expect(section(page, "Rain")).toHaveCount(0);
  await expect(page.getByText("No favorite sounds yet.")).toBeVisible();
  await page.getByRole("link", { name: "Studio", exact: true }).click();
  await tap(page, "Add");
  await expect(button(page, "Favorite Window rain")).toHaveAttribute(
    "aria-pressed",
    "false",
  );
});
test("a shared mix can be paused, saved once, reopened and customized", async ({
  page,
  browserName,
}) => {
  await tap(page, "Share");
  const url = await page.getByLabel("Share link").inputValue();
  await page.goto(url);
  if (browserName === "chromium") {
    await tap(page, "Play mix");
    await tap(page, "Pause mix");
    await expect(button(page, "Play")).toBeVisible();
    await tap(page, "Play mix");
    await expect(button(page, "Pause")).toBeVisible();
  }
  await tap(page, "Save a copy");
  await joinToContinue(page);
  await expect(button(page, "Saved to My Library")).toBeDisabled();
  await expect(
    page.getByText("Mix saved to My Library.", { exact: true }),
  ).toBeVisible();
  await page.reload();
  await expect(button(page, "Saved to My Library")).toBeDisabled();
  await tap(page, "Customize");
  await tap(page, "Remove Forest wind");
  await library(page);
  await expect(page.locator(".saved-mix")).toHaveCount(1);
  await expect(page.locator(".saved-mix")).toContainText("3 layers");
});
test("Favorites searches both collections above the results, and the footer stays clear of playback", async ({
  page,
}) => {
  await tap(page, "Add");
  await tap(page, "Favorite Window rain");
  await joinToContinue(page);
  await page.getByRole("link", { name: "Home", exact: true }).click();
  await tap(page, "Favorite scene The Sleeping Dragon");
  if (await page.evaluate(() => typeof AudioContext === "function")) {
    await tap(page, "Play The Sleeping Dragon");
    await tap(page, "Pause");
  }
  await library(page);
  await tap(page, "Favorites");
  const input = page.getByRole("searchbox");
  for (const width of [320, 393, 1180]) {
    await page.setViewportSize({ width, height: 790 });
    const search = await input.boundingBox();
    for (const name of ["Favorite scenes", "Favorite sounds"]) {
      const title = await section(page, name).boundingBox();
      expect(title!.y - search!.y - search!.height).toBeGreaterThanOrEqual(16);
      const gap = await section(page, name).evaluate(
        (el) =>
          el.nextElementSibling!.getBoundingClientRect().top -
          el.getBoundingClientRect().bottom,
      );
      expect(gap).toBeGreaterThanOrEqual(12);
    }
    expect(
      await page.evaluate(() => document.documentElement.scrollWidth),
    ).toBeLessThanOrEqual(width);
  }
  await input.fill("dragon");
  await expect(section(page, "The Sleeping Dragon")).toBeVisible();
  await expect(section(page, "Favorite sounds")).toHaveCount(0);
  await input.fill("window");
  await expect(section(page, "Favorite scenes")).toHaveCount(0);
  await expect(button(page, "Favorite Window rain")).toBeVisible();
  await input.fill("unmatched");
  await expect(page.getByText("No favorites match your search.")).toBeVisible();
  await tap(page, "Clear search");
  await page.setViewportSize({ width: 393, height: 790 });
  await expect(page.locator("footer")).toHaveCount(0);
  await page.getByRole("link", { name: "Home", exact: true }).click();
  await page.evaluate(() => window.scrollTo(0, document.body.scrollHeight));
  await tap(page, "Listening guide");
  await tap(page, "Close");
  await tap(page, "Back to top");
  await expect(page.locator(".top .logo")).toBeFocused();
  await expect(
    button(page, "Start listening").or(button(page, "Another scene")),
  ).toBeInViewport();
});
test("both select controls line up on short and tall phones", async ({
  page,
}) => {
  await tap(page, "Edit Forest wind");
  for (const width of [320, 393, 852]) {
    await page.setViewportSize({ width, height: width === 852 ? 393 : 790 });
    const controls = await page
      .getByRole("dialog")
      .locator("select")
      .evaluateAll((nodes) =>
        nodes.map((n) => {
          const style = getComputedStyle(n);
          const { left, right } = n.getBoundingClientRect();
          return {
            left,
            right,
            position: style.backgroundPosition,
            image: style.backgroundImage,
            padding: parseFloat(style.paddingRight),
          };
        }),
      );
    expect(controls).toHaveLength(2);
    expect(controls[0]).toEqual(controls[1]);
    expect(controls[0].image).toContain("svg");
    expect(controls[0].padding).toBeGreaterThanOrEqual(28);
  }
});
