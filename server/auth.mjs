import { codes, passwordAction, passwordPaths } from "./passwords.mjs";
import { betterAuth } from "better-auth";
import { getMigrations } from "better-auth/db/migration";
import { z } from "zod";
import { Problem } from "../src/backend/api.ts";

export async function accounts(database, env) {
  const origin = env.APP_ORIGIN;
  const google = Boolean(
    origin && env.GOOGLE_CLIENT_ID && env.GOOGLE_CLIENT_SECRET,
  );
  const recovery = Boolean(origin && env.RESEND_API_KEY && env.EMAIL_FROM);
  async function sendResetPassword({ user, token }) {
    const link = origin + "/profile#reset=" + encodeURIComponent(token);
    try {
      const result = await fetch("https://api.resend.com/emails", {
        method: "POST",
        signal: AbortSignal.timeout(8000),
        headers: {
          Authorization: "Bearer " + env.RESEND_API_KEY,
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          from: env.EMAIL_FROM,
          to: [user.email],
          subject: "Reset your Lunethorn password",
          text:
            "Choose a new password within 30 minutes.\n\n" +
            link +
            "\n\nIf you did not request this, ignore this email.",
        }),
      });
      if (!result.ok) console.error("Recovery delivery failed", result.status);
    } catch {
      console.error("Recovery delivery unavailable");
    }
  }
  const auth = betterAuth({
    database,
    plugins: recovery ? [codes(env)] : [],
    emailVerification: {
      sendOnSignUp: recovery,
      sendOnSignIn: recovery,
      autoSignInAfterVerification: true,
    },
    secret: env.BETTER_AUTH_SECRET,
    account: { accountLinking: { enabled: false } },
    socialProviders: google
      ? {
          google: {
            clientId: env.GOOGLE_CLIENT_ID,
            clientSecret: env.GOOGLE_CLIENT_SECRET,
          },
        }
      : {},
    baseURL: origin || "https://" + env.RAILWAY_PUBLIC_DOMAIN,
    advanced: {
      cookiePrefix: "lunethorn",
      useSecureCookies: true,
      database: { generateId: "uuid" },
    },
    emailAndPassword: {
      enabled: true,
      ...(recovery
        ? {
            requireEmailVerification: true,
            sendResetPassword,
            resetPasswordTokenExpiresIn: 1800,
            revokeSessionsOnPasswordReset: true,
          }
        : {}),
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
    async callback(url, headers, res) {
      if (!google) throw new Problem(404, "Google sign-in unavailable.");
      const result = await auth.handler(new Request(origin + url, { headers }));
      const cookies = result.headers.getSetCookie();
      if (cookies.length) res.setHeader("Set-Cookie", cookies);
      const success =
        result.headers.get("location") === origin + "/profile" &&
        cookies.some((c) => c.startsWith("__Secure-lunethorn.session_token="));
      res.writeHead(302, {
        Location: success ? "/profile" : "/profile?google=failed",
      });
      res.end();
    },
    async identify(headers) {
      if (!headers.get("cookie")) return null;
      return identity((await auth.api.getSession({ headers }))?.user);
    },
    async handle(path, input, headers, res) {
      if (path === "options") return { google, recovery };
      if (passwordPaths.includes(path))
        return passwordAction(
          auth,
          path,
          input,
          headers,
          res,
          identity,
          recovery,
        );
      if (path === "google") {
        if (!google) throw new Problem(404, "Google sign-in unavailable.");
        const result = await auth.api.signInSocial({
          body: {
            provider: "google",
            callbackURL: origin + "/profile",
            errorCallbackURL: origin + "/profile?google=failed",
            disableRedirect: true,
          },
          headers,
          asResponse: true,
        });
        if (!result.ok)
          throw new Problem(400, "Could not start Google sign-in.");
        res.setHeader("Set-Cookie", result.headers.getSetCookie());
        return { url: (await result.json()).url };
      }
      if (path === "forgot" || path === "reset") {
        if (!recovery) throw new Problem(404, "Recovery unavailable.");
        if (path === "forgot") {
          const email = z.email().max(200).toLowerCase().parse(input.email);
          await auth.api.requestPasswordReset({
            body: { email },
            asResponse: true,
          });
        } else {
          const body = z
            .object({
              token: z.string().min(1).max(512),
              newPassword: z.string().min(10).max(128),
            })
            .parse(input);
          const result = await auth.api.resetPassword({
            body,
            asResponse: true,
          });
          if (!result.ok)
            throw new Problem(
              400,
              "This link is invalid or expired. Request a new one.",
            );
        }
        return {};
      }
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
      if (
        recovery &&
        path === "login" &&
        response.status === 403 &&
        (await response.clone().json()).code === "EMAIL_NOT_VERIFIED"
      )
        return { verification: true };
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
      if (path === "signup" && recovery && !cookies.length)
        return { verification: true };
      const { user } = await response.json();
      if (!user || !cookies.length)
        throw new Problem(401, "Sign in to continue.");
      return { user: identity(user) };
    },
  };
}
