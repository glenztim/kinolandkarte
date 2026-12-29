/**
 * The selectable map styles. Each one also picks the UI palette: the colors
 * live in globals.css, on `:root` (dark) and `:root[data-theme="light"]`.
 * Pin icons are the same in all of them.
 */
export type MapTheme = "light" | "dark" | "liberty";
export type UiTheme = "light" | "dark";

interface MapThemeConfig {
  /** Toggle label (German UI). */
  label: string;
  styleUrl: string;
  uiTheme: UiTheme;
  /** Tilt the camera on a selected cinema, to show the style's 3D buildings. */
  tilted: boolean;
}

export const MAP_THEMES: Record<MapTheme, MapThemeConfig> = {
  light: {
    label: "Hell",
    styleUrl: "https://tiles.openfreemap.org/styles/positron",
    uiTheme: "light",
    tilted: false,
  },
  dark: {
    label: "Dunkel",
    styleUrl: "https://tiles.openfreemap.org/styles/dark",
    uiTheme: "dark",
    tilted: false,
  },
  liberty: {
    label: "3D",
    styleUrl: "https://tiles.openfreemap.org/styles/liberty",
    uiTheme: "light",
    tilted: true,
  },
};

/** Order of the options in the toggle. */
export const MAP_THEME_ORDER: MapTheme[] = ["light", "dark", "liberty"];

export const DEFAULT_MAP_THEME: MapTheme = "dark";
