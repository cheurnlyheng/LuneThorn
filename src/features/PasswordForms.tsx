import { useEffect, useState } from "react";
import { api, hosted } from "../lib/client";
import { verifyAccount } from "../stores/sync";

export function PasswordField({
  label,
  name,
  current = false,
}: {
  label: string;
  name: string;
  current?: boolean;
}) {
  return (
    <label className="field">
      {label}
      <input
        type="password"
        name={name}
        aria-label={label}
        autoComplete={current ? "current-password" : "new-password"}
        required
        minLength={10}
        maxLength={128}
        placeholder={
          current ? "Your current password" : "At least 10 characters"
        }
      />
    </label>
  );
}
export function checkedPassword(data: FormData) {
  const password = String(data.get("password"));
  if (password !== data.get("confirm"))
    throw Error("Passwords don’t match. Please re-enter them.");
  return password;
}
export type Challenge = {
  kind: "verify" | "forgot" | "reset" | "set" | "change";
  email?: string;
  token?: string;
};
export function PasswordFlow({
  flow,
  close,
  beforeResetRedirect,
}: {
  flow: Challenge;
  close: (message?: string) => void;
  beforeResetRedirect: () => void;
}) {
  const [address, setAddress] = useState(flow.email ?? "");
  const [sent, setSent] = useState(flow.kind === "verify");
  const [busy, wait] = useState(false);
  const [error, fail] = useState("");
  const [seconds, count] = useState(sent ? 45 : 0);
  const [notice, tell] = useState("");
  useEffect(() => {
    if (seconds === 0) return;
    const id = window.setTimeout(() => count(seconds - 1), 1000);
    return () => clearTimeout(id);
  }, [seconds]);
  const verifying = flow.kind === "verify",
    changing = flow.kind === "change",
    setting = flow.kind === "set";
  const needCode = !changing && !flow.token;
  const request = needCode && !sent;
  const title = verifying
    ? "Verify your email"
    : changing
      ? "Change password"
      : setting
        ? "Set new password"
        : "Reset your password";
  async function run(action: () => Promise<void>) {
    if (busy) return;
    wait(true);
    fail("");
    tell("");
    try {
      await action();
    } catch (e) {
      fail(e instanceof Error ? e.message : "Please try again.");
    } finally {
      wait(false);
    }
  }
  async function send() {
    await api(verifying ? "resend" : "request-code", { email: address.trim() });
    setSent(true);
    count(45);
    tell("Check your inbox and spam folder for the latest code.");
  }
  return (
    <section className="box stack">
      <h2>{title}</h2>
      {request && (
        <p>
          {setting
            ? "Verify " +
              address +
              " to add a Lunethorn password. You can still sign in with Google."
            : flow.email
              ? "We’ll send a six-digit code to your account email so you can reset your password."
              : "Enter your account email. If it’s registered, we’ll send a six-digit code."}
        </p>
      )}
      {sent && (
        <p>
          Enter the six-digit code sent to {address}. It expires in 10 minutes.
        </p>
      )}
      <form
        key={String(sent)}
        className="stack"
        onSubmit={(e) => {
          e.preventDefault();
          const data = new FormData(e.currentTarget);
          void run(async () => {
            if (request) return send();
            const otp = String(data.get("otp") ?? "");
            if (verifying) {
              await verifyAccount(address, otp);
              close("Email verified. You’re signed in.");
              return;
            }
            const newPassword = checkedPassword(data);
            if (changing) {
              await api("change-password", {
                currentPassword: data.get("current"),
                newPassword,
              });
              close("Your password has been changed.");
              return;
            }
            if (flow.token)
              await api("reset", { token: flow.token, newPassword });
            else
              await api("reset-code", {
                email: address.trim(),
                otp,
                newPassword,
              });
            beforeResetRedirect();
            location.replace("/profile?changed=1");
          });
        }}
      >
        {request && !setting && (
          <label className="field">
            Email
            <input
              required
              type="email"
              maxLength={200}
              autoComplete="email"
              readOnly={!!flow.email}
              value={address}
              onChange={(e) => setAddress(e.target.value)}
            />
          </label>
        )}
        {sent && (
          <label className="field">
            Verification code
            <input
              autoFocus
              autoComplete="one-time-code"
              name="otp"
              inputMode="numeric"
              required
              maxLength={6}
              pattern="[0-9]{6}"
              placeholder="6 digits"
            />
          </label>
        )}
        {changing && (
          <PasswordField label="Current password" name="current" current />
        )}
        {!request && !verifying && (
          <>
            <PasswordField
              label={setting ? "Set new password" : "New password"}
              name="password"
            />
            <PasswordField label="Confirm new password" name="confirm" />
            {!changing && (
              <small>You’ll need to sign in again after saving.</small>
            )}
          </>
        )}
        {error && (
          <p className="danger" role="alert">
            {error}
          </p>
        )}
        {notice && <p role="status">{notice}</p>}
        <button className="solid" disabled={busy}>
          {busy
            ? "Please wait…"
            : request
              ? "Email me a code"
              : verifying
                ? "Verify and sign in"
                : changing
                  ? "Change password"
                  : "Save password"}
        </button>
      </form>
      {sent && (
        <button
          className="accent"
          disabled={busy || seconds > 0}
          onClick={() => void run(send)}
        >
          {seconds ? "Resend in " + seconds + "s" : "Resend code"}
        </button>
      )}
      <button disabled={busy} onClick={() => close()}>
        Cancel
      </button>
    </section>
  );
}
export function PasswordSettings({
  open,
  email,
  recovery,
}: {
  open: (flow: Challenge) => void;
  email: string;
  recovery: boolean;
}) {
  const [hasPassword, set] = useState<boolean | undefined>(
    hosted ? undefined : true,
  );
  const [failed, fail] = useState(false);
  useEffect(() => {
    if (!hosted) return;
    void api<{ hasPassword: boolean }>("password-status")
      .then((v) => set(v.hasPassword))
      .catch(() => fail(true));
  }, []);
  if (failed)
    return (
      <small>Unable to load password settings. Refresh to try again.</small>
    );
  if (hasPassword === undefined) return null;
  return (
    <>
      <button
        className="soft"
        onClick={() => open({ kind: hasPassword ? "change" : "set", email })}
      >
        {hasPassword ? "Change password" : "Set new password"}
      </button>
      {hasPassword && recovery && (
        <button
          className="accent"
          onClick={() => open({ kind: "forgot", email })}
        >
          Forgot password?
        </button>
      )}
    </>
  );
}
