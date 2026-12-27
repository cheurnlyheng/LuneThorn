"use client";
import { useEffect, useState, type CSSProperties } from "react";
import {
  CloudRain,
  CloudLightning,
  Wind,
  Volume2,
  Play,
  Pause,
  RotateCcw,
  Timer,
  ChevronDown,
  Check,
  CircleAlert,
  Activity,
  Disc3,
  Headphones,
  type LucideIcon,
} from "lucide-react";
import { engine } from "../../audio/engine";
import { modeNames, type Mode, type Layer } from "../../audio/model";
import { useTest, log } from "../../stores/test";
import { checkOffline } from "../../offline/check";

const modes: Mode[] = ["live", "media"];
const modeIcons = { live: Activity, media: Disc3 };
const clock = (s: number) =>
  [Math.floor(s / 60), s % 60].map((v) => String(v).padStart(2, "0")).join(":");
function Level({
  label,
  id,
  icon: Icon,
  disabled,
  children,
}: {
  label: string;
  id: Layer | "master";
  icon: LucideIcon;
  disabled: boolean;
  children?: React.ReactNode;
}) {
  const mix = useTest((s) => s.mix);
  const value = id === "master" ? mix.master : mix.levels[id];
  return (
    <div className={"level " + id}>
      <div className="flex items-center gap-2">
        <Icon size={20} aria-hidden />
        <label htmlFor={id}>{label}</label>
        <output htmlFor={id} className="ml-auto">
          {value}%
        </output>
      </div>
      <input
        id={id}
        type="range"
        min="0"
        max="100"
        value={value}
        aria-valuetext={value + " percent"}
        disabled={disabled}
        style={{ "--fill": value + "%" } as CSSProperties}
        onChange={(e) => {
          const v = e.target.valueAsNumber;
          engine.edit(
            id === "master"
              ? { ...mix, master: v }
              : { ...mix, levels: { ...mix.levels, [id]: v } },
          );
        }}
      />
      {children}
    </div>
  );
}

