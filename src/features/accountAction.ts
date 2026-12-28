import { z } from "zod";
import { go } from "../components/navigation";
import { key } from "../lib/mix";
import { favorite, lib } from "../stores/library";

const actionSchema = z.discriminatedUnion("kind", [
  z.object({ kind: z.literal("save") }),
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
const storageKey = "lt:google-action";

export function requireAccount(action: AccountAction) {
  if (!lib().loaded) return false;
  if (lib().owner !== "guest") return true;
  pending = action;
  go("/profile");
  return false;
}

export function toggleFavorite(id: string, name: string) {
  const path = location.pathname.replace(/\/$|\.html$/, "");
  const from = path === "/library" || path === "/studio" ? path : "/";
  if (requireAccount({ kind: "favorite", id, name, from })) favorite(id);
}

// Email and OTP stay on Profile. Only the external Google round trip needs storage.
export function beforeGoogle(action?: AccountAction) {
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
