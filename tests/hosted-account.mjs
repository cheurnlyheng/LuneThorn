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
  assert.deepEqual(message.to, [input.email]);
  const token = message.text.split("#reset=")[1].split("\n")[0];
  const change = { token, newPassword: randomBytes(30).toString("hex") };
  await configured.handle("reset", change);
  assert.equal(await configured.identify(headers), null);
  await assert.rejects(
    configured.handle("reset", change),
    /invalid or expired/,
  );
  const signin = await configured.handle(
    "login",
    { ...input, password: change.newPassword },
    new Headers(),
    response,
  );
  const currentCode = () => message.text.match(/\b\d{6}\b/)[0];
  if (signin.verification)
    await configured.handle(
      "verify",
      { email: input.email, otp: currentCode() },
      new Headers(),
      response,
    );
  const fresh = { ...input, email: "fresh@example.com" };
  const signup = await configured.handle(
    "signup",
    fresh,
    new Headers(),
    response,
  );
  assert.deepEqual(signup, { verification: true });
  assert.match(currentCode(), /^\d{6}$/);
  assert.ok(
    (await configured.handle("login", fresh, new Headers(), response))
      .verification,
  );
  await configured.handle("resend", fresh);
  const code = currentCode();
  const verify = (otp) =>
    configured.handle(
      "verify",
      { email: fresh.email, otp },
      new Headers(),
      response,
    );
  await assert.rejects(
    verify(code === "000000" ? "999999" : "000000"),
    /Invalid/,
  );
  const verified = await verify(code);
  assert.equal(verified.user.email, fresh.email);
  await assert.rejects(verify(code), /Invalid/);
  headers.set("cookie", cookie);
  assert.equal(
    (await configured.handle("password-status", {}, headers)).hasPassword,
    true,
  );
  const next = randomBytes(20).toString("hex");
  await assert.rejects(
    configured.handle(
      "change-password",
      { currentPassword: next, newPassword: fresh.password },
      headers,
      response,
    ),
    /current password/,
  );
  await configured.handle(
    "change-password",
    { currentPassword: fresh.password, newPassword: next },
    headers,
    response,
  );
  await assert.rejects(
    configured.handle("login", fresh, new Headers(), response),
    /Check your/,
  );
  await configured.handle(
    "login",
    { ...fresh, password: next },
    new Headers(),
    response,
  );
  headers.set("cookie", cookie);
  await configured.handle("request-code", fresh);
  const resetInput = {
    email: fresh.email,
    otp: currentCode(),
    newPassword: fresh.password,
  };
  await configured.handle("reset-code", resetInput);
  await assert.rejects(configured.handle("reset-code", resetInput), /Invalid/);
  assert.equal(await configured.identify(headers), null);
  await configured.handle("login", fresh, new Headers(), response);
  headers.set("cookie", cookie);
  // Simulate an account with only a Google identity, without contacting Google.
  db.prepare(
    'UPDATE account SET "providerId" = ?, password = NULL WHERE "userId" = ?',
  ).run("google", verified.user.id);
  assert.equal(
    (await configured.handle("password-status", {}, headers)).hasPassword,
    false,
  );
  await configured.handle("request-code", fresh);
  await configured.handle("reset-code", { ...resetInput, otp: currentCode() });
  await configured.handle("login", fresh, new Headers(), response);
  headers.set("cookie", cookie);
  assert.equal(
    (await configured.handle("password-status", {}, headers)).hasPassword,
    true,
  );
} finally {
  globalThis.fetch = original;
}
db.close();
console.log(
  "Hosted auth passed including OTP, recovery, session revocation, owner and Google-only password setup.",
);
