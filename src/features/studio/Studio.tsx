import { Share, createLink } from "../Account";
import { useRef, useState, useEffect } from "react";
import { Scene } from "../../components/Scene";
import { Slider } from "../../components/Slider";
import {
  Volume2,
  VolumeX,
  Plus,
  SlidersHorizontal,
  X,
  Play,
  Pencil,
  Undo2,
  Share2,
  Square,
  Pause,
} from "lucide-react";
import {
  get,
  set,
  useStudio,
  change,
  player,
  notify,
  clearMix,
  toggleLayer,
  toggle,
  playAll,
  retry,
  remove,
  undo,
  edit,
} from "../../stores/studio";
import { saveMix, useLibrary } from "../../stores/library";
import { requireAccount, takeResume } from "../accountAction";
import { catalog } from "../../lib/catalog";
import { LayerEdit } from "./LayerEdit";
import { MixPhoto } from "./MixPhoto";
import { Picker } from "./Picker";
import { Dialog } from "../../components/Dialog";

export function Studio() {
  const libraryPanel = useRef<HTMLElement>(null);
  const addSound = useRef<HTMLButtonElement>(null);
  const {
    ready,
    savedId: draftId,
    stopped,
    addedId,
    previewId,
    previewLoading,
    previewError,
    mix,
    previous,
    playing,
    remaining,
    errors,
  } = useStudio();
  const { loaded, data } = useLibrary();
  const savedId = data.items.some(
    (item) => item.id === draftId && !item.deleted,
  )
    ? draftId
    : undefined;
  const [link, share] = useState("");
  const [modal, show] = useState(""),
    [name, rename] = useState("");
  const [photo, changePhoto] = useState<string>();
  const [processing, waitForPhoto] = useState(false);
  const addedLayer = useRef<HTMLElement>(null);
  function openSave() {
    rename(mix.name);
    changePhoto(mix.photo);
    show("save");
  }
  useEffect(() => {
    if (takeResume("save") && mix.layers.length) openSave();
  }, []);
  useEffect(() => {
    if (!addedId || modal) return;
    const target = addedLayer.current;
    if (target) {
      target.scrollIntoView({ block: "nearest" });
      if (!libraryPanel.current?.getClientRects().length)
        target.querySelector("button")?.focus({ preventScroll: true });
    }
    set({ addedId: undefined });
  }, [addedId, modal]);
  const close = () => {
    share("");
    show("");
  };
  const allPlaying = playing && !stopped.length;
  const selected = mix.layers.find((l) => l.id === modal);
  return (
    <div className="studio" inert={!ready} aria-busy={!ready}>
      <aside className="stack" ref={libraryPanel}>
        <button
          className="solid skip-catalog"
          onClick={() => addSound.current?.focus()}
        >
          Skip to mix controls
        </button>
        <h2>Sound library</h2>
        <Picker />
      </aside>
      <div className="stack">
        <div className="mix-heading">
          <Scene art={mix.art} photo={mix.photo} />
          <small className="kicker">Studio</small>
          <div className="mix-title">
            <h1>{mix.name}</h1>
            <button
              className="rename-mix"
              aria-label="Rename mix"
              title="Rename mix"
              onClick={() => {
                rename(mix.name);
                changePhoto(mix.photo);
                show("rename");
              }}
            >
              <Pencil size={18} />
            </button>
          </div>
        </div>
        <div className="row flow tools">
          <button
            ref={addSound}
            className="solid"
            onClick={() => {
              const search = libraryPanel.current?.querySelector("input");
              if (search?.getClientRects().length) {
                search.focus();
                search.select();
              } else show("add");
            }}
          >
            <Plus size={18} />
            Add
          </button>
          <button
            className="play-mix"
            aria-label={allPlaying ? "Pause mix" : "Play mix"}
            disabled={!mix.layers.length}
            onClick={allPlaying ? toggle : playAll}
          >
            {allPlaying ? (
              <Pause size={16} fill="currentColor" />
            ) : (
              <Play size={16} fill="currentColor" />
            )}
            {allPlaying ? "Pause" : "Play"}
          </button>
          <button
            className="save-mix"
            aria-label="Save"
            title="Save"
            disabled={!loaded || !mix.layers.length}
            onClick={() => {
              if (requireAccount({ kind: "save" })) openSave();
            }}
          >
            Save
          </button>
          <button
            className="soft"
            aria-label="Share"
            title="Share"
            disabled={!mix.layers.length}
            onClick={() =>
              void createLink(mix)
                .then(share)
                .catch((e) => notify(e.message))
            }
          >
            <Share2 size={16} /> <span>Share</span>
          </button>
        </div>
        <div className="layer-heading">
          <h2>Layers</h2>
          <span>{mix.layers.length} / 10</span>
          {previous && (
            <button
              onClick={undo}
              className="undo-tool accent"
              aria-label="Undo mix"
              title="Undo mix"
            >
              <Undo2 size={18} />
              <span>Undo mix</span>
            </button>
          )}
          {!!mix.layers.length && (
            <button className="clear-layers" onClick={clearMix}>
              Clear all
            </button>
          )}
        </div>
        {!mix.layers.length && (
          <p className="box">Add a sound to start a new mix.</p>
        )}
        {mix.layers.map((l) => {
          const s = catalog.get(l.soundId),
            label = s?.name || l.soundId,
            muted = l.mute || remaining[l.id] === 0,
            running =
              playing && !stopped.includes(l.id) && remaining[l.id] !== 0;
          return (
            <article
              key={l.id}
              ref={l.id === addedId ? addedLayer : null}
              className="layer"
              aria-label={label}
              data-muted={muted}
              data-category={s?.category}
            >
              <div className="row">
                <button
                  className="listen"
                  aria-label={(running ? "Stop " : "Play ") + label}
                  title={(running ? "Stop " : "Play ") + label}
                  disabled={!s}
                  onClick={() => toggleLayer(l)}
                >
                  {running ? (
                    <Square size={14} fill="currentColor" />
                  ) : (
                    <Play size={16} fill="currentColor" />
                  )}
                </button>
                <div className="grow">
                  <strong>{label}</strong>
                  <small className="block">
                    {remaining[l.id] === 0
                      ? "Timer ended"
                      : stopped.includes(l.id)
                        ? "Stopped"
                        : l.mute
                          ? "Muted"
                          : s?.event
                            ? l.min + "–" + l.max + "s gap"
                            : "Loop"}{" "}
                    {remaining[l.id] > 0 && "· " + remaining[l.id] + "s left"}
                  </small>
                </div>
                {s && (
                  <button
                    className="accent"
                    aria-label={
                      (previewId === l.id ? "Stop preview " : "Preview ") +
                      label
                    }
                    title="Listen to this sound on its own"
                    onClick={() =>
                      previewId === l.id
                        ? player.stopPreview()
                        : void player.listen(l.id, l.soundId)
                    }
                  >
                    {previewId === l.id ? (
                      <Square size={14} />
                    ) : (
                      <Play size={15} />
                    )}
                    {previewId === l.id
                      ? previewLoading
                        ? "Cancel"
                        : "Stop"
                      : "Preview"}
                  </button>
                )}
                {s && (
                  <button
                    aria-label={"Edit " + label}
                    title="Edit effects and timer"
                    onClick={() => show(l.id)}
                  >
                    <SlidersHorizontal size={18} />
                  </button>
                )}
                <button
                  aria-label={"Remove " + label}
                  title={"Remove " + label}
                  onClick={() => remove(l.id)}
                >
                  <X size={19} />
                </button>
              </div>
              <div className="row">
                <button
                  aria-label={(l.mute ? "Unmute " : "Mute ") + label}
                  onClick={() => change(l.id, { mute: !l.mute })}
                >
                  {muted ? <VolumeX size={19} /> : <Volume2 size={19} />}
                </button>
                <Slider
                  aria-label={label + " volume"}
                  aria-valuetext={l.level + "%"}
                  value={l.level}
                  onChange={(e) => change(l.id, { level: +e.target.value })}
                />
                <output>{l.level}%</output>
              </div>
              {previewError === l.id && (
                <small role="alert">Preview unavailable. Try again.</small>
              )}
              {errors[l.id] && (
                <div className="row between danger">
                  {errors[l.id]}
                  <button onClick={() => retry(l.id)}>Retry</button>
                </div>
              )}
            </article>
          );
        })}
      </div>
      {modal === "add" && (
        <Dialog title="Add sound" close={close}>
          <Picker close={close} />
        </Dialog>
      )}
      {link && <Share link={link} close={close} />}
      {selected && <LayerEdit value={selected} close={close} />}
      {(modal === "save" || modal === "rename") && (
        <Dialog
          title={modal === "rename" ? "Rename mix" : "Save your mix"}
          close={close}
        >
          <form
            className="stack"
            onSubmit={(e) => {
              e.preventDefault();
              if (!name.trim() || processing) return;
              const m = { ...get().mix, name: name.trim(), photo };
              if (modal === "save") {
                const id = savedId || crypto.randomUUID();
                edit(m, id);
                void saveMix(m, id);
              } else edit(m);
              close();
            }}
          >
            <label className="field">
              Mix name
              <input
                aria-label="Mix name"
                onFocus={(e) => e.target.select()}
                value={name}
                maxLength={90}
                onChange={(e) => rename(e.target.value)}
              />
            </label>
            <fieldset disabled={processing} style={{ minWidth: 0 }}>
              <MixPhoto
                art={mix.art}
                photo={photo}
                change={changePhoto}
                wait={waitForPhoto}
              />
            </fieldset>
            <button disabled={!name.trim() || processing} className="solid">
              {modal === "rename"
                ? "Done"
                : savedId
                  ? "Update mix"
                  : "Save mix"}
            </button>
          </form>
          {modal === "save" && savedId && (
            <button
              disabled={!name.trim() || processing}
              onClick={() => {
                const m = { ...get().mix, name: name.trim(), photo },
                  id = crypto.randomUUID();
                edit(m, id);
                void saveMix(m, id);
                close();
              }}
            >
              Save as new
            </button>
          )}
        </Dialog>
      )}
    </div>
  );
}
