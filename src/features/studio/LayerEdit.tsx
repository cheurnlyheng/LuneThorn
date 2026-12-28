import { useState } from "react";
import { Dialog } from "../../components/Dialog";
import { Slider } from "../../components/Slider";
import { neutral, type Layer } from "../../lib/mix";
import { sound } from "../../lib/catalog";
import { change } from "../../stores/studio";
export function LayerEdit({
  value,
  close,
}: {
  value: Layer;
  close: () => void;
}) {
  const [l, edit] = useState(value);
  function update(p: Partial<Layer>) {
    edit({ ...l, ...p });
  }
  const cfg = sound(value.soundId);
  function range(
    id: keyof typeof neutral | "min" | "max",
    name: string,
    min: number,
    max: number,
    step = 1,
    unit = "",
  ) {
    const val = Number(l[id]);
    const display =
      id === "pan"
        ? val === 0
          ? "Center"
          : Math.abs(val) + (val < 0 ? "% L" : "% R")
        : val + unit;
    return (
      <label key={id} className="param">
        <span className="row between">
          {name}
          <output>{display}</output>
        </span>
        <Slider
          aria-label={name}
          aria-valuetext={
            id === "pan" && val !== 0
              ? Math.abs(val) + (val < 0 ? "% left" : "% right")
              : display
          }
          min={min}
          max={max}
          step={step}
          value={val}
          onChange={(e) => {
            const v = Number(e.target.value);
            update({
              [id]: v,
              ...(id === "min" && v > l.max
                ? { max: v }
                : id === "max" && v < l.min
                  ? { min: v }
                  : {}),
            });
          }}
        />
      </label>
    );
  }
  return (
    <Dialog
      title={cfg.name}
      close={close}
      footer={
        <button
          className="solid"
          onClick={() => {
            change(l.id, l);
            close();
          }}
        >
          Apply changes
        </button>
      }
    >
      {cfg.event && (
        <>
          <strong>Time between sounds</strong>
          <div className="row timing-options">
            {(
              [
                ["Frequent", 3, 10],
                ["Occasional", 20, 55],
                ["Rare", 90, 210],
              ] as const
            ).map(([label, min, max]) => (
              <button
                key={label}
                className="pill"
                aria-pressed={min === l.min && max === l.max}
                onClick={() => update({ min, max })}
              >
                {label}
              </button>
            ))}
          </div>
          <div className="params">
            {range("min", "Minimum", 2, 600, 1, "s")}
            {range("max", "Maximum", 2, 600, 1, "s")}
          </div>
        </>
      )}
      <div className="row between">
        <strong>Space & tone</strong>
        <button className="accent" onClick={() => update(neutral)}>
          Reset effects
        </button>
      </div>
      <div className="params">
        {range("distance", "Distance", 0, 100, 1, "%")}
        {range("pan", "Pan", -100, 100)}
        {range("pitch", "Pitch", -12, 12, 1, " st")}
        {range("speed", "Speed", 0.5, 2, 0.05, "×")}
        {range("reverb", "Reverb", 0, 100, 1, "%")}
        <label className="param stack">
          Environment
          <select
            value={l.environment}
            onChange={(e) =>
              update({ environment: e.target.value as Layer["environment"] })
            }
          >
            <option value="outdoors">Outdoors</option>
            <option value="indoors">Indoors</option>
          </select>
        </label>
        {range("fadeIn", "Fade in", 0, 30, 0.05, "s")}
        {range("fadeOut", "Fade out", 0, 30, 0.05, "s")}
      </div>
      <label className="timer-field">
        Stop layer after
        <select
          value={l.timer}
          onChange={(e) => update({ timer: Number(e.target.value) })}
        >
          {[0, 15, 30, 60, 300, 900, 1800, 3600, 7200, 14400, 28800].map(
            (s) => (
              <option key={s} value={s}>
                {!s
                  ? "Off"
                  : s < 60
                    ? s + " seconds"
                    : s === 60
                      ? "1 minute"
                      : s >= 3600
                        ? s / 3600 + (s === 3600 ? " hour" : " hours")
                        : s / 60 + " minutes"}
              </option>
            ),
          )}
        </select>
      </label>
    </Dialog>
  );
}
