import { DatabaseSync } from "node:sqlite";
import assert from "node:assert/strict";
import { randomBytes } from "node:crypto";
import { accounts } from "../server/auth.mjs";

const db = new DatabaseSync(":memory:");
const env = {
  RAILWAY_PUBLIC_DOMAIN: "localhost",
  BETTER_AUTH_SECRET: randomBytes(48).toString("hex"),
};
const app = await accounts(db, env);
let cookie = "";
const response = {
  setHeader(name, values) {
    assert.equal(name, "Set-Cookie");
    const token = values.find((v) =>
      v.startsWith("__Secure-lunethorn.session_token="),
    );
    assert.match(token, /HttpOnly/i);
    assert.match(token, /Secure/i);
    cookie = token.split(";")[0];
  },
};
const input = {
  email: "listener@example.com",
  password: randomBytes(32).toString("hex"),
};
const headers = new Headers();
const { user } = await app.handle("signup", input, headers, response);
assert.equal(user.admin, false);
assert.match(user.id, /^[a-z0-9-]+$/);
headers.set("cookie", cookie);
assert.deepEqual(await app.identify(headers), user);
await app.handle("logout", {}, headers, response);
assert.equal(await app.identify(headers), null);
const ownerApp = await accounts(db, { ...env, OWNER_ID: user.id });
assert.equal(
  (await ownerApp.handle("login", input, new Headers(), response)).user.admin,
  true,
);
assert.deepEqual(await app.handle("options"), {
  google: false,
  recovery: false,
});
const configured = await accounts(db, {
  ...env,
  APP_ORIGIN: "https://example.com",
  GOOGLE_CLIENT_ID: "fake",
  GOOGLE_CLIENT_SECRET: "fake",
  RESEND_API_KEY: "fake",
  EMAIL_FROM: "noreply@example.com",
});
let state;
const { url } = await configured.handle("google", {}, new Headers(), {
  setHeader(_, cookies) {
    state = cookies;
  },
});
assert.equal(
  new URL(url).searchParams.get("redirect_uri"),
  "https://example.com/api/auth/callback/google",
);
assert.ok(state.some((c) => c.startsWith("__Secure-lunethorn.")));
const original = globalThis.fetch;
let message;
headers.set("cookie", cookie);
try {
  globalThis.fetch = async (url, init) => {
    message = JSON.parse(init.body);
    return Response.json({ id: "sent" });
  };
  await configured.handle("forgot", input);
} finally {
  globalThis.fetch = original;
}
assert.deepEqual(message.to, [input.email]);
const token = message.text.split("#reset=")[1].split("\n")[0];
const change = { token, newPassword: randomBytes(30).toString("hex") };
await configured.handle("reset", change);
assert.equal(await configured.identify(headers), null);
await assert.rejects(configured.handle("reset", change), /invalid or expired/);
await configured.handle(
  "login",
  { ...input, password: change.newPassword },
  new Headers(),
  response,
);
db.close();
console.log(
  "Hosted auth passed for new listener, session, logout and configured owner.",
);
