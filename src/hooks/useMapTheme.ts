import { useLayoutEffect, useState, useSyncExternalStore } from "react";
import {
  DEFAULT_MAP_THEME,
  MAP_THEMES,
  type MapTheme,
  type UiTheme,
} from "@/lib/mapThemes";

/**
 * Survives client-side navigation, but not a reload. Deliberately not in
 * localStorage: the privacy page states that the site doesn't use it.
 */
let rememberedTheme: MapTheme = DEFAULT_MAP_THEME;

/**
 * The chosen map style. While the calling component is mounted, the matching UI
 * palette is applied to <html>; it is removed again on unmount, so the other
 * pages stay dark.
 */
export function useMapTheme() {
  const [theme, setTheme] = useState<MapTheme>(rememberedTheme);

  useLayoutEffect(() => {
    rememberedTheme = theme;
    document.documentElement.dataset.theme = MAP_THEMES[theme].uiTheme;
    return () => {
      delete document.documentElement.dataset.theme;
    };
  }, [theme]);

  return [theme, setTheme] as const;
}

function subscribeToUiTheme(onChange: () => void) {
  const observer = new MutationObserver(onChange);
  observer.observe(document.documentElement, { attributeFilter: ["data-theme"] });
  return () => observer.disconnect();
}

/**
 * The palette currently applied to <html>. For code that reads CSS variables
 * from JavaScript and has to re-render once they have changed.
 */
export function useAppliedUiTheme(): UiTheme {
  return useSyncExternalStore(
    subscribeToUiTheme,
    () => (document.documentElement.dataset.theme === "light" ? "light" : "dark"),
    () => "dark",
  );
}
