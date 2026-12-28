import { Download } from "../../components/Download";
import { useDownloads } from "../../offline/downloads";
import { useEffect, useRef, useState } from "react";
import {
  Play,
  Square,
  LoaderCircle,
  Heart,
  Plus,
  Search,
  X,
} from "lucide-react";
import { catalog, type Sound } from "../../lib/catalog";
import { add, player, useStudio } from "../../stores/studio";
import { favorite, useLibrary } from "../../stores/library";
function normalize(value: string) {
  return value
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .trim();
}
export function Picker({ close, only }: { close?: () => void; only?: string }) {
  const [query, search] = useState(""),
    [filter, choose] = useState(only || "All");
  const previewId = useStudio((s) => s.previewId),
    loading = useStudio((s) => s.previewLoading),
    failed = useStudio((s) => s.previewError);
  useEffect(() => () => player.stopPreview(), [query, filter]);
  const { saved, errors } = useDownloads();
  const favorites = useLibrary((s) => s.data.favorites);
  const loaded = useLibrary((s) => s.loaded);
  const list = [...catalog.values()];
  const input = useRef<HTMLInputElement>(null);
  const terms = normalize(query).split(/\s+/).filter(Boolean);
  const matches = (s: Sound) =>
    ((filter === "Offline" && saved[s.id]) ||
      filter === "All" ||
      filter === s.category ||
      (filter === "Favorites" && favorites.includes(s.id))) &&
    (!terms.length ||
      terms.every((term) =>
        normalize([s.name, s.tags, s.category].join(" ")).includes(term),
      ));
  const results = list.filter(matches);
  const groups = new Map<string, Sound[]>();
  for (const sound of results) {
    const group = groups.get(sound.category);
    if (group) group.push(sound);
    else groups.set(sound.category, [sound]);
  }
  const full = useStudio((s) => s.mix.layers.length >= 10);
  const panel = useRef<HTMLDivElement>(null);
  const visible = results.some((s) => s.id === previewId);
  useEffect(() => {
    if (previewId && !visible && panel.current?.getClientRects().length)
      player.stopPreview();
  }, [previewId, visible]);
  const filtered = query.trim() || (!only && filter !== "All");
  return (
    <div className="picker stack" ref={panel}>
      {full && (
        <small role="status">
          All 10 layers are in use. Remove one in Studio to add another.
        </small>
      )}
      <div className="sound-search">
        <Search size={17} aria-hidden="true" />
        <input
          ref={input}
          type="search"
          aria-label="Search sounds"
          placeholder="Search sounds"
          value={query}
          onChange={(e) => search(e.target.value)}
        />
        {query && (
          <button
            aria-label="Clear search"
            onClick={() => {
              search("");
              input.current?.focus();
            }}
          >
            <X size={16} />
          </button>
        )}
      </div>
      {!only && (
        <select
          aria-label="Sound category"
          value={filter}
          onChange={(e) => choose(e.target.value)}
        >
          {[
            "All",
            "Favorites",
            "Offline",
            ...new Set(list.map((s) => s.category)),
          ].map((n) => (
            <option key={n} value={n}>
              {n === "All" ? "All categories" : n}
            </option>
          ))}
        </select>
      )}
      <div className="sound-list" key={filter + query}>
        {Array.from(groups, ([category, sounds]) => (
          <section
            className="sound-group"
            data-category={category}
            key={category}
          >
            <div className="sound-heading">
              <h3>{category}</h3>
              <span>
                {sounds.length} {sounds.length === 1 ? "sound" : "sounds"}
              </span>
            </div>
            {sounds.map((s) => (
              <div
                className="sound-row row"
                key={s.id}
                data-category={s.category}
              >
                <button
                  className="grow audition"
                  title={s.category + " · " + s.name}
                  onClick={() =>
                    previewId === s.id
                      ? player.stopPreview()
                      : void player.listen(s.id)
                  }
                >
                  <span className="listen">
                    {previewId === s.id ? (
                      loading ? (
                        <LoaderCircle size={18} />
                      ) : (
                        <Square size={13} fill="currentColor" />
                      )
                    ) : (
                      <Play size={15} fill="currentColor" />
                    )}
                  </span>
                  <span className="text-left">
                    <span className="sr-only">
                      {previewId === s.id
                        ? loading
                          ? "Cancel preview "
                          : "Stop preview "
                        : "Preview "}
                    </span>
                    {s.name}{" "}
                    <small className="block">
                      {previewId === s.id
                        ? loading
                          ? "Loading…"
                          : "Previewing"
                        : s.event
                          ? "Intermittent"
                          : "Continuous"}
                    </small>
                  </span>
                </button>
                <Download s={s} />
                {errors[s.id] && (
                  <small className="danger">{errors[s.id]}</small>
                )}
                <button
                  aria-label={"Favorite " + s.name}
                  disabled={!loaded}
                  aria-pressed={favorites.includes(s.id)}
                  onClick={() => favorite(s.id)}
                >
                  <Heart
                    size={17}
                    fill={favorites.includes(s.id) ? "currentColor" : "none"}
                  />
                </button>
                <button
                  className="accent"
                  disabled={full}
                  title={"Add " + s.name}
                  aria-label={
                    "Add " +
                    s.name +
                    (s.event ? " Intermittent" : " Continuous")
                  }
                  onClick={() => {
                    if (add(s.id)) close?.();
                  }}
                >
                  <Plus size={20} />
                </button>
                {failed === s.id && (
                  <small role="alert" className="danger">
                    Can’t preview {s.name}. Check the download or connection and
                    try again.
                  </small>
                )}
              </div>
            ))}
          </section>
        ))}
        {!results.length && (
          <div className="picker-empty">
            <p role="status">
              {!terms.length && filter === "Offline"
                ? "No offline sounds yet."
                : !terms.length && filter === "Favorites"
                  ? "No favorite sounds yet."
                  : "No matching sounds."}
            </p>
            {filtered ? (
              <button
                className="accent"
                onClick={() => {
                  search("");
                  choose(only || "All");
                  input.current?.focus();
                }}
              >
                Clear filters
              </button>
            ) : only === "Favorites" ? (
              <small>Tap the heart beside a sound to keep it here.</small>
            ) : null}
          </div>
        )}
      </div>
    </div>
  );
}
