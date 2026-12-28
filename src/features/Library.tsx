import { SearchField } from "../components/SearchField";
import { searchFor } from "./search";
import { catalog } from "../lib/catalog";
import { download, checkDownloads, useDownloads } from "../offline/downloads";
import { useState, useEffect } from "react";
import {
  Play,
  Pause,
  Trash2,
  SlidersHorizontal,
  Download,
  Bookmark,
} from "lucide-react";
import "./library.css";
import { go } from "../components/navigation";
import { scenes } from "../lib/presets";
import { mixSchema, type Mix } from "../lib/mix";
import { api } from "../lib/client";
import { useLibrary, updateLibrary, saveMix } from "../stores/library";
import { sync } from "../stores/sync";
import { requireAccount, takeResume } from "./accountAction";
import { selectMix, toggle, useStudio } from "../stores/studio";
import { Picker } from "./studio/Picker";
import { Cards } from "./Home";
import { Scene } from "../components/Scene";
function Favorites() {
  const [query, search] = useState("");
  const ids = useLibrary((s) => s.data.favorites);
  const match = searchFor(query);
  const selected = scenes.filter(
    (m) =>
      ids.includes("scene-" + m.art) &&
      match.matches(
        [
          m.name,
          m.use,
          ...m.layers.map((l) => catalog.get(l.soundId)?.name),
        ].join(" "),
      ),
  );
  const hasSounds = [...catalog.values()].some(
    (s) => ids.includes(s.id) && match.sound(s),
  );
  const filtering = !!query.trim();
  return (
    <div className="favorites">
      <SearchField
        label="Search scenes and sounds"
        value={query}
        change={search}
      />
      <div className="favorite-results">
        {selected.length > 0 && (
          <section className="favorite-scenes">
            <h2>Favorite scenes</h2>
            <Cards list={selected} />
          </section>
        )}
        {(hasSounds || !filtering) && (
          <section className="favorite-sounds">
            <h2>Favorite sounds</h2>
            {hasSounds ? (
              <Picker
                only="Favorites"
                searchText={query}
                close={() => go("/studio")}
              />
            ) : (
              <div className="favorite-hint">
                <p>No favorite sounds yet.</p>
                <small>
                  Tap the heart beside a sound in Studio to save it here.
                </small>
                <button className="accent" onClick={() => go("/studio")}>
                  Open Studio
                </button>
              </div>
            )}
          </section>
        )}
        {filtering && !selected.length && !hasSounds && (
          <p role="status">No favorites match your search.</p>
        )}
      </div>
    </div>
  );
}
export function Library() {
  const [tab, choose] = useState("Mixes");
  const { data, status, recent, loaded, owner } = useLibrary();
  const current = useStudio((s) => s.savedId);
  const draft = useStudio((s) => s.mix);
  const playing = useStudio((s) => s.playing);
  const { saved, ready, progress, errors } = useDownloads();
  const offlineCount = Object.keys(saved).length;
  const [online, onlineNow] = useState(true);
  useEffect(() => {
    const refresh = () => {
      onlineNow(navigator.onLine);
      void checkDownloads().catch(() => {});
    };
    refresh();
    window.addEventListener("online", refresh);
    window.addEventListener("offline", refresh);
    return () => {
      window.removeEventListener("online", refresh);
      window.removeEventListener("offline", refresh);
    };
  }, []);
  const saves = data.items.filter((i) => !i.deleted);
  useEffect(() => {
    void sync();
  }, []);
  return (
    <div className="stack library">
      <div className="row between">
        <h1>My Library</h1>
        {status === "Retry" ? (
          <button onClick={() => void sync()}>Retry</button>
        ) : (
          <small>{status}</small>
        )}
      </div>
      <div className="row library-tabs">
        {["Mixes", "Favorites", "Offline", "Recent"].map((t) => (
          <button
            key={t}
            className="pill"
            aria-pressed={t === tab}
            onClick={() => choose(t)}
          >
            {t}
          </button>
        ))}
      </div>
      {!loaded && <p role="status">Opening library…</p>}
      {loaded &&
        tab === "Mixes" &&
        (!saves.length ? (
          <div className="box stack empty-library">
            <Bookmark size={28} />
            <h2>Your collection starts here</h2>
            <p>
              {owner === "guest"
                ? "Sign in or create an account to save mixes and favorites."
                : "Save a mix in Studio, then download it here for offline listening."}
            </p>
            <button
              className="solid"
              onClick={() => go(owner === "guest" ? "/profile" : "/studio")}
            >
              {owner === "guest" ? "Sign in or create account" : "Open Studio"}
            </button>
          </div>
        ) : (
          <div className="saved-mixes">
            {saves.map(({ id, mix }) => {
              const selected =
                current === id && JSON.stringify(draft) === JSON.stringify(mix);
              const active = selected && playing;
              const needed = [
                ...new Set(mix.layers.map((l) => l.soundId)),
              ].filter((id) => catalog.has(id) && !saved[id]);
              const missing = mix.layers.filter(
                (l) =>
                  !catalog.has(l.soundId) ||
                  (!online && ready && !saved[l.soundId]),
              );
              return (
                <article
                  className="box saved-mix"
                  key={id}
                  data-playing={active}
                >
                  <div className="row">
                    <div className="mix-cover">
                      <Scene art={mix.art} photo={mix.photo} />
                    </div>
                    <div className="grow">
                      <h3>{mix.name}</h3>
                      <small>
                        {mix.layers.length}{" "}
                        {mix.layers.length === 1 ? "layer" : "layers"}{" "}
                        {ready &&
                          !needed.length &&
                          !missing.length &&
                          "· Offline ready"}
                      </small>
                    </div>
                    {!missing.length && (
                      <button
                        aria-label={(active ? "Pause " : "Play ") + mix.name}
                        className="round"
                        onClick={() =>
                          selected ? toggle() : selectMix(mix, true, id)
                        }
                      >
                        {active ? <Pause /> : <Play />}
                      </button>
                    )}
                  </div>
                  <div className="row mix-actions">
                    {online && needed.length > 0 && (
                      <button
                        className="accent"
                        disabled={needed.some((id) => progress[id] >= 0)}
                        onClick={async () => {
                          for (const id of needed)
                            await download(catalog.get(id)!);
                        }}
                      >
                        <Download size={16} />
                        {needed.some((id) => progress[id] >= 0)
                          ? "Downloading…"
                          : "Download mix"}
                      </button>
                    )}
                    <button
                      aria-label={"Edit " + mix.name}
                      onClick={() => {
                        if (!selected) selectMix(mix, false, id);
                        go("/studio");
                      }}
                    >
                      <SlidersHorizontal size={16} /> Edit
                    </button>
                    <button
                      aria-label={"Delete " + mix.name}
                      className="danger"
                      onClick={() => {
                        if (confirm("Delete this saved mix?"))
                          void updateLibrary({
                            ...data,
                            items: data.items.map((i) =>
                              i.id === id
                                ? { ...i, deleted: true, updated: Date.now() }
                                : i,
                            ),
                          });
                      }}
                    >
                      <Trash2 size={16} /> Delete
                    </button>
                  </div>
                  {online && needed.some((id) => errors[id]) && (
                    <small className="danger" role="alert">
                      Download incomplete. Check storage and your connection,
                      then retry.
                    </small>
                  )}
                  {missing.length > 0 && (
                    <div className="stack">
                      <small className="danger">
                        Missing ·{" "}
                        {missing
                          .map((l) => catalog.get(l.soundId)?.name || l.soundId)
                          .join(", ")}
                      </small>
                      {missing.length < mix.layers.length && (
                        <button
                          className="soft"
                          onClick={() =>
                            selectMix({
                              ...mix,
                              layers: mix.layers.filter(
                                (l) => !missing.includes(l),
                              ),
                            })
                          }
                        >
                          Play available sounds
                        </button>
                      )}
                    </div>
                  )}
                </article>
              );
            })}
          </div>
        ))}
      {tab === "Offline" && (
        <div className="box narrow stack">
          <h2>Offline sounds</h2>
          <p>
            {offlineCount} {offlineCount === 1 ? "sound" : "sounds"} ·{" "}
            {(Object.values(saved).reduce((a, b) => a + b, 0) / 1e6).toFixed(2)}{" "}
            MB on this device. Download more in Studio.
          </p>
          <Picker only="Offline" close={() => go("/studio")} />
        </div>
      )}
      {tab === "Favorites" && <Favorites />}
      {tab === "Recent" &&
        (recent.length ? (
          <Cards list={recent} />
        ) : (
          <p>Play a scene to see it here.</p>
        ))}
    </div>
  );
}
export function Shared() {
  const { loaded, data } = useLibrary();
  const current = useStudio((s) => s.mix);
  const playing = useStudio((s) => s.playing);
  const [copyToken, setCopyToken] = useState<string>();
  const [mix, load] = useState<Mix>(),
    [error, fail] = useState("");
  useEffect(() => {
    const action = takeResume("copy");
    if (action?.kind === "copy") setCopyToken(action.token);
    let generation = 0;
    const resolve = () => {
      const current = ++generation;
      load(undefined);
      fail("");
      api("resolve", { token: location.hash.slice(1) })
        .then((r) => {
          if (current === generation) load(mixSchema.parse(r));
        })
        .catch(() => {
          if (current !== generation) return;
          fail(
            "This link is unavailable. Check your connection or ask for a fresh link.",
          );
        });
    };
    resolve();
    window.addEventListener("hashchange", resolve);
    return () => {
      generation++;
      window.removeEventListener("hashchange", resolve);
    };
  }, []);
  const selected = mix === current;
  const snapshot = JSON.stringify(mix);
  const saved =
    mix &&
    data.items.some(
      (item) => !item.deleted && JSON.stringify(item.mix) === snapshot,
    );
  useEffect(() => {
    if (!copyToken || (!mix && !error)) return;
    setCopyToken(undefined);
    if (location.hash === "#" + copyToken && mix && !saved) void saveMix(mix);
  }, [mix, saved, error, copyToken]);
  return mix ? (
    <div className="stack narrow">
      <div className="cover">
        <Scene art={mix.art} />
      </div>
      <small className="kicker">SHARED SOUNDSCAPE</small>
      <h1>{mix.name}</h1>
      <ul aria-label="Included sounds" role="list" className="row flow">
        {mix.layers.map((layer) => (
          <li className="pill" key={layer.id}>
            {catalog.get(layer.soundId)?.name ??
              "Unavailable · " + layer.soundId}
            {layer.mute && " · Muted"}
          </li>
        ))}
      </ul>
      <div className="row flow">
        <button
          className="solid"
          onClick={() => (selected ? toggle() : selectMix(mix))}
        >
          {selected && playing ? (
            <>
              <Pause />
              Pause mix
            </>
          ) : (
            <>
              <Play />
              Play mix
            </>
          )}
        </button>
        <button
          className="soft"
          onClick={() => {
            if (!selected) selectMix(mix, false);
            go("/studio");
          }}
        >
          Customize
        </button>
        <button
          disabled={!loaded || saved}
          onClick={() => {
            if (requireAccount({ kind: "copy", token: location.hash.slice(1) }))
              void saveMix(mix);
          }}
        >
          {saved ? "Saved to My Library" : "Save a copy"}
        </button>
      </div>
    </div>
  ) : (
    <p>{error || "Opening shared mix…"}</p>
  );
}
