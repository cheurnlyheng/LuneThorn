import { useState } from "react";
import { Plus, Check, Play, Pause } from "lucide-react";
import type { AdminData } from "../backend/admin";
import { asMix, illustrations } from "../lib/presets";
import { api } from "../lib/client";
import { useStudio, toggle } from "../stores/studio";
import { go } from "../components/navigation";

export function AdminScenes({
  data,
  run,
}: {
  data: AdminData;
  run: (action: () => Promise<string>) => Promise<void>;
}) {
  const { mix, playing, ready } = useStudio();
  const [target, select] = useState("");
  const [artwork, choose] = useState("nighttrain");
  const [name, rename] = useState("");
  const [id, newId] = useState("");
  const creating = target === "new";
  const preset = data.presets.find((p) => p.art === target);
  const duplicate = data.presets.some(
    (p) =>
      p.art !== target && p.name.toLowerCase() === name.trim().toLowerCase(),
  );
  const layers = mix.layers.map(
    (l) => data.sounds.find((s) => s.id === l.soundId)?.name,
  );
  const valid =
    ready &&
    layers.length > 0 &&
    layers.every(Boolean) &&
    mix.layers.some((l) => !l.mute && l.level > 0);
  function pick(key: string) {
    const p = data.presets.find((s) => s.art === key);
    select(key);
    if (key === "new") newId(crypto.randomUUID());
    choose(p?.artwork ?? p?.art ?? "nighttrain");
    rename(
      p?.name ??
        (mix.name === "New mix" || data.presets.some((s) => s.name === mix.name)
          ? ""
          : mix.name),
    );
  }
  return (
    <section className="stack">
      <div className="row between flow">
        <h2>Scenes</h2>
        <button
          type="button"
          className={creating ? "soft" : "solid"}
          onClick={() => pick(creating ? "" : "new")}
        >
          {creating ? (
            "Cancel"
          ) : (
            <>
              <Plus size={17} /> Create scene
            </>
          )}
        </button>
      </div>
      <form
        className="box stack"
        key={target}
        autoComplete="off"
        onSubmit={(event) => {
          event.preventDefault();
          if (!valid || !name.trim() || duplicate || (!preset && !creating))
            return;
          const use = new FormData(event.currentTarget).get("use");
          if (
            !confirm(
              creating
                ? "Publish “" + name.trim() + "” on Home for everyone?"
                : "Replace “" +
                    preset!.name +
                    "” with the current Studio layers?",
            )
          )
            return;
          void run(async () => {
            await api(creating ? "admin/create-scene" : "admin/preset", {
              ...asMix(mix),
              art: creating ? id : target,
              artwork,
              name: name.trim(),
              use,
            });
            pick("");
            return creating
              ? name.trim() + " published on Home."
              : "Scene updated.";
          });
        }}
      >
        <h2>{creating ? "New scene" : "Update a scene"}</h2>
        {!creating && (
          <label className="field">
            Scene to replace
            <select
              required
              value={target}
              onChange={(e) => pick(e.target.value)}
            >
              <option value="">Choose a scene</option>
              {data.presets.map((p) => (
                <option key={p.art} value={p.art}>
                  {p.name}
                </option>
              ))}
            </select>
          </label>
        )}
        {(creating || preset) && (
          <>
            <div className="admin-pair">
              <label className="field">
                Scene name
                <input
                  aria-label="Scene name"
                  value={name}
                  onChange={(e) => rename(e.target.value)}
                  required
                  maxLength={90}
                  placeholder="Name your scene"
                />
              </label>
              <label className="field">
                Listening category
                <select name="use" defaultValue={preset?.use ?? "Relax"}>
                  <option>Focus</option>
                  <option>Relax</option>
                  <option>Sleep</option>
                </select>
              </label>
            </div>
            {duplicate && (
              <small role="alert">That scene name is already taken.</small>
            )}
            <div className="stack">
              <strong>Artwork · {illustrations[artwork]}</strong>
              <div
                role="group"
                aria-label="Choose artwork"
                className="scene-choices"
              >
                {Object.entries(illustrations).map(([key, label]) => (
                  <button
                    type="button"
                    key={key}
                    aria-label={label}
                    title={label}
                    aria-pressed={artwork === key}
                    onClick={() => choose(key)}
                    style={{
                      backgroundImage: "url(/scenery/" + key + ".webp)",
                    }}
                  >
                    {artwork === key && <Check size={19} />}
                  </button>
                ))}
              </div>
            </div>
          </>
        )}
        <div className="stack">
          <strong>Studio mix · {mix.name}</strong>
          <p>
            {valid
              ? layers.join(" · ")
              : "Add at least one audible layer in Studio and use only published sounds."}
          </p>
          <div className="row between">
            <button
              type="button"
              className="soft"
              disabled={!valid && !playing}
              onClick={toggle}
            >
              {playing ? <Pause size={16} /> : <Play size={16} />}
              {playing ? "Pause" : "Preview mix"}
            </button>
            <button
              type="button"
              className="accent"
              onClick={() => go("/studio")}
            >
              Open Studio
            </button>
          </div>
          {mix.photo && (
            <small>
              Your personal mix photo stays private. This scene uses the
              selected artwork.
            </small>
          )}
        </div>
        <button
          disabled={
            !valid || !name.trim() || duplicate || (!creating && !preset)
          }
          className="solid"
        >
          {creating ? "Publish scene" : "Publish scene changes"}
        </button>
      </form>
    </section>
  );
}
