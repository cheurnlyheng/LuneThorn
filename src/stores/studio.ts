import { remember } from "./library";
import { create } from "zustand";
import { layer, migrate, starter, type Mix, type Layer } from "../lib/mix";
import { sound } from "../lib/catalog";
import { StudioPlayer } from "../audio/studio/player";
type State = {
  mix: Mix;
  savedId?: string;
  previous?: { mix: Mix; savedId?: string };
  playing: boolean;
  volume: number;
  remaining: Record<string, number>;
  errors: Record<string, string>;
  immersive: boolean;
  notice: string;
  undoClear?: boolean;
  ready: boolean;
  stopped: string[];
  addedId?: string;
  previewId?: string;
  previewLoading?: boolean;
  previewError?: string;
};
export const useStudio = create<State>(() => ({
  mix: starter,
  playing: false,
  volume: 62,
  remaining: {},
  errors: {},
  immersive: false,
  notice: "",
  ready: false,
  stopped: [],
}));
export const set = useStudio.setState,
  get = useStudio.getState;
let noticeTimer: number;
export function notify(notice: string, undoClear = false) {
  set({ notice, undoClear });
  window.clearTimeout(noticeTimer);
  noticeTimer = window.setTimeout(
    () => set({ notice: "", undoClear: false }),
    undoClear ? 2500 : 5500,
  );
}
export const player = new StudioPlayer({
  preview: (previewId, previewLoading, previewError) =>
    set({ previewId, previewLoading, previewError }),
  status: (playing) => {
    set({ playing });
    if (playing) remember(get().mix);
  },
  clock: (remaining) => {
    if (JSON.stringify(remaining) !== JSON.stringify(get().remaining))
      set({ remaining });
  },
  error: (id, err) => {
    const errors = { ...get().errors };
    if (err) errors[id] = err;
    else delete errors[id];
    set({ errors });
  },
});
export function restore() {
  if (get().ready) return;
  try {
    const data = localStorage.getItem("lt:draft");
    if (data) {
      const value = JSON.parse(data);
      // Older drafts stored the mix directly, without its library reference.
      if (typeof value?.savedId === "string" && value.mix)
        set({ mix: migrate(value.mix), savedId: value.savedId });
      else set({ mix: migrate(value) });
    }
  } catch {
    notify("Could not restore your draft.");
  }
  set({ ready: true });
}
function persist(mix: Mix) {
  try {
    const { savedId } = get();
    localStorage.setItem(
      "lt:draft",
      JSON.stringify(savedId ? { mix, savedId } : mix),
    );
  } catch {
    notify("Draft storage is full.");
  }
}
function audibleMix() {
  const { mix, stopped } = get();
  return stopped.length
    ? { ...mix, layers: mix.layers.filter((l) => !stopped.includes(l.id)) }
    : mix;
}
export function edit(mix: Mix, savedId = get().savedId) {
  set({
    mix,
    savedId,
    ...(get().undoClear ? { notice: "", undoClear: false } : {}),
  });
  persist(mix);
  player.sync(audibleMix());
}
export function change(id: string, patch: Partial<Layer>) {
  const m = get().mix;
  edit({
    ...m,
    layers: m.layers.map((l) => (l.id === id ? { ...l, ...patch } : l)),
  });
}
export function add(id: string) {
  const m = get().mix;
  player.stopPreview();
  if (m.layers.length >= 10) {
    notify("This test build supports up to 10 layers.");
    return false;
  }
  const item = sound(id);
  const added = { ...layer(id, item.level), ...item.defaults };
  edit({ ...m, layers: [...m.layers, added] });
  set({ addedId: added.id });
  return true;
}
export function clearMix() {
  selectMix({ name: "New mix", version: 1, art: "home", layers: [] }, false);
  set({ immersive: false });
  notify("Mix cleared.", true);
}
export function remove(id: string) {
  if (get().previewId === id) player.stopPreview();
  const { mix, stopped } = get();
  if (mix.layers.length === 1) return clearMix();
  const errors = { ...get().errors };
  delete errors[id];
  set({ errors, stopped: stopped.filter((x) => x !== id) });
  edit({ ...mix, layers: mix.layers.filter((l) => l.id !== id) });
  if (!audibleMix().layers.length) {
    player.pause();
    set({ stopped: [] });
  }
}
export function retry(id: string) {
  player.retry(audibleMix(), id);
}
function play() {
  const mix = audibleMix();
  if (!mix.layers.length) return;
  const errors = { ...get().errors };
  delete errors.player;
  set({ errors });
  void player.play(mix, play);
}
export function toggle() {
  if (get().playing) player.pause();
  else play();
}
export function playAll() {
  set({ stopped: [] });
  player.stopPreview();
  if (get().playing) player.sync(get().mix);
  else play();
}
// Stopping a layer doesn't change its saved mute, level or effects.
export function toggleLayer(l: Layer) {
  const { playing, mix, stopped, remaining } = get();
  player.stopPreview();
  const expired = remaining[l.id] === 0;
  if (playing && !stopped.includes(l.id) && !expired) {
    set({ stopped: [...stopped, l.id] });
    player.sync(audibleMix());
    if (!audibleMix().layers.length) {
      player.pause();
      set({ stopped: [] });
    }
    return;
  }
  set({
    stopped: playing
      ? stopped.filter((x) => x !== l.id)
      : mix.layers.filter((x) => x.id !== l.id).map((x) => x.id),
  });
  if (l.mute || !l.level)
    change(l.id, { mute: false, level: l.level || sound(l.soundId).level });
  if (expired) retry(l.id);
  if (playing) player.sync(audibleMix());
  else play();
  if (sound(l.soundId).event) player.preview(l.id);
}
export function selectMix(mix: Mix, start = true, savedId?: string) {
  const previous = { mix: get().mix, savedId: get().savedId };
  set({
    mix,
    savedId,
    previous,
    addedId: undefined,
    remaining: {},
    errors: {},
    stopped: [],
    notice: "",
    undoClear: false,
    previewError: undefined,
  });
  persist(mix);
  if (start && mix.layers.length) void player.play(mix, play, true);
  else player.reset();
}
export function undo() {
  const old = get().previous;
  if (old) {
    selectMix(old.mix, get().playing, old.savedId);
    set({ previous: undefined });
  }
}
export function volume(n: number) {
  set({ volume: n });
  player.volume(n);
}
