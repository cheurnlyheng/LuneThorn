import { api, ApiError, supabase, hosted } from "../lib/client";
import {
  empty,
  importGuest,
  merge,
  librarySchema,
  type Library,
} from "../lib/library";
import { drop, lib, loadLibrary, patch, read, write } from "./library";
import { notify, player, set } from "./studio";
import { starter, type Mix } from "../lib/mix";
type User = { email: string; id: string; admin: boolean };
type Revision = { rev: number; data: Library };
const blank: Revision = { rev: 0, data: empty() };
let pending = Promise.resolve();
export function sync() {
  pending = pending.then(push).catch(() => {
    if (lib().owner !== "guest") patch({ status: "Retry" });
  });
  return pending;
}
async function push() {
  const { owner } = lib();
  if (owner === "guest") return;
  patch({ status: "Syncing" });
  const base = (await read<Revision>("base:" + owner)) || blank;
  for (let i = 0; i < 4; i++) {
    const remote = await api<Revision>("library", { owner });
    remote.data = librarySchema.parse(remote.data);
    if (lib().owner !== owner) return;
    const local = lib().data;
    let data = merge(base.data, local, remote.data);
    const guest = await read<Library>("lib:guest");
    const claim = await read<{ owner: string; id: string }>("claim");
    const importing = guest && claim?.owner === owner;
    if (importing) data = importGuest(data, guest, claim.id);
    let rev = remote.rev;
    if (JSON.stringify(remote.data) !== JSON.stringify(data)) {
      try {
        rev = (await api<{ rev: number }>("save", { data, rev, owner })).rev;
      } catch (e) {
        if (e instanceof ApiError && e.status === 409) continue;
        throw e;
      }
    }
    if (lib().owner !== owner) return;
    await write("base:" + owner, { data, rev });
    if (importing) {
      await drop("lib:guest");
      await drop("claim");
      await drop("recent:guest");
    }
    const merged = lib().data === local ? data : merge(local, lib().data, data);
    patch({ data: merged, status: merged === data ? "Saved" : "Syncing" });
    await write("lib:" + owner, merged);
    return;
  }
  throw Error("Sync conflict");
}
async function enter(user: User) {
  const owner = user.id;
  const guest = await read<Library>("lib:guest");
  if (
    guest &&
    (guest.items.length || guest.favorites.length || guest.reduced) &&
    !(await read("claim"))
  )
    await write("claim", { owner, id: crypto.randomUUID() });
  const data = (await read<Library>("lib:" + owner)) || empty();
  const recent = (await read<Mix[]>("recent:" + owner)) || [];
  patch({
    owner,
    email: user.email,
    admin: user.admin,
    data,
    recent,
    loaded: true,
    status: "Syncing",
  });
  if (localStorage.getItem("lt:owner") !== owner)
    localStorage.setItem("lt:owner", owner);
  await sync();
}
export async function boot() {
  // A local guest has no remote session to restore. Read IndexedDB first.
  if (
    !supabase &&
    !hosted &&
    !localStorage.getItem("lt:session") &&
    !localStorage.getItem("lt:owner")
  ) {
    await loadLibrary();
    return;
  }
  try {
    const { user } = await api<{ user: User | null }>("session");
    if (user) {
      await enter(user);
      return;
    }
    if (localStorage.getItem("lt:owner")) await clearAccount();
  } catch {
    const owner = localStorage.getItem("lt:owner");
    if (owner) {
      const data = (await read<Library>("lib:" + owner)) || empty();
      patch({
        owner,
        data,
        loaded: true,
        status: "Retry",
        email: "Offline account",
        admin: false,
      });
      return;
    }
  }
  await loadLibrary();
}
export async function authenticate(
  email: string,
  password: string,
  signup: boolean,
) {
  if (supabase) {
    const { data, error } = signup
      ? await supabase.auth.signUp({ email, password })
      : await supabase.auth.signInWithPassword({ email, password });
    if (error) throw error;
    if (!data.session) {
      notify("Check your email to confirm your account.");
      return;
    }
    await boot();
  } else {
    const result = await api<{
      session?: string;
      user: User;
      verification?: boolean;
    }>(signup ? "signup" : "login", { email, password });
    if (result.verification) return "verify";
    if (!hosted && result.session)
      localStorage.setItem("lt:session", result.session);
    await enter(result.user);
  }
}
export async function verifyAccount(email: string, otp: string) {
  const result = await api<{ user: User }>("verify", { email, otp });
  await enter(result.user);
}
async function clearAccount() {
  const owner = localStorage.getItem("lt:owner");
  localStorage.removeItem("lt:owner");
  localStorage.removeItem("lt:session");
  localStorage.removeItem("lt:draft");
  player.reset();
  set({
    mix: starter,
    stopped: [],
    addedId: undefined,
    previewError: undefined,
    savedId: undefined,
    previous: undefined,
    errors: {},
    immersive: false,
  });
  patch({
    owner: "guest",
    email: "",
    admin: false,
    data: empty(),
    recent: [],
    status: "On this device",
  });
  if (owner)
    await Promise.all(["base:", "lib:", "recent:"].map((k) => drop(k + owner)));
}
export async function signOut() {
  await sync();
  if (lib().status !== "Saved")
    throw Error(
      "Reconnect and sync before signing out to preserve offline changes.",
    );
  if (supabase) {
    const { error } = await supabase.auth.signOut();
    if (error) throw error;
  } else await api("logout");
  await clearAccount();
  await loadLibrary();
}
