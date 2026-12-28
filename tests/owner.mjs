// Private throwaway database, never the user's local owner.
import { execFileSync } from "node:child_process";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { chromium } from "playwright";
import { header } from "../src/audio/wav.ts";
process.env.PORT = "3197";
await import("./local-server.mjs");
const base = "http://127.0.0.1:3197";
const browser = await chromium.launch({
  channel: "chrome",
  args: ["--mute-audio"],
});
const page = await browser.newPage({ viewport: { width: 360, height: 800 } });
page.setDefaultTimeout(9000);
try {
  const response = await fetch(base + "/api/signup", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      email: "owner@example.com",
      password: "Local-sandbox-only",
    }),
  });
  const data = await response.json();
  execFileSync(process.execPath, ["scripts/owner.mjs", data.user.id]);
  await page.goto(base + "/admin");
  await page.evaluate(
    (token) => localStorage.setItem("lt:session", token),
    data.session,
  );
  await page.reload();
  await page.getByText("Catalog manager").waitFor();
  const button = (name) => page.getByRole("button", { name, exact: true });
  const checkWidth = async () =>
    assert.equal(
      await page.evaluate(() => document.documentElement.scrollWidth),
      360,
    );
  await page.getByRole("searchbox").fill("cafe");
  assert.equal(await page.locator(".admin-sound").count(), 1);
  await button("Preview").click();
  await button("Stop").click();
  await button("Clear search").click();
  assert.equal(await button("Retire sound").count(), 0);
  await button("Manage Window rain").click();
  await button("Retire sound").waitFor();
  await checkWidth();
  await button("Scenes").click();
  assert.ok(await button("Publish scene changes").isDisabled());
  await page.getByLabel("Scene to replace").selectOption("dragon");
  assert.equal(
    await page.getByLabel("Scene name").inputValue(),
    "The Sleeping Dragon",
  );
  await checkWidth();
  await button("Create scene").click();
  await page.getByLabel("Scene name").fill("Candlelit journey");
  await page.getByLabel("Listening category").selectOption("Focus");
  await button("Night train").click();
  await checkWidth();
  page.once("dialog", (d) => d.accept());
  await button("Publish scene").click();
  await page.getByText("Candlelit journey published on Home.").waitFor();
  const after = await (
    await fetch(base + "/api/catalog", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: "{}",
    })
  ).json();
  assert.equal(after.presets.length, 11);
  const created = after.presets.find((p) => p.name === "Candlelit journey");
  assert.equal(created.artwork, "nighttrain");
  assert.equal(created.use, "Focus");
  assert.notEqual(created.art, "rain");
  assert.ok(after.presets.some((p) => p.name === "The Sleeping Dragon"));
  const guest = await browser.newPage({
    viewport: { width: 390, height: 844 },
  });
  await guest.goto(base);
  const card = guest.getByRole("button", { name: "Play Candlelit journey" });
  await card.waitFor();
  assert.match(
    await card.locator(".scene").evaluate((el) => el.style.backgroundImage),
    /nighttrain/,
  );
  await card.click();
  await guest
    .getByRole("button", { name: "Pause Candlelit journey" })
    .waitFor();
  await guest.close();
  await button("Import").click();
  await checkWidth();
  const gaps = page.getByLabel("Min gap (s)");
  assert.equal(await gaps.isVisible(), false);
  await page.getByLabel("Intermittent sound").check();
  await gaps.waitFor();
  await page.getByLabel("Intermittent sound").uncheck();
  const pcm = readFileSync("public/fixtures/rain.pcm");
  const buffer = Buffer.concat([new Uint8Array(header(pcm.length / 2)), pcm]);
  await page.locator("input[type=file]").setInputFiles(
    ["Mist", "Broken", "River"].map((n) => ({
      name: n + ".wav",
      buffer: n === "Broken" ? Buffer.from("invalid audio") : buffer,
      mimeType: "audio/wav",
    })),
  );
  for (const k of ["category", "creator", "source", "license", "proof"])
    await page.locator('input[name="' + k + '"]').fill("Test fixture");
  await page.locator("input[name=approved]").check();
  await page.getByText("Import drafts").click();
  await page.getByText("2 drafts", { exact: false }).waitFor();
  await page.getByText(/Broken\.wav .*Error/i).waitFor();
  await page.getByText("River saved as draft.", { exact: false }).waitFor();
  const btn = page.getByRole("button", { name: "Publish", exact: true });
  await btn.first().click();
  await page.getByText("61 published sounds", { exact: false }).waitFor();
  const published = (
    await (
      await fetch(base + "/api/catalog", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: "{}",
      })
    ).json()
  ).sounds.find((s) => s.category === "Test fixture");
  const clip = await fetch(base + published.files[0]);
  assert.equal(clip.status, 200);
  assert.equal((await clip.arrayBuffer()).byteLength, pcm.length);
  assert.equal(
    await page.evaluate(() => document.documentElement.scrollWidth),
    360,
  );
  console.log(
    "Verified owner, isolated one invalid WAV between two valid drafts, published one and checked the public bytes.",
  );
  await browser.close();
  process.exit(0);
} catch (e) {
  console.error(e);
  console.log((await page.locator("main").innerText()).slice(0, 500));
  await browser.close();
  process.exit(1);
}
