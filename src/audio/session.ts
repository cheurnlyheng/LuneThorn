import { icons } from "../lib/icons";

type Session = EventTarget & { type: string; state: string };
export function attachSession(
  play: () => void,
  pause: () => void,
  log: (s: string) => void,
  artist = "Lunethorn · Phase 0",
) {
  const audio = (navigator as Navigator & { audioSession?: Session })
    .audioSession;
  const changed = () => log("Audio Session " + audio?.state);
  if (audio) {
    try {
      audio.type = "playback";
      log("Audio Session type " + audio.type);
      audio.addEventListener("statechange", changed);
    } catch (error) {
      log("Playback hint rejected: " + error);
    }
  } else log("Audio Session unavailable");
  const media = navigator.mediaSession;
  if (media) {
    try {
      media.metadata = new MediaMetadata({
        title: "Rain, wind & thunder",
        artist,
        artwork: [{ src: icons[512], sizes: "512x512", type: "image/png" }],
      });
      for (const [key, action] of [
        ["play", play],
        ["pause", pause],
      ] as const) {
        try {
          media.setActionHandler(key, () => {
            log("Media Session " + key);
            action();
          });
          log("Registered " + key + " handler");
        } catch (error) {
          log(key + " handler unavailable: " + error);
        }
      }
    } catch (error) {
      log("Media Session error: " + error);
    }
  } else log("Media Session unavailable");
  return () => {
    audio?.removeEventListener("statechange", changed);
    if (media) {
      for (const action of ["play", "pause"] as const)
        try {
          media.setActionHandler(action, null);
        } catch {}
      media.metadata = null;
    }
  };
}
export function reportState(status: MediaSessionPlaybackState) {
  try {
    if (navigator.mediaSession) navigator.mediaSession.playbackState = status;
  } catch {}
}
