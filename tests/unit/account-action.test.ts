import { afterEach, beforeEach, expect, test, vi } from "vitest";
import { empty } from "../../src/lib/library";
import { starter } from "../../src/lib/mix";
import { favorite, lib, patch, saveMix } from "../../src/stores/library";
import {
  beforeGoogle,
  requireAccount,
  resumeAction,
  takeAccountAction,
  takeResume,
  toggleFavorite,
} from "../../src/features/accountAction";
import { go } from "../../src/components/navigation";
import { dispatch, type Repository } from "../../src/backend/api";

vi.mock("../../src/components/navigation", () => ({ go: vi.fn() }));
vi.mock("../../src/stores/sync", () => ({ sync: vi.fn() }));
vi.mock("../../src/stores/studio", () => ({ notify: vi.fn() }));

beforeEach(() => {
  patch({ owner: "guest", loaded: true, data: empty() });
  vi.stubGlobal("location", { pathname: "/studio", hash: "" });
  const tab = new Map<string, string>();
  vi.stubGlobal("sessionStorage", {
    setItem: tab.set.bind(tab),
    getItem: tab.get.bind(tab),
    removeItem: tab.delete.bind(tab),
  });
});

afterEach(() => {
  vi.clearAllMocks();
  vi.unstubAllGlobals();
});

test("guest saves and hearts cannot write through the store or API", async () => {
  await saveMix(starter);
  favorite("rain");
  expect(lib().data).toEqual(empty());
  for (const route of ["save", "library"])
    await expect(
      dispatch({} as Repository, null, route, {}, "local"),
    ).rejects.toMatchObject({ status: 401 });
});

test("Studio returns to the save dialog once after authentication", () => {
  expect(requireAccount({ kind: "save" })).toBe(false);
  expect(go).toHaveBeenCalledWith("/profile");
  const action = takeAccountAction()!;
  expect(takeAccountAction()).toBeUndefined();
  resumeAction(action);
  expect(go).toHaveBeenCalledTimes(1);
  patch({ owner: "listener" });
  resumeAction(action);
  expect(go).toHaveBeenLastCalledWith("/studio", true);
  expect(takeResume("save")).toEqual({ kind: "save" });
  expect(takeResume("save")).toBeUndefined();
  expect(requireAccount({ kind: "save" })).toBe(true);
});

test.each([
  ["/", "scene-dragon"],
  ["/studio", "rain"],
])("a favorite from %s survives the Google round trip", (from, id) => {
  location.pathname = from;
  toggleFavorite(id, "Rain");
  expect(go).toHaveBeenCalledWith("/profile");
  expect(lib().data.favorites).toEqual([]);
  beforeGoogle(takeAccountAction());
  const action = takeAccountAction()!;
  expect(action).toEqual({ kind: "favorite", id, name: "Rain", from });
  expect(takeAccountAction()).toBeUndefined();
  patch({ owner: "listener" });
  resumeAction(action);
  expect(go).toHaveBeenLastCalledWith(from, true);
  expect(takeResume("favorite")).toEqual(action);
});

test("cancelled sign-in does not replay the choice on a later profile visit", () => {
  toggleFavorite("rain", "Rain");
  expect(takeAccountAction()?.kind).toBe("favorite");
  patch({ owner: "listener" });
  expect(takeAccountAction()).toBeUndefined();
  expect(takeResume("favorite")).toBeUndefined();
  expect(lib().data.favorites).toEqual([]);
});
