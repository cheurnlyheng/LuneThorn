import { betterAuth } from "better-auth";
import { getMigrations } from "better-auth/db/migration";
import { z } from "zod";
import { Problem } from "../src/backend/api.ts";

export async function accounts(database, env) {
  const auth = betterAuth({
    database,
    secret: env.BETTER_AUTH_SECRET,
    baseURL: "https://" + env.RAILWAY_PUBLIC_DOMAIN,
    advanced: {
      cookiePrefix: "lunethorn",
      useSecureCookies: true,
      database: { generateId: "uuid" },
    },
    emailAndPassword: {
      enabled: true,
      minPasswordLength: 10,
      maxPasswordLength: 128,
    },
    session: { disableSessionRefresh: true, expiresIn: 7 * 86400 },
  });
  const { runMigrations } = await getMigrations(auth.options);
  await runMigrations();
  function identity(user) {
    return user
      ? {
          id: user.id,
          email: user.email,
          admin: Boolean(env.OWNER_ID) && env.OWNER_ID === user.id,
        }
      : null;
  }
  return {
    async identify(headers) {
      if (!headers.get("cookie")) return null;
      return identity((await auth.api.getSession({ headers }))?.user);
    },
    async handle(path, input, headers, res) {
      let response;
      if (path === "logout") {
        response = await auth.api.signOut({ headers, asResponse: true });
      } else {
        const { email, password } = z
          .object({
            email: z.email().max(200).toLowerCase(),
            password: z.string().min(10).max(128),
          })
          .parse(input);
        response =
          path === "signup"
            ? await auth.api.signUpEmail({
                body: { name: "Listener", email, password },
                asResponse: true,
              })
            : await auth.api.signInEmail({
                body: { email, password },
                asResponse: true,
              });
      }
      if (!response.ok)
        throw new Problem(
          response.status,
          path === "signup"
            ? "Could not create this account. Try signing in."
            : "Check your email and password.",
        );
      const cookies = response.headers.getSetCookie();
      if (cookies.length) res.setHeader("Set-Cookie", cookies);
      if (path === "logout") return {};
      const { user } = await response.json();
      if (!user || !cookies.length)
        throw new Problem(401, "Sign in to continue.");
      return { user: identity(user) };
    },
  };
}
