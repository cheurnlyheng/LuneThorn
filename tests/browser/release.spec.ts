import { joinToContinue } from "./account";
import { test, expect, type Page } from "@playwright/test";
const btn = (page: Page, name: string) =>
  page.getByRole("button", { name, exact: true });
test("a saved cover survives reload but stays out of public links", async ({
  page,
}) => {
  await page.goto("/studio");
  await btn(page, "Save").click();
  await joinToContinue(page);
  await page.getByLabel("Mix name").fill("Travel");
  await page
    .getByLabel("Cover image")
    .setInputFiles("public/scenery/nighttrain.webp");
  await btn(page, "Remove photo").waitFor();
  await btn(page, "Save mix").click();
  await page.getByText("Mix saved to My Library.").waitFor();
  await page.reload();
  await expect(page.locator(".mix-heading .scene")).toHaveAttribute(
    "style",
    /data:image\/jpeg/,
  );
  const share = page.waitForRequest((r) => r.url().endsWith("/api/share"));
  await btn(page, "Share").click();
  expect((await share).postDataJSON()).not.toHaveProperty("photo");
  await btn(page, "Close").click();
  await page.goto("/library");
  await expect(page.locator(".mix-cover .scene")).toHaveAttribute(
    "style",
    /data:image\/jpeg/,
  );
  await expect(page.locator("footer")).toHaveCount(0);
});
test("loop and event previews pause the mix and respect prior playback", async ({
  page,
  browserName,
}) => {
  test.skip(browserName === "webkit", "Windows WebKit lacks Web Audio");
  await page.goto("/studio");
  await btn(page, "Play mix").click();
  await btn(page, "Pause mix").waitFor();
  await btn(page, "Preview Window rain").click();
  await expect(btn(page, "Play mix")).toBeVisible();
  await btn(page, "Preview Distant rumble").click();
  await expect(btn(page, "Play mix")).toBeVisible();
  await btn(page, "Stop preview Distant rumble").click();
  await btn(page, "Pause mix").click();
  await btn(page, "Preview Window rain").click();
  await btn(page, "Stop preview Window rain").click();
  await expect(btn(page, "Play mix")).toBeVisible();
});
test("signup requires matching passwords and the password can be changed", async ({
  page,
}) => {
  const email = crypto.randomUUID() + "@example.com";
  const pass = crypto.randomUUID(),
    next = crypto.randomUUID();
  await page.goto("/profile");
  await btn(page, "New here? Create account").click();
  await page.getByLabel("Email", { exact: true }).fill(email);
  await page.getByLabel("Password", { exact: true }).fill(pass);
  await page.getByLabel("Confirm password").fill(next);
  await btn(page, "Create account").click();
  await expect(page.getByText(/Passwords don’t match/)).toBeVisible();
  await page.getByLabel("Confirm password").fill(pass);
  await btn(page, "Create account").click();
  await btn(page, "Change password").click();
  await page.getByLabel("Current password").fill(pass);
  await page.getByLabel("New password", { exact: true }).fill(next);
  await page.getByLabel("Confirm new password").fill(next);
  await btn(page, "Change password").click();
  await page.getByText("Your password has been changed.").waitFor();
  await btn(page, "Sign out").click();
  await page.getByLabel("Email", { exact: true }).fill(email);
  await page.getByLabel("Password", { exact: true }).fill(next);
  await btn(page, "Sign in").click();
  await expect(btn(page, "Sign out")).toBeVisible();
});
