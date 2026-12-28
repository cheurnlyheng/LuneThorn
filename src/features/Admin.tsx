import { Ellipsis } from "lucide-react";
import "./admin.css";
import { SearchField } from "../components/SearchField";
import { searchFor } from "./search";
import { Audition } from "./AdminPreview";
import { useEffect, useState } from "react";
import type { AdminData, Source } from "../backend/admin";
import { api } from "../lib/client";
import { slug } from "../lib/catalog";
import { useLibrary } from "../stores/library";
import { useStudio } from "../stores/studio";
import { refreshCatalog } from "../stores/collection";
import { rate } from "../audio/wav";
import { asMix } from "../lib/presets";

async function convert(file: File) {
  if (file.size > 32 * 1024 * 1024) throw Error("File over 32 MB");
  const context = new OfflineAudioContext(1, 1, rate);
  const raw = await context.decodeAudioData(await file.arrayBuffer());
  if (raw.duration > 60) throw Error("Use a clip up to 60 seconds");
  const pcm = new Float32Array(raw.length);
  for (let ch = 0; ch < raw.numberOfChannels; ch++) {
    const part = raw.getChannelData(ch);
    for (let i = 0; i < part.length; i++)
      pcm[i] += part[i] / raw.numberOfChannels;
  }
  let p = 0,
    sum = 0;
  for (const x of pcm) {
    p = Math.max(Math.abs(x), p);
    sum += x * x;
  }
  if (p < 0.00001) throw Error("Silent clip");
  const factor = Math.min(0.6 / p, 0.05 / Math.sqrt(sum / pcm.length));
  const bytes = new Uint8Array(
    Int16Array.from(pcm, (v) => Math.round(v * 32767 * factor)).buffer,
  );
  let data = "";
  for (let i = 0; i < bytes.length; i += 16384)
    data += String.fromCharCode(...bytes.subarray(i, i + 16384));
  return btoa(data);
}
export function Admin() {
  const [expanded, expand] = useState("");
  const [tab, open] = useState("Sounds");
  const [target, setTarget] = useState("");
  const [intermittent, changeMode] = useState(false);
  const { admin, loaded } = useLibrary();
  const [data, load] = useState<AdminData>(),
    [message, info] = useState(""),
    [busy, wait] = useState(false);
  const [replace, select] = useState(""),
    [term, filter] = useState("");
  const mix = useStudio((s) => s.mix);
  const refresh = () =>
    api<AdminData>("admin")
      .then(load)
      .catch((e) => info(e.message));
  useEffect(() => {
    if (admin) void refresh();
  }, [admin]);
  async function run(action: () => Promise<string>) {
    info("");
    wait(true);
    try {
      info(await action());
      await refresh();
      await refreshCatalog();
    } catch (e) {
      info(String(e));
    } finally {
      wait(false);
      window.scrollTo(0, 0);
    }
  }
  if (!admin)
    return <h1>{!loaded ? "Checking access…" : "Owner access required"}</h1>;
  if (!data) return <p>{message || "Loading catalog…"}</p>;
  const selected = data.sounds.find((s) => s.id === replace);
  const draftCount = data.records.filter((s) => s.draft).length;
  const matches = data.sounds.filter(searchFor(term).sound);
  const preset = data.presets.find((p) => p.art === target);
  return (
    <div className="stack narrow manager">
      <h1>Catalog manager</h1>
      <p>
        {data.sounds.length} published sounds · {data.presets.length} scenes ·{" "}
        {draftCount} {draftCount === 1 ? "draft" : "drafts"}
      </p>
      <div
        className="row library-tabs"
        role="group"
        aria-label="Catalog sections"
      >
        {["Sounds", "Import", "Records", "Scenes"].map((label) => (
          <button
            className="pill"
            disabled={busy}
            key={label}
            aria-pressed={label === tab}
            onClick={() => {
              expand("");
              open(label);
              info("");
            }}
          >
            {label}
          </button>
        ))}
      </div>
      {message && (
        <div role="status" className="box">
          {message}
        </div>
      )}
      <fieldset disabled={busy} className="stack">
        <div hidden={tab !== "Import"}>
          <form
            key={replace}
            className="stack box"
            onSubmit={(e) => {
              e.preventDefault();
              const importForm = e.currentTarget;
              const form = new FormData(importForm);
              const read = (k: string) => String(form.get(k) || "").trim();
              void run(async () => {
                const files = form.getAll("file") as File[];
                const rights: Source = {
                  creator: read("creator"),
                  source: read("source"),
                  license: read("license"),
                  acquired: read("acquired"),
                  proof: read("proof"),
                  approved: form.has("approved"),
                };
                const results = [];
                for (const file of files)
                  try {
                    const name =
                      (files.length === 1 && read("name")) ||
                      file.name.replace(/\.[^.]+$/, "").slice(0, 75);
                    const id =
                      replace ||
                      slug(name) + "-" + crypto.randomUUID().slice(0, 8);
                    const defaults = {
                      min: intermittent ? +read("min") : 8,
                      max: intermittent ? +read("max") : 20,
                      fadeIn: +read("fadeIn"),
                      fadeOut: +read("fadeOut"),
                    };
                    if (defaults.min > defaults.max)
                      throw Error("The minimum interval exceeds the maximum.");
                    const details = {
                      defaults,
                      name,
                      category: read("category"),
                      tags: read("tags"),
                      art: read("art"),
                      level: Number(read("level")),
                      event: form.has("event"),
                    };
                    await api("admin/upload", {
                      id,
                      details,
                      rights,
                      pcm: await convert(file),
                    });
                    results.push(name + " saved as draft.");
                  } catch (error) {
                    results.push(file.name + " · " + String(error));
                  }
                if (results.some((r) => r.endsWith(" saved as draft."))) {
                  const input =
                    importForm.querySelector<HTMLInputElement>(
                      'input[type="file"]',
                    );
                  if (input) input.value = "";
                  open("Records");
                }
                return results.join("\n");
              });
            }}
          >
            <h2>Import audio</h2>
            <p>
              Up to 60 seconds and 32 MB per clip. Each file becomes a mono
              draft. Prepare seamless loops before uploading.
            </p>
            <label className="field">
              Import destination
              <select
                aria-label="Replace sound"
                value={replace}
                onChange={(e) => {
                  select(e.target.value);
                  changeMode(
                    !!data.sounds.find((s) => s.id === e.target.value)?.event,
                  );
                }}
              >
                <option value="">New sounds</option>
                {data.sounds.map((s) => (
                  <option key={s.id} value={s.id}>
                    Replace {s.name}
                  </option>
                ))}
              </select>
            </label>
            <label className="field">
              Audio files
              <input
                type="file"
                required
                name="file"
                accept="audio/*"
                multiple={!replace}
              />
            </label>
            <label className="field">
              Sound name (optional)
              <input
                name="name"
                maxLength={75}
                placeholder="Use filename"
                defaultValue={selected?.name}
              />
              <small>For batches, each filename becomes its sound name.</small>
            </label>
            <label className="field">
              Category
              <input
                maxLength={35}
                name="category"
                required
                list="categories"
                placeholder="Category"
                defaultValue={selected?.category}
              />
            </label>
            <datalist id="categories">
              {[...new Set(data.sounds.map((s) => s.category))].map((c) => (
                <option key={c}>{c}</option>
              ))}
            </datalist>
            <label className="field">
              Search tags (optional)
              <input
                maxLength={200}
                name="tags"
                placeholder="Search tags"
                defaultValue={selected?.tags}
              />
            </label>
            <h3>Playback</h3>
            <div className="admin-pair">
              <label className="field">
                Artwork{" "}
                <select name="art" defaultValue={selected?.art}>
                  {data.presets.map((p) => (
                    <option value={p.art} key={p.art}>
                      {p.name}
                    </option>
                  ))}
                </select>
              </label>
              <label className="field">
                Initial level (%){" "}
                <input
                  type="number"
                  name="level"
                  min={0}
                  max={100}
                  required
                  defaultValue={selected?.level ?? 35}
                />
              </label>
            </div>
            <label className="row">
              <input
                type="checkbox"
                name="event"
                checked={intermittent}
                onChange={(e) => changeMode(e.target.checked)}
              />
              Intermittent sound
            </label>
            <div className="admin-pair">
              {(["min", "max", "fadeIn", "fadeOut"] as const).map((n, i) => (
                <label
                  className="field"
                  hidden={i < 2 && !intermittent}
                  key={n}
                >
                  {["Min gap", "Max gap", "Fade in", "Fade out"][i]} (s)
                  <input
                    className="w-full"
                    type="number"
                    min={i < 2 ? 2 : 0}
                    max={i < 2 ? 600 : 30}
                    step=".05"
                    required
                    disabled={i < 2 && !intermittent}
                    name={n}
                    defaultValue={
                      selected?.defaults?.[n] ?? [8, 20, 0.15, 1][i]
                    }
                  />
                </label>
              ))}
            </div>
            <h3>Private source record</h3>
            {Object.entries({
              creator: "Creator or generator",
              source: "Source URL or generation record",
              license: "License",
              proof: "Evidence for hosting, mixing and offline use",
            }).map(([key, label]) => (
              <label className="field" key={key}>
                {label}
                <input required maxLength={500} name={key} />
              </label>
            ))}
            <label className="field">
              Acquired{" "}
              <input
                required
                name="acquired"
                type="date"
                defaultValue={new Date().toISOString().slice(0, 10)}
              />
            </label>
            <label className="row">
              <input name="approved" type="checkbox" />I verified hosting,
              mixing and offline use.
            </label>
            <button className="solid">
              {busy ? "Working…" : "Import drafts"}
            </button>
          </form>
        </div>
        {tab === "Records" && (
          <div className="stack">
            <h2>Source records</h2>
            {!data.records.length && (
              <p>Import audio to review drafts and track permissions here.</p>
            )}
            {data.records.map((r) => (
              <div key={r.id} className="box stack">
                <strong>
                  {r.draft?.name || r.published?.name || r.id} ·{" "}
                  {r.draft ? "Draft" : r.retired ? "Retired" : "Published"}
                </strong>
                <small>
                  {[r.draftSource || r.source].map(
                    (s) =>
                      s &&
                      [
                        s.creator,
                        s.source,
                        s.license,
                        s.acquired,
                        s.proof,
                      ].join(" · "),
                  )}
                </small>
                {r.draft && (
                  <>
                    {!r.draftSource?.approved && (
                      <button
                        className="soft"
                        onClick={() => {
                          if (
                            confirm(
                              "Have you verified hosting, mixing and individual offline permissions?",
                            )
                          )
                            void run(async () => {
                              await api("admin/verify", { id: r.id });
                              return "Rights verified.";
                            });
                        }}
                      >
                        Verify rights
                      </button>
                    )}
                    <Audition key={r.draft.version} item={r.draft} />
                    <button
                      className="soft"
                      disabled={!r.draftSource?.approved}
                      onClick={() =>
                        void run(async () => {
                          await api("admin/publish", { id: r.id });
                          return "Published.";
                        })
                      }
                    >
                      {r.draftSource?.approved
                        ? "Publish"
                        : "Needs rights verification"}
                    </button>
                  </>
                )}
                {r.retired && (
                  <button
                    onClick={() =>
                      void run(async () => {
                        await api("admin/restore", { id: r.id });
                        return "Restored.";
                      })
                    }
                  >
                    Restore
                  </button>
                )}
              </div>
            ))}
          </div>
        )}
        {tab === "Scenes" && (
          <form
            className="box stack"
            onSubmit={(e) => {
              e.preventDefault();
              const d = new FormData(e.currentTarget);
              if (
                !preset ||
                !confirm(
                  "Replace " + preset.name + " with the current Studio layers?",
                )
              )
                return;
              void run(async () => {
                await api("admin/preset", {
                  ...asMix(mix),
                  name: String(d.get("name")),
                  art: d.get("art"),
                  use: d.get("use"),
                });
                return "Scene updated.";
              });
            }}
          >
            <h2>Update a scene</h2>
            <p>
              Use the {mix.layers.length} current Studio layers from {mix.name}.
            </p>
            <label className="field">
              Scene to replace
              <select
                name="art"
                required
                value={target}
                onChange={(e) => setTarget(e.target.value)}
              >
                <option value="">Choose a scene</option>
                {data.presets.map((p) => (
                  <option key={p.art} value={p.art}>
                    {p.name}
                  </option>
                ))}
              </select>
            </label>
            <label className="field">
              Scene name
              <input
                key={target}
                maxLength={90}
                name="name"
                aria-label="Scene name"
                required
                defaultValue={preset?.name || mix.name}
              />
            </label>
            <label className="field">
              Listening category
              <select name="use" key={target} defaultValue={preset?.use}>
                <option>Focus</option>
                <option>Relax</option>
                <option>Sleep</option>
              </select>
            </label>
            {!mix.layers.length && (
              <p>Add a sound in Studio before updating a scene.</p>
            )}
            <button disabled={!preset || !mix.layers.length} className="solid">
              Publish scene changes
            </button>
          </form>
        )}
        {tab === "Sounds" && (
          <section className="stack">
            <SearchField
              label="Search the catalog"
              value={term}
              change={(text) => {
                filter(text);
                expand("");
              }}
            />
            {!matches.length && <p role="status">No matching sounds.</p>}
            <div className="admin-list">
              {matches.map((s) => (
                <div
                  className="row flow admin-sound"
                  key={s.id}
                  role="group"
                  aria-label={s.name}
                >
                  <div className="grow">
                    {s.name}
                    <small className="block">
                      {s.category} · {data.usage[s.id] || 0} saved layers
                    </small>
                  </div>
                  <Audition key={s.version} item={s} />
                  <button
                    aria-label={"Manage " + s.name}
                    aria-expanded={expanded === s.id}
                    onClick={() => expand(expanded === s.id ? "" : s.id)}
                  >
                    <Ellipsis size={20} />
                  </button>
                  {expanded === s.id && (
                    <div className="admin-actions row between">
                      <small>
                        {s.event ? "Intermittent" : "Continuous"} · {s.level}%
                        level
                      </small>
                      <button
                        className="danger"
                        onClick={() => {
                          if (
                            confirm(
                              "Retire " +
                                s.name +
                                "? This affects " +
                                (data.usage[s.id] || 0) +
                                " saved layers.",
                            )
                          )
                            void run(async () => {
                              await api("admin/retire", { id: s.id });
                              return "Retired.";
                            });
                        }}
                      >
                        Retire sound
                      </button>
                    </div>
                  )}
                </div>
              ))}
            </div>
          </section>
        )}
      </fieldset>
    </div>
  );
}
