// Run against the hosted static build. Real Better Auth, in-memory accounts, no outbound email.
import { chromium, expect } from "@playwright/test";
import { DatabaseSync } from "node:sqlite";
import { randomBytes } from "node:crypto";
import { accounts } from "../server/auth.mjs";
import relay from "../api/relay.js";
import { empty } from "../src/lib/library.ts";

process.env.PORT = "3196";
await import("./local-server.mjs");
const database = new DatabaseSync(":memory:");
const auth = await accounts(database, {
  APP_ORIGIN: "https://example.com",
  EMAIL_FROM: "noreply@example.com",
  RESEND_API_KEY: "fake",
  BETTER_AUTH_SECRET: randomBytes(48).toString("hex"),
});
const browser = await chromium.launch({
  channel: "chrome",
  args: ["--mute-audio"],
});
const page = await browser.newPage({
  viewport: { width: 360, height: 800 },
  serviceWorkers: "block",
});
page.setDefaultTimeout(7000);
const original = globalThis.fetch;
let cookie = "",
  code = "";
process.env.LUNETHORN_API_ORIGIN = "https://test.invalid";
process.env.LUNETHORN_PROXY_SECRET = "test-only";
globalThis.fetch = async (url, init) => {
  if (url.startsWith("https://test.invalid/api/")) {
    const path = new URL(url).pathname.slice(5);
    const headers = new Headers(init.headers);
    const responseHeaders = new Headers();
    try {
      const data =
        path === "session"
          ? { user: await auth.identify(headers) }
          : path === "library"
            ? { rev: 0, data: empty() }
            : path === "links"
              ? []
              : await auth.handle(path, JSON.parse(init.body), headers, {
                  setHeader(key, values) {
                    for (const value of values)
                      responseHeaders.append(key, value);
                  },
                });
      return Response.json(data, { headers: responseHeaders });
    } catch (error) {
      return Response.json(
        { error: error.message },
        { status: error.status ?? 500 },
      );
    }
  }
  if (url !== "https://api.resend.com/emails")
    throw Error("Unexpected external request");
  code = JSON.parse(init.body).text.match(/\b\d{6}\b/)[0];
  return Response.json({ id: "sent" });
};
const button = (name) =>
  page.getByRole("button", { name, exact: true }).click();
const fill = (label, value) =>
  page.getByLabel(label, { exact: true }).fill(value);
const email = "tester@example.com",
  password = randomBytes(16).toString("hex");
await page.route("**/api/*", async (route) => {
  const req = route.request(),
    path = new URL(req.url()).pathname.slice(5);
  if (path === "catalog") return route.continue();
  let status = 200,
    json;
  await relay(
    {
      query: { route: path },
      method: req.method(),
      body: req.postDataJSON(),
      headers: {
        host: "example.com",
        origin: "https://example.com",
        "content-type": "application/json",
        cookie,
      },
    },
    {
      setHeader(key, values) {
        if (key !== "Set-Cookie") return;
        const value = values.find((s) =>
          s.startsWith("__Secure-lunethorn.session_token="),
        );
        if (value) cookie = value.split(";")[0];
      },
      status(n) {
        status = n;
        return this;
      },
      json(value) {
        json = value;
      },
      send(bytes) {
        json = JSON.parse(bytes.toString());
      },
    },
  );
  await route.fulfill({ status, json });
});
try {
  await page.goto("http://127.0.0.1:3196/profile");
  await button("New here? Create account");
  await fill("Email", email);
  await fill("Password", password);
  await fill("Confirm password", password);
  await button("Create account");
  await page.getByLabel("Verification code").waitFor();
  await fill("Verification code", code);
  await button("Verify and sign in");
  await button("Change password");
  await fill("Current password", password);
  await fill("New password", password + "a");
  await fill("Confirm new password", password + "a");
  await button("Change password");
  await expect(page.getByText("Your password has been changed.")).toBeVisible();
  await button("Sign out");
  await button("Forgot password?");
  await fill("Email", email);
  await button("Email me a code");
  await page.getByLabel("Verification code").waitFor();
  await fill("Verification code", code);
  await fill("New password", password + "b");
  await fill("Confirm new password", password + "b");
  await button("Save password");
  await expect(
    page.getByText("Password changed. Sign in with your new password."),
  ).toBeVisible();
  await fill("Email", email);
  await fill("Password", password + "b");
  await button("Sign in");
  await expect(
    page.getByRole("button", { name: "Change password" }),
  ).toBeVisible();
  database.exec("UPDATE account SET providerId='google', password=NULL");
  await page.reload();
  await button("Set new password");
  await button("Email me a code");
  await page.getByLabel("Verification code").waitFor();
  await fill("Verification code", code);
  await fill("Set new password", password + "c");
  await fill("Confirm new password", password + "c");
  await button("Save password");
  await expect(
    page.getByText("Password changed. Sign in with your new password."),
  ).toBeVisible();
  console.log(
    "Hosted Profile passed signup, verification, change, recovery, login and Google-only password setup.",
  );
} catch (err) {
  console.error(
    String(err).slice(0, 400),
    (await page.locator("main").innerText()).slice(0, 300),
  );
  process.exitCode = 1;
} finally {
  globalThis.fetch = original;
  await browser.close();
  database.close();
  process.exit(process.exitCode ?? 0);
}
