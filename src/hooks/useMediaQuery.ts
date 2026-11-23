import { useSyncExternalStore } from "react";

/**
 * Subscribes to a CSS media query. Returns `null` on the server and during
 * hydration (the answer is unknown there), then the real match — so callers
 * can render nothing for that one frame instead of flashing the wrong layout.
 */
export function useMediaQuery(query: string): boolean | null {
  return useSyncExternalStore(
    (onChange) => {
      const mql = window.matchMedia(query);
      mql.addEventListener("change", onChange);
      return () => mql.removeEventListener("change", onChange);
    },
    () => window.matchMedia(query).matches,
    () => null,
  );
}
