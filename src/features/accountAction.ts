import { z } from "zod";
import { go } from "../components/navigation";
import { key, mixSchema } from "../lib/mix";
import { favorite, lib, saveMix } from "../stores/library";
import { edit, get, notify } from "../stores/studio";

const actionSchema = z.discriminatedUnion("kind", [
  z.object({ kind: z.literal("save"), mix: mixSchema }),
  z.object({ kind: z.literal("copy"), token: z.uuid() }),
  z.object({
    kind: z.literal("favorite"),
    id: key,
    name: z.string().max(120),
    from: z.enum(["/", "/studio", "/library"]),
  }),
]);
export type AccountAction = z.infer<typeof actionSchema>;
let pending: AccountAction | undefined;
let resuming: AccountAction | undefined;
const storageKey = "lt:account-action";

export function requireAccount(action: AccountAction) {
  if (!lib().loaded) return false;
  if (lib().owner !== "guest") return true;
  if (action.kind === "save") {
    const snapshot = mixSchema.safeParse(action.mix);
    if (!snapshot.success || !snapshot.data.layers.length) {
      notify("Check your mix before saving.");
      return false;
    }
    pending = { kind: "save", mix: snapshot.data };
  } else pending = action;
  go("/profile");
  return false;
}

export function toggleFavorite(id: string, name: string) {
  const path = location.pathname.replace(/\/$|\.html$/, "");
  const from = path === "/library" || path === "/studio" ? path : "/";
  if (requireAccount({ kind: "favorite", id, name, from })) favorite(id);
}

// Preserve the requested action across Google sign-in or a password reset.
export function rememberForRedirect(action?: AccountAction) {
  try {
    if (action)
      sessionStorage.setItem(
        storageKey,
        JSON.stringify({ action, time: Date.now() }),
      );
    else sessionStorage.removeItem(storageKey);
  } catch {
    // Sign-in can still proceed when storage is unavailable.
  }
}

export function takeAccountAction(): AccountAction | undefined {
  const action = pending;
  pending = undefined;
  try {
    const stored = sessionStorage.getItem(storageKey);
    sessionStorage.removeItem(storageKey);
    if (!action && stored && !location.hash.startsWith("#reset=")) {
      const value = JSON.parse(stored);
      if (Date.now() - value.time < 15 * 60_000)
        return actionSchema.safeParse(value.action).data;
    }
  } catch {
    // Ignore unavailable or invalid tab storage.
  }
  return action;
}

export function destination(action: AccountAction) {
  if (action.kind === "save") return "/studio";
  if (action.kind === "copy") return "/mix/#" + action.token;
  return action.from;
}

// Hand the action to its destination once, without putting it in the URL.
export function resumeAction(action: AccountAction) {
  if (!lib().loaded || lib().owner === "guest") return;
  resuming = action;
  go(destination(action), true);
}

export function takeResume(kind: AccountAction["kind"]) {
  if (resuming?.kind !== kind) return;
  const action = resuming;
  resuming = undefined;
  if (lib().owner === "guest") return;
  return action;
}

// Shared copies resolve their link in Shared. Other actions can complete immediately.
export async function completeLibraryAction(path: string) {
  if (!resuming || resuming.kind === "copy") return;
  const action = takeResume(resuming.kind);
  if (!action || destination(action) !== path) return;
  const { owner, data } = lib();
  if (action.kind === "favorite") {
    const added =
      data.favorites.includes(action.id) || (await favorite(action.id));
    if (lib().owner === owner)
      notify(
        added
          ? action.name + " is in your favorites."
          : "Couldn’t save this favorite. Please try again.",
      );
  } else if (action.kind === "save" && action.mix.layers.length) {
    const snapshot = JSON.stringify(action.mix);
    const matches = (mix: typeof action.mix) =>
      mix.name === action.mix.name &&
      JSON.stringify(mixSchema.safeParse(mix).data) === snapshot;
    const existing = data.items.find(
      (item) => !item.deleted && matches(item.mix),
    );
    const id = existing?.id ?? crypto.randomUUID();
    if (existing) notify("This mix is already in My Library.");
    else if (!(await saveMix(action.mix, id))) return;
    // Keep a newer draft intact if it changed during sign-in or the storage write.
    const { mix } = get();
    if (lib().owner === owner && matches(mix)) edit(mix, id);
  }
}