export default function TestPage() {
  const {
    mode,
    status,
    mix,
    seconds,
    left,
    error,
    log: entries,
    fixed,
  } = useTest();
  const [offline, setOffline] = useState("Checking offline files…");
  const [copied, setCopied] = useState("");
  useEffect(() => {
    void engine.load().then(() => checkOffline(setOffline));
    const visibility = () => {
      log("Page " + document.visibilityState);
      if (!document.hidden) void checkOffline(setOffline);
    };
    const page = (e: Event) => log(e.type);
    document.addEventListener("visibilitychange", visibility);
    window.addEventListener("pageshow", page);
    window.addEventListener("pagehide", page);
    navigator.mediaDevices?.addEventListener?.("devicechange", page);
    return () => {
      document.removeEventListener("visibilitychange", visibility);
      window.removeEventListener("pageshow", page);
      window.removeEventListener("pagehide", page);
      navigator.mediaDevices?.removeEventListener?.("devicechange", page);
      engine.close();
    };
  }, []);
  const playing = status === "playing",
    loaded = !["loading", "failed"].includes(status);
  const locked = fixed && status !== "ready";
  const label = playing
    ? "Pause"
    : status === "paused"
      ? "Resume"
      : status === "starting"
        ? "Starting…"
        : status === "loading"
          ? "Loading…"
          : status === "failed"
            ? "Retry"
            : "Play";
  const action = () => {
    if (playing) engine.pause();
    else if (status === "failed") {
      void engine.load().then(() => checkOffline(setOffline));
    } else void engine.play();
  };
  const ButtonIcon = playing ? Pause : Play;
  return (
    <main className="lab">
      <header className="flex items-center justify-between">
        <div className="brand flex items-center gap-2">
          <span className="crest" aria-hidden="true" />
          Lunethorn
        </div>
        <span>PHASE 0</span>
      </header>
      <div className="heading">
        <h1>Playback test</h1>
        <p>Three synthetic layers · Local test audio</p>
      </div>
      <div
        className="modes grid grid-cols-2"
        role="group"
        aria-label="Playback mode"
      >
        {modes.map((id) => {
          const Icon = modeIcons[id];
          return (
            <button
              key={id}
              aria-pressed={id === mode}
              disabled={!loaded}
              onClick={() => {
                if (mode !== id) engine.reset(id);
              }}
            >
              <Icon size={17} aria-hidden />
              {modeNames[id]}
            </button>
          );
        })}
      </div>
      <p className="hint">
        {fixed
          ? "This browser limits media volume. Set levels before Play. Reset to edit."
          : mode === "media"
            ? "Separate audio elements. Thunder and the timer depend on page activity."
            : "Live mix · Random 6–14 sec gaps between rumbles."}
      </p>
      <section aria-label="Playback">
        <div className="flex items-center gap-3">
          <button
            className="primary"
            disabled={status === "loading" || status === "starting"}
            onClick={action}
          >
            <ButtonIcon size={18} fill="currentColor" aria-hidden />
            {label}
          </button>
          <div className="readout" role="status">
            <strong>{clock(seconds)}</strong>
            <span>{status}</span>
          </div>
          <button
            className="reset"
            aria-label="Reset test"
            title="Stop and reset the test"
            disabled={!loaded}
            onClick={() => engine.reset()}
          >
            <RotateCcw size={19} />
          </button>
        </div>
        {error && <p role="alert">{error}</p>}
        <Level
          label="Master volume"
          icon={Volume2}
          id="master"
          disabled={locked}
        />
      </section>
      <div className="layerHeading flex items-center justify-between">
        <h2>Layers</h2>
        <span className="flex items-center gap-1">
          <Headphones aria-hidden size={15} /> Start at low volume
        </span>
      </div>
      <section aria-label="Sound layers">
        <Level
          label="Window rain"
          id="rain"
          icon={CloudRain}
          disabled={locked}
        />
        <Level label="Forest wind" id="wind" icon={Wind} disabled={locked}>
          <div className="extra flex items-center justify-between">
            <label htmlFor="timer" className="flex items-center gap-1">
              <Timer size={15} aria-hidden />
              {left === null
                ? "Wind timer"
                : left === 0
                  ? "Wind stopped"
                  : clock(left) + " left"}
            </label>
            <select
              id="timer"
              aria-label="Wind timer"
              disabled={locked}
              value={mix.windSeconds}
              onChange={(e) =>
                engine.edit({ ...mix, windSeconds: Number(e.target.value) })
              }
            >
              <option value="0">Off</option>
              {[15, 30, 60, 120].map((s) => (
                <option key={s} value={s}>
                  {s} sec
                </option>
              ))}
            </select>
          </div>
        </Level>
        <Level
          label="Distant thunder"
          id="thunder"
          icon={CloudLightning}
          disabled={locked}
        >
          <div className="extra flex items-center justify-between">
            <span>3 thunder clips</span>
            <button
              disabled={!playing || !mix.levels.thunder}
              onClick={() => engine.preview()}
            >
              <Play size={14} aria-hidden />
              Preview
            </button>
          </div>
        </Level>
      </section>
      <p className="foot">
        Switching modes stops playback and resets the timer.
      </p>
      <details className="diagnostics">
        <summary>
          <ChevronDown size={16} />
          Diagnostics
        </summary>
        <button
          onClick={async () => {
            try {
              await navigator.clipboard.writeText(
                [...entries].reverse().join("\n"),
              );
              setCopied("Copied");
            } catch {
              setCopied("Select the text below");
            }
          }}
        >
          Copy log
        </button>{" "}
        {copied}
        <pre>{entries.join("\n") || "No events yet"}</pre>
      </details>
      <p className="offline flex items-center gap-1">
        {offline === "Offline ready" ? (
          <Check size={16} />
        ) : (
          <CircleAlert size={16} />
        )}
        {offline}
      </p>
    </main>
  );
}
