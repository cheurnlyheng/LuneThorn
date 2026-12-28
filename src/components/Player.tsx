import { Play, Pause, Maximize2, Volume2, X } from "lucide-react";
import { useStudio, clearMix, toggle, volume, set } from "../stores/studio";
import { go } from "./navigation";
import { Scene } from "./Scene";
import { Slider } from "./Slider";
export function Player({ studio }: { studio: boolean }) {
  const s = useStudio();
  const title = (
    <>
      <strong className="block truncate">{s.mix.name}</strong>
      <small className="block truncate">
        {s.playing ? "Playing" : "Paused"}
        <span>
          {" "}
          ·{" "}
          {s.stopped.length
            ? s.mix.layers.length - s.stopped.length + "/" + s.mix.layers.length
            : s.mix.layers.length}{" "}
          {s.mix.layers.length === 1 ? "layer" : "layers"}
        </span>
      </small>
    </>
  );
  return (
    <div className="player">
      <div className="wrap row">
        <div className="player-art">
          <Scene art={s.mix.art} photo={s.mix.photo} />
        </div>
        <button
          aria-label={s.playing ? "Pause" : "Play"}
          disabled={!s.mix.layers.length}
          className="round"
          onClick={toggle}
        >
          {s.playing ? <Pause /> : <Play />}
        </button>
        {studio ? (
          <div className="grow truncate">{title}</div>
        ) : (
          <button
            className="grow truncate customize"
            title="Customize in Studio"
            aria-label={"Customize " + s.mix.name}
            onClick={() => go("/studio")}
          >
            {title}
          </button>
        )}
        <label className="row master-level">
          <Volume2 size={19} />
          <Slider
            aria-label="Master volume"
            aria-valuetext={s.volume + "%"}
            title={"Master volume · " + s.volume + "%"}
            value={s.volume}
            onChange={(e) => volume(+e.target.value)}
          />
          <span>{s.volume}%</span>
        </label>
        <button
          aria-label="Relaxation view"
          title="Relaxation view"
          onClick={() => set({ immersive: true })}
        >
          <Maximize2 size={19} />
        </button>
        <button
          aria-label="Clear mix"
          title="Clear mix"
          onClick={clearMix}
          disabled={!s.mix.layers.length}
        >
          <X size={20} />
        </button>
      </div>
    </div>
  );
}
