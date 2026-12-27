import { create } from "zustand";
import { defaults, type Mix, type Mode } from "../audio/model";
type Status =
  "loading" | "ready" | "starting" | "playing" | "paused" | "failed";
type State = {
  mix: Mix;
  mode: Mode;
  status: Status;
  seconds: number;
  left: number | null;
  error: string;
  fixed: boolean;
  log: string[];
};
export const useTest = create<State>(() => ({
  mix: defaults,
  mode: "live",
  status: "loading",
  seconds: 0,
  left: null,
  error: "",
  fixed: false,
  log: [],
}));
export const update = useTest.setState;
export const state = useTest.getState;
export function log(message: string) {
  update((s) => ({
    log: [
      new Date().toISOString().slice(11, 23) + " UTC · " + message,
      ...s.log,
    ].slice(0, 350),
  }));
}
