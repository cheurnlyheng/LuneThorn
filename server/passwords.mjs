import { emailOTP } from "better-auth/plugins/email-otp";
import { z } from "zod";
import { Problem } from "../src/backend/api.ts";

const address = z.email().max(200).toLowerCase();
const password = z.string().min(10).max(128);
const otp = z.string().regex(/^\d{6}$/);
export function codes(env) {
  return emailOTP({
    overrideDefaultEmailVerification: true,
    storeOTP: "hashed",
    otpLength: 6,
    expiresIn: 600,
    allowedAttempts: 5,
    async sendVerificationOTP({ email, otp, type }) {
      const verify = type === "email-verification";
      const response = await fetch("https://api.resend.com/emails", {
        method: "POST",
        signal: AbortSignal.timeout(8000),
        headers: {
          Authorization: "Bearer " + env.RESEND_API_KEY,
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          from: env.EMAIL_FROM,
          to: [email],
          subject: verify
            ? "Verify your Lunethorn email"
            : "Your Lunethorn password code",
          text:
            "Use this code to " +
            (verify
              ? "verify your Lunethorn account"
              : "set a new Lunethorn password") +
            ".\n\n" +
            otp +
            "\n\nIt expires in 10 minutes. Never share this code. If you didn’t request it, ignore this email.",
        }),
      });
      if (!response.ok)
        throw new Problem(503, "Email delivery failed. Try again later.");
    },
  });
}

export const passwordPaths = [
  "verify",
  "resend",
  "request-code",
  "reset-code",
  "password-status",
  "change-password",
];
export async function passwordAction(
  auth,
  path,
  input,
  headers,
  res,
  identity,
  enabled,
) {
  if (path === "password-status") {
    const result = await auth.api.listUserAccounts({
      headers,
      asResponse: true,
    });
    if (!result.ok) throw new Problem(401, "Sign in again.");
    return {
      hasPassword: (await result.json()).some(
        (a) => a.providerId === "credential",
      ),
    };
  }
  if (path === "change-password") {
    const body = z
      .object({ currentPassword: password, newPassword: password })
      .parse(input);
    if (body.newPassword === body.currentPassword)
      throw new Problem(400, "Choose a different password.");
    const result = await auth.api.changePassword({
      headers,
      body: { ...body, revokeOtherSessions: true },
      asResponse: true,
    });
    if (!result.ok)
      throw new Problem(400, "Check your current password or sign in again.");
    const cookies = result.headers.getSetCookie();
    if (cookies.length) res.setHeader("Set-Cookie", cookies);
    return {};
  }
  if (!enabled) throw new Problem(503, "Email verification is unavailable.");
  const email = address.parse(input.email);
  if (path === "request-code" || path === "resend") {
    const result =
      path === "request-code"
        ? await auth.api.requestPasswordResetEmailOTP({
            body: { email },
            asResponse: true,
          })
        : await auth.api.sendVerificationOTP({
            body: { email, type: "email-verification" },
            asResponse: true,
          });
    if (!result.ok)
      throw new Problem(400, "Could not request a code. Try again later.");
    return {};
  }
  const body = { email, otp: otp.parse(input.otp) };
  const result =
    path === "verify"
      ? await auth.api.verifyEmailOTP({ body, asResponse: true })
      : await auth.api.resetPasswordEmailOTP({
          body: { ...body, password: password.parse(input.newPassword) },
          asResponse: true,
        });
  if (!result.ok)
    throw new Problem(
      400,
      "Invalid or expired code. Try again or request a new one.",
    );
  if (path === "reset-code") return {};
  const cookies = result.headers.getSetCookie();
  const { user } = await result.json();
  if (!user || !cookies.length)
    throw new Problem(400, "Email already verified. Sign in to continue.");
  res.setHeader("Set-Cookie", cookies);
  return { user: identity(user) };
}
