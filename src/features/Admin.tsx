import { useEffect, useState } from "react";
import type { AdminData, Source } from "../backend/admin";
import { api, supabase } from "../lib/client";
import { slug, type Sound } from "../lib/catalog";
import { useLibrary } from "../stores/library";
import { useStudio } from "../stores/studio";
import { refreshCatalog } from "../stores/collection";
import { header, rate } from "../audio/wav";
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
function Audition({ item }: { item: Sound }) {
  const [url, show] = useState("");
  useEffect(
    () => () => {
      if (url) URL.revokeObjectURL(url);
    },
    [url],
  );
  if (url) return <audio controls src={url} style={{ maxWidth: "100%" }} />;
  return (
    <button
      onClick={async () => {
        const token = supabase
          ? (await supabase.auth.getSession()).data.session?.access_token
          : localStorage.getItem("lt:session");
        const result = await fetch(item.files[0], {
          headers: token ? { Authorization: "Bearer " + token } : {},
        });
        if (!result.ok) return;
        const pcm = await result.arrayBuffer();
        show(
          URL.createObjectURL(
            new Blob([header(pcm.byteLength / 2), pcm], { type: "audio/wav" }),
          ),
        );
      }}
    >
      Preview
    </button>
  );
}
export function Admin() {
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
    }
  }
  if (!admin)
    return <h1>{!loaded ? "Checking access…" : "Owner access required"}</h1>;
  if (!data) return <p>{message || "Loading catalog…"}</p>;
  const selected = data.sounds.find((s) => s.id === replace);
  return (
    <div className="stack narrow">
      <h1>Catalog manager</h1>
      <p>
        {data.sounds.length} published sounds · {data.presets.length} scenes ·{" "}
        {data.records.filter((s) => s.draft).length} drafts
      </p>
      {message && (
        <div role="status" className="box">
          {message}
        </div>
      )}
      <fieldset disabled={busy} className="stack">
        <form
          key={replace}
          className="stack box"
          onSubmit={(e) => {
            e.preventDefault();
            const form = new FormData(e.currentTarget);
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
                    min: +read("min"),
                    max: +read("max"),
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
              return results.join(" ");
            });
          }}
        >
          <h2>Import audio</h2>
          <p>
            Keep original masters on your computer. Each clip becomes a separate
            mono delivery file, up to 60 s. Batch names come from filenames.
          </p>
          <select
            aria-label="Replace sound"
            value={replace}
            onChange={(e) => select(e.target.value)}
          >
            <option value="">New sounds</option>
            {data.sounds.map((s) => (
              <option key={s.id} value={s.id}>
                Replace {s.name}
              </option>
            ))}
          </select>
          <input
            type="file"
            required
            name="file"
            accept="audio/*"
            multiple={!replace}
          />
          <input
            name="name"
            placeholder="Name (optional)"
            defaultValue={selected?.name}
          />
          <input
            name="category"
            required
            list="categories"
            placeholder="Category"
            defaultValue={selected?.category}
          />
          <datalist id="categories">
            {[...new Set(data.sounds.map((s) => s.category))].map((c) => (
              <option key={c}>{c}</option>
            ))}
          </datalist>
          <input
            name="tags"
            placeholder="Search tags"
            defaultValue={selected?.tags}
          />
          <label>
            Artwork{" "}
            <select name="art" defaultValue={selected?.art}>
              {data.presets.map((p) => (
                <option value={p.art} key={p.art}>
                  {p.name}
                </option>
              ))}
            </select>
          </label>
          <label>
            Initial level{" "}
            <input
              type="number"
              name="level"
              min={0}
              max={100}
              required
              defaultValue={selected?.level || 35}
            />
          </label>
          <label className="row">
            <input
              type="checkbox"
              name="event"
              defaultChecked={selected?.event}
            />
            Intermittent sound
          </label>
          <div className="params">
            {(["min", "max", "fadeIn", "fadeOut"] as const).map((n, i) => (
              <label key={n}>
                {["Min gap", "Max gap", "Fade in", "Fade out"][i]} (s)
                <input
                  className="w-full"
                  type="number"
                  min={i < 2 ? 2 : 0}
                  max={i < 2 ? 600 : 30}
                  step=".05"
                  required
                  name={n}
                  defaultValue={selected?.defaults?.[n] ?? [8, 20, 0.15, 1][i]}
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
            <input required key={key} name={key} placeholder={label} />
          ))}
          <label>
            Acquired{" "}
            <input
              required
              name="acquired"
              type="date"
              defaultValue={new Date().toISOString().slice(0, 10)}
            />
          </label>
          <label className="row">
            <input name="approved" type="checkbox" />I verified all three
            permissions.
          </label>
          <button className="solid">
            {busy ? "Working…" : "Import drafts"}
          </button>
        </form>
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
                  [s.creator, s.source, s.license, s.acquired, s.proof].join(
                    " · ",
                  ),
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
        <form
          className="box stack"
          onSubmit={(e) => {
            e.preventDefault();
            const d = new FormData(e.currentTarget);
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
          <select name="art">
            {data.presets.map((p) => (
              <option key={p.art} value={p.art}>
                {p.name}
              </option>
            ))}
          </select>
          <input
            name="name"
            aria-label="Scene name"
            required
            defaultValue={mix.name}
          />
          <select name="use">
            <option>Focus</option>
            <option>Relax</option>
            <option>Sleep</option>
          </select>
          <button className="solid">Publish scene changes</button>
        </form>
        <div className="box stack">
          <h2>Published audio</h2>
          <input
            type="search"
            placeholder="Filter sounds"
            value={term}
            onChange={(e) => filter(e.target.value)}
          />
          {data.sounds
            .filter((s) => s.name.toLowerCase().includes(term.toLowerCase()))
            .map((s) => (
              <div className="row flow" key={s.id}>
                <div className="grow">
                  {s.name}
                  <small className="block">
                    {s.category} · {data.usage[s.id] || 0} saved layers
                  </small>
                </div>
                <Audition item={s} />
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
                  Retire
                </button>
              </div>
            ))}
        </div>
      </fieldset>
    </div>
  );
}
