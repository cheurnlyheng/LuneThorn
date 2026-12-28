import { useEffect, useState } from "react";
import {
  PasswordField,
  PasswordFlow,
  PasswordSettings,
  checkedPassword,
  type Challenge,
} from "./PasswordForms";
import { Dialog } from "../components/Dialog";
import { go } from "../components/navigation";
import {
  rememberForRedirect,
  destination,
  resumeAction,
  takeAccountAction,
  type AccountAction,
} from "./accountAction";
import { api, supabase, hosted } from "../lib/client";
import { authenticate, signOut, sync } from "../stores/sync";
import { read, write, lib, updateLibrary, useLibrary } from "../stores/library";
import { notify } from "../stores/studio";
type Link = { token: string; name: string; manage?: string };
export function url(token: string) {
  return location.origin + "/mix/#" + token;
}
export async function createLink(data: unknown) {
  const payload =
    data && typeof data === "object" ? { ...data, photo: undefined } : data;
  const link = await api<Link>("share", payload);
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
  const [action, setAction] = useState<AccountAction>();
  useEffect(() => {
    const request = takeAccountAction();
    if (request) setAction(request);
  }, []);
  useEffect(() => {
    if (action && !guest && (status === "Saved" || status === "Retry")) {
      setAction(undefined);
      resumeAction(action);
    }
  }, [action, guest, status]);
  const [flow, open] = useState<Challenge>(),
    [notice, tell] = useState("");
  useEffect(() => {
    if (!hosted) return;
    const token = new URLSearchParams(location.hash.slice(1)).get("reset");
    if (token) {
      open({ kind: "reset", token });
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
      <h1>
        {action
          ? action.kind === "favorite"
            ? "Add to favorites"
            : "Save to My Library"
          : "Profile"}
      </h1>
      {notice && <p role="status">{notice}</p>}
      {flow ? (
        <PasswordFlow
          flow={flow}
          beforeResetRedirect={() => rememberForRedirect(action)}
          close={(message) => {
            open(undefined);
            tell(message ?? "");
            fail("");
          }}
        />
      ) : (
        <div className="box stack">
          <h2>{guest ? (join ? "Create an account" : "Sign in") : email}</h2>
          {guest ? (
            <>
              <p>
                {action
                  ? action.kind === "favorite"
                    ? `Sign in or create an account to add “${action.name}” to your favorites.`
                    : action.kind === "copy"
                      ? "Sign in or create an account to save a copy of this shared mix."
                      : `Sign in or create an account and we’ll save “${action.mix.name}” to My Library automatically.`
                  : hosted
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
                  void run(async () => {
                    const email = String(d.get("email")).trim();
                    const result = await authenticate(
                      email,
                      join ? checkedPassword(d) : String(d.get("password")),
                      join,
                    );
                    if (result === "verify") {
                      tell("");
                      open({ kind: "verify", email });
                    }
                  });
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
                {join && (
                  <PasswordField label="Confirm password" name="confirm" />
                )}
                <button className="solid" disabled={busy || !loaded}>
                  {join ? "Create account" : "Sign in"}
                </button>
              </form>
              <button
                onClick={() => {
                  toggle(!join);
                  fail("");
                  tell("");
                }}
                className="accent"
              >
                {join
                  ? "Already registered? Sign in"
                  : "New here? Create account"}
              </button>
              {!join && options.recovery && (
                <button
                  className="accent"
                  disabled={busy}
                  onClick={() => {
                    open({ kind: "forgot" });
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
                      rememberForRedirect(action);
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
                      rememberForRedirect(action);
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
              {!supabase && (
                <PasswordSettings
                  key={owner}
                  email={email}
                  recovery={options.recovery}
                  open={(flow) => {
                    open(flow);
                    tell("");
                    fail("");
                  }}
                />
              )}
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
                <button
                  disabled={busy}
                  onClick={() =>
                    void run(async () => {
                      await signOut();
                      toggle(false);
                      tell("");
                    })
                  }
                >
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
      {action ? (
        <button
          className="accent"
          disabled={busy || !guest}
          onClick={() => {
            rememberForRedirect();
            go(destination(action), true);
          }}
        >
          Continue as guest
        </button>
      ) : (
        <>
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
        </>
      )}
    </div>
  );
}
