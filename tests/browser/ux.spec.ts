import { joinToContinue } from "./account";
import { expect, test, type Page } from "@playwright/test";

const button = (page: Page, name: string) =>
  page.getByRole("button", { name, exact: true });
test("the illustrated home page reopens offline and random scene playback carries into Studio", async ({
  page,
  context,
  browserName,
}) => {
  await page.goto("/");
  await expect(button(page, "Start listening")).toBeVisible();
  if (browserName === "chromium") {
    await button(page, "Start listening").click();
    const another = button(page, "Another scene");
    await expect(another).toBeVisible();
    const active = page.locator('.card[data-playing="true"] h3');
    const first = await active.innerText();
    await another.click();
    await expect(active).not.toHaveText(first);
    await expect(page.locator(".player strong")).toHaveText(
      await active.innerText(),
    );
    await button(page, "Open Studio").click();
    await expect(button(page, "Pause")).toBeVisible();
    await expect(page.locator("article.layer")).toHaveCount(3);
    await button(page, "Pause").click();
    await page.getByRole("link", { name: "Home", exact: true }).click();
  }
  await page.evaluate(async () => {
    await navigator.serviceWorker.ready;
  });
  await context.setOffline(true);
  await page.reload();
  const crest = button(page, "Lunethorn").locator(".crest");
  await expect(crest).toBeVisible();
  await expect(crest).toHaveCSS("background-image", /mark\.svg/);
  const iconSizes = await page.evaluate(async () =>
    Promise.all(
      ["/mark.svg", "/icon-180.png", "/icon-192.png", "/icon-512.png"].map(
        async (src) => {
          const image = new Image();
          image.src = src;
          await image.decode();
          return image.naturalWidth;
        },
      ),
    ),
  );
  expect(iconSizes[0]).toBeGreaterThan(0);
  expect(iconSizes.slice(1)).toEqual([180, 192, 512]);
  await expect(page.locator(".home .scene")).toHaveCount(11);
  const widths = await page.locator(".home .scene").evaluateAll(async (nodes) =>
    Promise.all(
      nodes.map(async (node) => {
        const image = new Image();
        image.src = getComputedStyle(node).backgroundImage.slice(5, -2);
        await image.decode();
        return image.naturalWidth;
      }),
    ),
  );
  expect(Math.min(...widths)).toBeGreaterThanOrEqual(1200);
  for (const width of [320, 393, 768, 1366]) {
    await page.setViewportSize({ width, height: 800 });
    expect(
      await page.evaluate(() => document.documentElement.scrollWidth),
    ).toBeLessThanOrEqual(width);
    await expect(button(page, "Open Studio")).toBeInViewport({ ratio: 0.99 });
  }
});
test("desktop Add sound focuses the visible picker and empty search can be cleared", async ({
  page,
}) => {
  await page.setViewportSize({ width: 1366, height: 825 });
  await page.goto("/studio");
  await page.getByRole("link", { name: "Profile", exact: true }).focus();
  await page.keyboard.press("Tab");
  const skip = button(page, "Skip to mix controls");
  await expect(skip).toBeFocused();
  await expect(skip).toBeInViewport({ ratio: 1 });
  await page.keyboard.press("Enter");
  await expect(button(page, "Add")).toBeFocused();
  await page.keyboard.press("Enter");
  const search = page.getByRole("searchbox");
  await expect(search).toBeFocused();
  await expect(page.getByRole("dialog")).toHaveCount(0);
  await search.fill("No sound by this name");
  await button(page, "Clear filters").click();
  await expect(search).toHaveValue("");
  await expect(button(page, "Add Window rain Continuous")).toBeInViewport({
    ratio: 1,
  });
  const bottom = await page.locator(".studio aside").boundingBox();
  const player = await page.locator(".player").boundingBox();
  expect(bottom!.y + bottom!.height).toBeLessThanOrEqual(player!.y);
});
test("the editor keeps Apply and Close reachable in short portrait and landscape layouts", async ({
  page,
}) => {
  await page.goto("/studio");
  await expect(page.locator(".studio")).toHaveAttribute("aria-busy", "false");
  const edit = button(page, "Edit Distant rumble");
  await edit.focus();
  await expect(edit).toBeFocused();
  await page.keyboard.press("Enter");
  const dialog = page.getByRole("dialog");
  const apply = button(page, "Apply changes");
  for (const [width, height] of [
    [360, 800],
    [320, 568],
    [393, 852],
    [852, 393],
  ]) {
    await page.setViewportSize({ width, height });
    for (const end of [false, true]) {
      await dialog.evaluate((d, end) => {
        d.scrollTop = end ? d.scrollHeight : 0;
      }, end);
      for (const target of [apply, button(page, "Close")]) {
        await expect(target).toBeInViewport({ ratio: 0.99 });
        await expect
          .poll(() =>
            target.evaluate((el) => {
              const rect = el.getBoundingClientRect();
              return el.contains(
                document.elementFromPoint(
                  rect.x + rect.width / 2,
                  rect.y + rect.height / 2,
                ),
              );
            }),
          )
          .toBe(true);
      }
      expect(await dialog.evaluate((d) => d.scrollWidth - d.clientWidth)).toBe(
        0,
      );
    }
  }
  await page.keyboard.press("Escape");
  await expect(edit).toBeFocused();
});
test("saved actions stay together, notices clear and an open mixer can keep playing", async ({
  page,
  browserName,
}) => {
  await page.goto("/studio");
  await button(page, "Save").click();
  await joinToContinue(page);
  await page.getByLabel("Mix name").fill("Evening rain");
  await button(page, "Save mix").click();
  await expect(page.getByText("Mix saved to My Library.")).toBeVisible();
  await page.getByRole("link", { name: "My Library" }).click();
  await expect(page.locator(".toast")).toHaveCount(0);
  const actions = page.locator(".mix-actions button");
  await expect(actions).toHaveCount(3);
  const rows = await actions.evaluateAll((buttons) =>
    buttons.map((b) => b.getBoundingClientRect().top),
  );
  expect(new Set(rows).size).toBe(1);
  if (browserName === "chromium") {
    await button(page, "Play Evening rain").click();
    await expect(button(page, "Pause Evening rain")).toBeVisible();
  }
  await button(page, "Edit Evening rain").click();
  await expect(button(page, "Edit Forest wind")).toBeVisible();
  if (browserName === "chromium")
    await expect(button(page, "Pause")).toBeVisible();
  await button(page, "Remove Forest wind").click();
  await page.getByRole("link", { name: "My Library" }).click();
  await button(page, "Edit Evening rain").click();
  await expect(button(page, "Edit Forest wind")).toBeVisible();
  await button(page, "Undo mix").click();
  await expect(button(page, "Edit Forest wind")).toHaveCount(0);
});
