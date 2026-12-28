"use client";
import { useEffect, useState } from "react";
import {
  House,
  SlidersHorizontal,
  Library as LibraryIcon,
  UserRound,
  WifiOff,
} from "lucide-react";
import { checkDownloads } from "../offline/downloads";
import { checkOffline } from "../offline/check";
import { go, useAppPath } from "./navigation";
import { Studio } from "../features/studio/Studio";
import "../features/studio/studio.css";
import { Footer } from "./Footer";
import { Player } from "./Player";
import { useStudio, restore, set, undo, notify } from "../stores/studio";
import { Library, Shared } from "../features/Library";
import { Account } from "../features/Account";
import { boot, sync } from "../stores/sync";
import { useLibrary, favorite, lib } from "../stores/library";
import { takeResume } from "../features/accountAction";
import { Home, Relax } from "../features/Home";
import "../features/home.css";
import { refreshCatalog, useCollection } from "../stores/collection";
import { Admin } from "../features/Admin";
const destinations = [
  ["/", "Home", House],
  ["/studio", "Studio", SlidersHorizontal],
  ["/library", "My Library", LibraryIcon],
  ["/profile", "Profile", UserRound],
] as const;
export default function App() {
  const path = useAppPath();
  useCollection();
  const studio = useStudio(),
    library = useLibrary();
  const [cache, cacheState] = useState("Checking files…");
  const [offline, setOffline] = useState(false);
  useEffect(() => {
    set({ notice: "" });
    const action = takeResume("favorite");
    if (action?.kind === "favorite" && action.from === path) {
      if (!lib().data.favorites.includes(action.id)) favorite(action.id);
      notify(action.name + " is in your favorites.");
    }
  }, [path]);
  useEffect(() => {
    const refresh = () => {
      setOffline(!navigator.onLine);
      document.body.classList.toggle("hidden-page", document.hidden);
    };
    const sessionChanged = (e: StorageEvent) => {
      if (e.key === "lt:owner" || e.key === "lt:session") location.reload();
    };
    window.addEventListener("storage", sessionChanged);
    restore();
    void boot();
    refresh();
    void checkOffline(cacheState);
    void refreshCatalog()
      .then(checkDownloads)
      .catch(() => {});
    const refreshSync = () => {
      if (navigator.onLine && !document.hidden) void sync();
    };
    window.addEventListener("focus", refreshSync);
    window.addEventListener("online", refreshSync);
    const events = ["online", "offline", "visibilitychange"];
    events.forEach((e) => window.addEventListener(e, refresh));
    return () => {
      window.removeEventListener("storage", sessionChanged);
      window.removeEventListener("focus", refreshSync);
      window.removeEventListener("online", refreshSync);
      events.forEach((e) => window.removeEventListener(e, refresh));
    };
  }, []);
  return (
    <div
      className={library.data.reduced ? "app reduced" : "app"}
      data-page={path}
    >
      <header className="top">
        <div className="wrap flex items-center justify-between">
          <button className="logo" onClick={() => go("/")}>
            <span className="crest" aria-hidden="true" />
            Lunethorn
          </button>
          <nav>
            {destinations.map(([url, label, Icon]) => (
              <a
                key={url}
                href={url}
                aria-current={path === url ? "page" : undefined}
                onClick={(e) => {
                  e.preventDefault();
                  go(url);
                }}
              >
                <Icon size={19} />
                {label}
              </a>
            ))}
          </nav>
          {offline && (
            <span className="row">
              <WifiOff size={16} /> Offline
            </span>
          )}
        </div>
      </header>
      <main className="wrap content">
        {path === "/admin" ? (
          <Admin />
        ) : path === "/" ? (
          <Home />
        ) : path === "/profile" ? (
          <Account cache={cache} />
        ) : path === "/library" ? (
          <Library />
        ) : path === "/mix" ? (
          <Shared />
        ) : path === "/studio" ? (
          <Studio />
        ) : (
          <h1>
            {destinations.find(([url]) => url === path)?.[1] || "Lunethorn"}
          </h1>
        )}
      </main>
      {path === "/" && <Footer />}
      {studio.immersive && <Relax />}
      {path !== "/admin" &&
        (path === "/studio" ||
          (studio.mix.layers.length > 0 &&
            (studio.playing ||
              studio.previous ||
              library.recent.length > 0))) && (
          <Player studio={path === "/studio"} />
        )}
      {(studio.notice || Object.keys(studio.errors).length > 0) && (
        <div className="toast" role="status">
          {studio.notice ||
            studio.errors.player ||
            "Some sounds are unavailable. Check Studio."}
          {studio.undoClear && studio.notice && studio.previous && (
            <button className="accent" onClick={undo}>
              Undo
            </button>
          )}
        </div>
      )}
    </div>
  );
}
