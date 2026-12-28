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
