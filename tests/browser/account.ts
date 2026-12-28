import { expect, type Page } from "@playwright/test";

// Exercise the real local sign-up flow after a gated action.
export async function joinToContinue(page: Page) {
  const button = (name: string) =>
    page.getByRole("button", { name, exact: true });
  await expect(page).toHaveURL(/\/profile$/);
  await expect(button("Sign in")).toBeVisible();
  await button("New here? Create account").click();
  const email = crypto.randomUUID() + "@example.com";
  const password = crypto.randomUUID();
  await page.getByLabel("Email").fill(email);
  await page.getByLabel("Password", { exact: true }).fill(password);
  await page.getByLabel("Confirm password").fill(password);
  await button("Create account").click();
  await expect(page).not.toHaveURL(/\/profile$/);
  return { email, password };
}

export async function saveAsGuest(page: Page, name: string, cover?: string) {
  const button = (label: string) =>
    page.getByRole("button", { name: label, exact: true });
  await button("Rename mix").click();
  await page.getByLabel("Mix name").fill(name);
  if (cover) {
    await page.getByLabel("Cover image").setInputFiles(cover);
    await button("Remove photo").waitFor();
  }
  await button("Done").click();
  await button("Save").click();
  const account = await joinToContinue(page);
  await expect(page.getByText("Mix saved to My Library.")).toBeVisible();
  await expect(page.getByRole("dialog")).toHaveCount(0);
  await expect(page.locator(".mix-heading h1")).toHaveText(name);
  return account;
}
