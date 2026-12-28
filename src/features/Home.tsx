import { useState, useEffect, useRef } from "react";
import {
  Shuffle,
  Play,
  Pause,
  SlidersHorizontal,
  ArrowUpRight,
  X,
  Volume2,
  Heart,
} from "lucide-react";
import { Scene } from "../components/Scene";
import { Slider } from "../components/Slider";
import { scenes, asMix } from "../lib/presets";
import { go } from "../components/navigation";
import {
  get,
  useStudio,
  selectMix,
  toggle,
  set,
  volume,
} from "../stores/studio";
import { useLibrary } from "../stores/library";
import { toggleFavorite } from "./accountAction";
import { type Mix } from "../lib/mix";
import { catalog } from "../lib/catalog";
export function Cards({ list }: { list: Mix[] }) {
  const favorites = useLibrary((s) => s.data.favorites);
  const loaded = useLibrary((s) => s.loaded);
  const { mix, playing } = useStudio();
  return (
    <div className="cards">
      {list.map((m, i) => {
        const selected = m.art === mix.art && m.name === mix.name;
        const active = playing && selected;
        return (
          <article className="card" data-playing={active} key={m.art + i}>
            <button
              className="cover"
              aria-label={(active ? "Pause " : "Play ") + m.name}
              onClick={() =>
                selected && mix.layers.length ? toggle() : selectMix(asMix(m))
              }
            >
              <Scene art={m.art} />
              <span className="card-play">{active ? <Pause /> : <Play />}</span>
            </button>
            <div className="card-info">
              <div className="card-title">
                <h3>{m.name}</h3>
                <button
                  aria-label={"Favorite scene " + m.name}
                  disabled={!loaded}
                  className="heart"
                  aria-pressed={favorites.includes("scene-" + m.art)}
                  onClick={() => toggleFavorite("scene-" + m.art, m.name)}
                >
                  <Heart
                    size={18}
                    fill={
                      favorites.includes("scene-" + m.art)
                        ? "currentColor"
                        : "none"
                    }
                  />
                </button>
              </div>
              <div className="row between">
                <small
                  className="ingredients"
                  title={m.layers
                    .map((l) => catalog.get(l.soundId)?.name)
                    .join(", ")}
                >
                  {m.layers
                    .slice(0, 2)
                    .map((l) => catalog.get(l.soundId)?.name || l.soundId)
                    .join(" · ")}
                </small>
                <button
                  className="accent"
                  onClick={() => {
                    if (get().mix.name !== m.name || get().mix.art !== m.art)
                      selectMix(asMix(m), false);
                    go("/studio");
                  }}
                >
                  Customize <ArrowUpRight size={14} />
                </button>
              </div>
            </div>
          </article>
        );
      })}
    </div>
  );
}
export function Home() {
  const [filter, choose] = useState("All");
  const recent = useLibrary((s) => s.recent);
  const { mix, playing } = useStudio();
  function startScene() {
    const choices = scenes.filter((scene) => scene.art !== mix.art);
    const pool = choices.length ? choices : scenes;
    if (pool.length)
      selectMix(asMix(pool[Math.floor(Math.random() * pool.length)]));
  }
  return (
    <div className="home">
      <section className="hero">
        <Scene art="home" />
        <div className="welcome">
          <h1>
            Come in from <br />
            the <em>rain.</em>
          </h1>
          <p>
            Let us pick a scene for you, <br />
            or build your own mix in Studio.
          </p>
          <div className="row welcome-tools">
            <button className="solid" onClick={startScene}>
              {playing ? (
                <Shuffle size={16} />
              ) : (
                <Play size={15} fill="currentColor" />
              )}
              {playing ? "Another scene" : "Start listening"}
            </button>
            <button className="studio-link" onClick={() => go("/studio")}>
              <SlidersHorizontal size={16} /> Open Studio
            </button>
          </div>
        </div>
      </section>
      {!!recent.length && (
        <section className="recent row">
          <strong>Continue listening</strong>
          {recent.map((m) => (
            <button key={m.name} className="pill" onClick={() => selectMix(m)}>
              <Play size={14} />
              {m.name}
            </button>
          ))}
        </section>
      )}
      <div className="scene-title row between flow">
        <h2>Explore scenes</h2>
        <div className="row scene-filters">
          {["All", "Focus", "Relax", "Sleep"].map((f) => (
            <button
              className="pill"
              key={f}
              aria-pressed={f === filter}
              onClick={() => choose(f)}
            >
              {f}
            </button>
          ))}
        </div>
      </div>
      <Cards
        list={scenes.filter((m) => filter === "All" || m.use === filter)}
      />
    </div>
  );
}
export function Relax() {
  const s = useStudio();
  const ref = useRef<HTMLDialogElement>(null),
    timer = useRef<number>(0);
  const [idle, hide] = useState(false);
  const wake = () => {
    hide(false);
    window.clearTimeout(timer.current);
    timer.current = window.setTimeout(() => hide(true), 4200);
  };
  const close = () => set({ immersive: false });
  useEffect(() => {
    const el = ref.current!;
    el.showModal();
    wake();
    return () => {
      window.clearTimeout(timer.current);
      el.close();
    };
  }, []);
  return (
    <dialog
      aria-label="Relaxation view"
      className={"relax" + (idle ? " idle" : "")}
      ref={ref}
      onCancel={close}
      onPointerMove={wake}
      onPointerDown={wake}
      onKeyDown={wake}
    >
      <Scene art={s.mix.art} photo={s.mix.photo} />
      <div className="veil" inert={idle}>
        <button className="exit" aria-label="Exit relaxation" onClick={close}>
          <X />
        </button>
        <div className="stack">
          <h1>{s.mix.name}</h1>
          <div className="row">
            <button
              disabled={!s.mix.layers.length}
              className="round"
              onClick={toggle}
              aria-label={s.playing ? "Pause" : "Play"}
            >
              {s.playing ? <Pause /> : <Play />}
            </button>
            <Volume2 />
            <Slider
              aria-label="Volume"
              value={s.volume}
              onChange={(e) => volume(+e.target.value)}
            />
          </div>
        </div>
      </div>
    </dialog>
  );
}
