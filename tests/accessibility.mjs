import { chromium } from "playwright";
import AxeBuilder from "@axe-core/playwright";
process.env.PORT = "3198";
await import("./local-server.mjs");
const browser = await chromium.launch({
  channel: "chrome",
  args: ["--mute-audio"],
});
let failed = false;
try {
  const context = await browser.newContext({
    viewport: { width: 360, height: 800 },
    reducedMotion: "reduce",
  });
  const page = await context.newPage();
  page.setDefaultTimeout(9000);
  const button = (name) => page.getByRole("button", { name, exact: true });
  let sharedLink;
  page.on("pageerror", (e) => {
    console.error(e.message);
    failed = true;
  });
  page.on("response", (r) => {
    if (r.status() >= 400 && !r.url().endsWith("/api/resolve")) {
      console.error(r.status(), r.url());
      failed = true;
    }
  });
  async function check(label) {
    const { violations } = await new AxeBuilder({ page })
      .withTags(["wcag2a", "wcag2aa", "wcag21a", "wcag21aa"])
      .analyze();
    console.log(label, violations.length, "rule violations");
    for (const issue of violations) {
      failed = true;
      console.log(
        issue.id,
        issue.nodes[0].target,
        issue.nodes[0].failureSummary,
      );
    }
  }
  for (const path of [
    "/",
    "/studio",
    "/library",
    "/profile",
    "/mix/",
    "/admin",
    "/lab",
  ]) {
    await page.goto("http://127.0.0.1:3198" + path, {
      waitUntil: "networkidle",
    });
    await check(path);
    if (path === "/studio") {
      await page.getByLabel("Edit Distant rumble").click();
      await check("Layer controls");
      await page.keyboard.press("Escape");
      await page.getByRole("button", { name: "Add", exact: true }).click();
      await check("Sound picker");
      await page.keyboard.press("Escape");
      await button("Relaxation view").click();
      await check("Relaxation controls");
      await page.keyboard.press("Escape");
      await button("Share").click();
      sharedLink = await page.getByLabel("Share link").inputValue();
      await check("Share dialog");
      await button("Close").click();
      await button("Save").click();
      await button("New here? Create account").waitFor();
      await check("Sign in to save");
      await button("New here? Create account").click();
      await page.getByLabel("Email").fill("axe-test@example.com");
      const password = crypto.randomUUID();
      await page.getByLabel("Password", { exact: true }).fill(password);
      await page.getByLabel("Confirm password").fill(password);
      await button("Create account").click();
      await page.getByText("Mix saved to My Library.").waitFor();
      await button("Save").click();
      await page.getByLabel("Mix name").fill("Saved evening");
      await check("Save dialog");
      await button("Update mix").click();
      await page.getByText("Mix saved to My Library.").waitFor();
    }
  }
  await page.goto(sharedLink);
  await button("Play mix").waitFor();
  await check("Shared mix with layers");
  await page.getByRole("link", { name: "Profile" }).click();
  await page.getByText("Saved", { exact: true }).waitFor();
  await check("Signed-in profile");
} catch (e) {
  failed = true;
  console.error(e);
} finally {
  await browser.close();
  process.exit(failed ? 1 : 0);
}
