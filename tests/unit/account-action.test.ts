import { afterEach, beforeEach, expect, test, vi } from "vitest";
import { empty } from "../../src/lib/library";
import { starter } from "../../src/lib/mix";
import { favorite, lib, patch, saveMix } from "../../src/stores/library";
import {
  rememberForRedirect,
  completeLibraryAction,
  requireAccount,
  resumeAction,
  takeAccountAction,
  takeResume,
  toggleFavorite,
} from "../../src/features/accountAction";
import { go } from "../../src/components/navigation";
import { edit, get } from "../../src/stores/studio";
import { dispatch, type Repository } from "../../src/backend/api";

vi.mock("../../src/components/navigation", () => ({ go: vi.fn() }));
vi.mock("../../src/stores/sync", () => ({ sync: vi.fn() }));
vi.mock("../../src/stores/studio", () => ({
  notify: vi.fn(),
  edit: vi.fn(),
  get: vi.fn(),
}));
const put = vi.hoisted(() => vi.fn());
vi.mock("idb", () => ({ openDB: async () => ({ put }) }));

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

test.each([false, true])(
  "Studio auto-saves once after authentication (redirect=%s)",
  async (redirect) => {
    const mix = {
      ...starter,
      name: "Evening",
      photo: "data:image/jpeg;base64,/9j/AA==",
    };
    vi.mocked(get).mockReturnValue({ mix } as ReturnType<typeof get>);
    expect(requireAccount({ kind: "save", mix })).toBe(false);
    expect(go).toHaveBeenCalledWith("/profile");
    if (redirect) rememberForRedirect(takeAccountAction());
    const action = takeAccountAction()!;
    expect(takeAccountAction()).toBeUndefined();
    resumeAction(action);
    expect(go).toHaveBeenCalledTimes(1);
    patch({ owner: "listener" });
    resumeAction(action);
    expect(go).toHaveBeenLastCalledWith("/studio", true);
    await completeLibraryAction("/studio");
    await completeLibraryAction("/studio");
    expect(lib().data.items).toHaveLength(1);
    const item = lib().data.items[0];
    expect(item.mix).toEqual(mix);
    expect(put).toHaveBeenCalledExactlyOnceWith(
      "records",
      lib().data,
      "lib:listener",
    );
    expect(edit).toHaveBeenCalledWith(mix, item.id);
    expect(requireAccount({ kind: "save", mix })).toBe(true);
  },
);

test("a newer draft is not overwritten by the mix selected before signing in", async () => {
  const mix = structuredClone(starter);
  requireAccount({ kind: "save", mix });
  mix.name = "New draft";
  vi.mocked(get).mockReturnValue({ mix } as ReturnType<typeof get>);
  patch({ owner: "listener" });
  resumeAction(takeAccountAction()!);
  await completeLibraryAction("/studio");
  expect(lib().data.items[0].mix).toEqual(starter);
  expect(edit).not.toHaveBeenCalled();
});

test.each([
  ["/", "scene-dragon"],
  ["/studio", "rain"],
])("a favorite from %s survives the Google round trip", async (from, id) => {
  location.pathname = from;
  toggleFavorite(id, "Rain");
  expect(go).toHaveBeenCalledWith("/profile");
  expect(lib().data.favorites).toEqual([]);
  rememberForRedirect(takeAccountAction());
  const action = takeAccountAction()!;
  expect(action).toEqual({ kind: "favorite", id, name: "Rain", from });
  expect(takeAccountAction()).toBeUndefined();
  patch({ owner: "listener" });
  resumeAction(action);
  expect(go).toHaveBeenLastCalledWith(from, true);
  await completeLibraryAction(from);
  expect(lib().data.favorites).toEqual([id]);
  expect(put).toHaveBeenCalledExactlyOnceWith(
    "records",
    lib().data,
    "lib:listener",
  );
  resumeAction(action);
  await completeLibraryAction(from);
  expect(lib().data.favorites).toEqual([id]);
  expect(put).toHaveBeenCalledTimes(1);
});

test("an existing mix is reused and a failed write does not appear saved", async () => {
  vi.mocked(get).mockReturnValue({ mix: starter } as ReturnType<typeof get>);
  requireAccount({ kind: "save", mix: starter });
  const action = takeAccountAction()!;
  patch({ owner: "listener" });
  put.mockRejectedValueOnce(new Error("Storage full"));
  resumeAction(action);
  await completeLibraryAction("/studio");
  expect(lib().data.items).toHaveLength(0);
  expect(edit).not.toHaveBeenCalled();
  resumeAction(action);
  await completeLibraryAction("/studio");
  resumeAction(action);
  await completeLibraryAction("/studio");
  expect(put).toHaveBeenCalledTimes(2);
  expect(lib().data.items).toHaveLength(1);
  expect(edit).toHaveBeenLastCalledWith(starter, lib().data.items[0].id);
});

test("cancelled sign-in does not replay the choice on a later profile visit", () => {
  toggleFavorite("rain", "Rain");
  expect(takeAccountAction()?.kind).toBe("favorite");
  patch({ owner: "listener" });
  expect(takeAccountAction()).toBeUndefined();
  expect(takeResume("favorite")).toBeUndefined();
  expect(lib().data.favorites).toEqual([]);
});
