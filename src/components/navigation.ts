import { useSyncExternalStore } from "react";
import { usePathname } from "next/navigation";

// A tap can precede the router's history subscription on a fresh offline load.
// Read the current URL on subscribe too, so that first navigation isn't lost.
function subscribe(refresh: () => void) {
  window.addEventListener("popstate", refresh);
  window.addEventListener("lunethorn:navigate", refresh);
  return () => {
    window.removeEventListener("popstate", refresh);
    window.removeEventListener("lunethorn:navigate", refresh);
  };
}
export function useAppPath() {
  const initial = usePathname();
  const path = useSyncExternalStore(
    subscribe,
    () => location.pathname,
    () => initial,
  );
  return path.replace(/\/$|\.html$/, "") || "/";
}
export function go(path: string, replace = false) {
  if (location.pathname !== path || replace) {
    if (replace) window.history.replaceState(null, "", path);
    else window.history.pushState(null, "", path);
    window.dispatchEvent(new Event("lunethorn:navigate"));
  }
  window.scrollTo(0, 0);
}
