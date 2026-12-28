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
db.close();
console.log(
  "Hosted auth passed for new listener, session, logout and configured owner.",
);
