import { Play, Square } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { header } from "../audio/wav";
import { supabase, hosted } from "../lib/client";
import type { Sound } from "../lib/catalog";

// Only the most recently tapped row owns playback, including during loading.
let active: AbortController | undefined;
export function Audition({ item }: { item: Sound }) {
  const [status, update] = useState<"idle" | "loading" | "playing" | "error">(
    "idle",
  );
  const pending = useRef<AbortController | undefined>(undefined);
  useEffect(() => () => pending.current?.abort(), []);
  async function listen() {
    if (pending.current) {
      pending.current.abort();
      return;
    }
    active?.abort();
    const controller = new AbortController();
    active = pending.current = controller;
    const el = new Audio();
    const stop = () => controller.abort();
    controller.signal.addEventListener(
      "abort",
      () => {
        el.pause();
        if (el.src) URL.revokeObjectURL(el.src);
        active = pending.current = undefined;
        update("idle");
      },
      { once: true },
    );
    update("loading");
    try {
      const token = supabase
        ? (await supabase.auth.getSession()).data.session?.access_token
        : hosted
          ? null
          : localStorage.getItem("lt:session");
      const result = await fetch(item.files[0], {
        signal: controller.signal,
        headers: token ? { Authorization: "Bearer " + token } : {},
      });
      if (!result.ok) throw Error();
      const pcm = await result.arrayBuffer();
      if (controller.signal.aborted) return;
      el.src = URL.createObjectURL(
        new Blob([header(pcm.byteLength / 2), pcm], { type: "audio/wav" }),
      );
      el.onended = stop;
      await el.play();
      if (!controller.signal.aborted) update("playing");
    } catch {
      if (controller.signal.aborted) return;
      stop();
      update("error");
    }
  }
  const running = status === "loading" || status === "playing";
  return (
    <button className="accent" onClick={() => void listen()}>
      {running ? <Square size={13} /> : <Play size={14} />}
      {status === "error"
        ? "Retry preview"
        : status === "loading"
          ? "Cancel"
          : running
            ? "Stop"
            : "Preview"}
    </button>
  );
}
