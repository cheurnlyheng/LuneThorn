import { useEffect, useState } from "react";
import { Dialog } from "../components/Dialog";
import { api, supabase, hosted } from "../lib/client";
import { authenticate, signOut, sync } from "../stores/sync";
import { read, write, lib, updateLibrary, useLibrary } from "../stores/library";
import { notify } from "../stores/studio";
type Link = { token: string; name: string; manage?: string };
export function url(token: string) {
  return location.origin + "/mix/#" + token;
}
export async function createLink(data: unknown) {
  const link = await api<Link>("share", data);
  if (link.manage)
    await write("guest-links", [
      link,
      ...((await read<Link[]>("guest-links")) || []),
    ]);
  return url(link.token);
}
export function Share({ link, close }: { link: string; close: () => void }) {
  const [tip, hint] = useState("");
  return (
    <Dialog title="Share a copy" close={close}>
      <p>
        Anyone with this link can listen to this snapshot. Revoke it in Profile.
        Guest controls are lost if you clear browser storage.
      </p>
      <input
        aria-label="Share link"
        readOnly
        value={link}
        onFocus={(e) => e.target.select()}
      />
      <button
        className="solid"
        onClick={() =>
          navigator.clipboard?.writeText(link).then(
            () => hint("Link copied."),
            () => hint("Select and copy the link above."),
          )
        }
      >
        Copy link
      </button>
      {tip && <p>{tip}</p>}
    </Dialog>
  );
}
export function Account({ cache }: { cache: string }) {
  const { owner, data, email, admin, status, loaded } = useLibrary(),
    guest = owner === "guest";
  const [options, configure] = useState({ google: false, recovery: false });
  const [reset, setReset] = useState(""),
    [forgot, request] = useState(false),
    [notice, tell] = useState("");
  useEffect(() => {
    if (!hosted) return;
    const token = new URLSearchParams(location.hash.slice(1)).get("reset");
    if (token) {
      setReset(token);
      history.replaceState(history.state, "", location.pathname);
    }
    if (location.search === "?changed=1") {
      tell("Password changed. Sign in with your new password.");
      history.replaceState(history.state, "", location.pathname);
    }
    if (location.search === "?google=failed") {
      fail(
        "Google sign-in failed. If you already have an account, use your original sign-in method.",
      );
      history.replaceState(history.state, "", location.pathname);
    }
    void api<typeof options>("options")
      .then(configure)
      .catch(() => {});
  }, []);
  const [links, show] = useState<Link[]>([]),
    [error, fail] = useState(""),
    [busy, wait] = useState(false),
    [join, toggle] = useState(false);
  useEffect(() => {
    let cancelled = false;
    show([]);
    (guest ? read<Link[]>("guest-links") : api<Link[]>("links"))
      .then((l) => {
        if (!cancelled) show(l || []);
      })
      .catch(() => fail("Links unavailable offline."));
    return () => {
      cancelled = true;
    };
  }, [owner, guest]);
  async function run(fn: () => Promise<void>) {
    wait(true);
    fail("");
    try {
      await fn();
    } catch (e) {
      fail(e instanceof Error ? e.message : "Try again.");
    } finally {
      wait(false);
    }
  }
  return (
    <div className="stack narrow profile">
      <h1>Profile</h1>
      {notice && <p role="status">{notice}</p>}
      {reset || forgot ? (
        <div className="box stack">
          <h2>{reset ? "Choose a new password" : "Reset your password"}</h2>
          <form
            className="stack"
            onSubmit={(e) => {
              e.preventDefault();
              const value = String(new FormData(e.currentTarget).get("value"));
              void run(async () => {
                if (reset) {
                  await api("reset", { token: reset, newPassword: value });
                  location.replace("/profile?changed=1");
                } else {
                  await api("forgot", { email: value });
                  tell(
                    "If the account exists, check your email for a link. It expires in 30 minutes.",
                  );
                  request(false);
                }
              });
            }}
          >
            <label className="field">
              {reset ? "New password" : "Email"}
              <input
                required
                type={reset ? "password" : "email"}
                name="value"
                minLength={reset ? 10 : undefined}
                maxLength={reset ? 128 : 200}
                autoComplete={reset ? "new-password" : "email"}
                placeholder={
                  reset ? "At least 10 characters" : "you@example.com"
                }
              />
            </label>
            <button className="solid" disabled={busy}>
              {reset ? "Save password" : "Email reset link"}
            </button>
          </form>
          <button
            disabled={busy}
            onClick={() => {
              setReset("");
              request(false);
              fail("");
            }}
          >
            Cancel
          </button>
          {error && <p role="alert">{error}</p>}
        </div>
      ) : (
        <div className="box stack">
          <h2>
            {guest ? (join ? "Create an account" : "Sync your library") : email}
          </h2>
          {guest ? (
            <>
              <p>
                {hosted
                  ? "Save your mixes and favorites across devices. You can also listen as a guest."
                  : supabase
                    ? "Sign in to sync your saved mixes and favorites."
                    : "Sync through this laptop with a test email and a unique password. You can also keep listening as a guest."}
              </p>
              <form
                className="stack"
                onSubmit={(e) => {
                  e.preventDefault();
                  const d = new FormData(e.currentTarget);
                  void run(() =>
                    authenticate(
                      String(d.get("email")),
                      String(d.get("password")),
                      join,
                    ),
                  );
                }}
              >
                <label className="field">
                  Email
                  <input
                    required
                    name="email"
                    aria-label="Email"
                    type="email"
                    placeholder="you@example.com"
                    autoComplete="email"
                  />
                </label>
                <label className="field">
                  Password
                  <input
                    required
                    name="password"
                    type="password"
                    minLength={10}
                    maxLength={128}
                    aria-label="Password"
                    placeholder="At least 10 characters"
                    autoComplete={join ? "new-password" : "current-password"}
                  />
                </label>
                <button className="solid" disabled={busy || !loaded}>
                  {join ? "Create account" : "Sign in"}
                </button>
              </form>
              <button onClick={() => toggle(!join)} className="accent">
                {join
                  ? "Already registered? Sign in"
                  : "New here? Create account"}
              </button>
              {!join && options.recovery && (
                <button
                  className="accent"
                  disabled={busy}
                  onClick={() => {
                    request(true);
                    tell("");
                    fail("");
                  }}
                >
                  Forgot password?
                </button>
              )}
              {options.google && (
                <button
                  className="soft"
                  disabled={busy}
                  onClick={() =>
                    void run(async () => {
                      const { url } = await api<{ url: string }>("google");
                      location.assign(url);
                    })
                  }
                >
                  Continue with Google
                </button>
              )}
              {supabase && (
                <button
                  className="soft"
                  onClick={() =>
                    void run(async () => {
                      const { error } = await supabase!.auth.signInWithOAuth({
                        provider: "google",
                        options: { redirectTo: location.origin + "/profile" },
                      });
                      if (error) throw error;
                    })
                  }
                >
                  Continue with Google
                </button>
              )}
            </>
          ) : (
            <>
              <small>Account ID · {owner}</small>
              {admin && (
                <a href="/admin" className="btn soft">
                  Manage catalog
                </a>
              )}
              <div className="row between">
                <button className="soft" onClick={() => void sync()}>
                  {status === "Retry" ? "Retry" : "Sync now"}
                </button>
                <span role="status">{status}</span>
                <button disabled={busy} onClick={() => void run(signOut)}>
                  Sign out
                </button>
              </div>
            </>
          )}
          {error && (
            <p role="alert" className="danger">
              {error}
            </p>
          )}
        </div>
      )}
      <div className="box stack">
        <h2>Preferences</h2>
        <label className="row min-h-11 cursor-pointer">
          <input
            type="checkbox"
            disabled={!loaded}
            checked={data.reduced}
            onChange={(e) =>
              void updateLibrary({ ...data, reduced: e.target.checked })
            }
          />
          Reduce motion
        </label>
        <small>App files · {cache}</small>
        <p>Background playback still needs phone testing.</p>
        {hosted && (
          <a href="/update" className="accent">
            Check for updates
          </a>
        )}
        <a href="/lab" className="accent">
          Open playback lab ↗
        </a>
      </div>
      <div className="box stack">
        <h2>Shared links</h2>
        {!links.length && <p>No active links on this profile.</p>}
        {links.map((l) => (
          <div className="row between" key={l.token}>
            <a className="accent" href={"/mix/#" + l.token}>
              {l.name}
            </a>
            <button
              className="danger"
              onClick={() =>
                void run(async () => {
                  await api("revoke", l);
                  const rest = links.filter((x) => x.token !== l.token);
                  show(rest);
                  if (guest) await write("guest-links", rest);
                  notify("Link revoked.");
                })
              }
            >
              Revoke
            </button>
          </div>
        ))}
      </div>
    </div>
  );
}
