import { Box, Moon, Sun } from "lucide-react";
import { MAP_THEMES, MAP_THEME_ORDER, type MapTheme } from "@/lib/mapThemes";

const ICONS: Record<MapTheme, typeof Sun> = { light: Sun, dark: Moon, liberty: Box };

interface MapThemeToggleProps {
  value: MapTheme;
  onChange: (theme: MapTheme) => void;
}

/** Three-way map style switch. Native radios, so arrow keys work. */
export function MapThemeToggle({ value, onChange }: MapThemeToggleProps) {
  return (
    <fieldset className="flex gap-1 rounded-full border border-border bg-card/70 p-1 shadow-lg backdrop-blur-xl">
      <legend className="sr-only">Kartenstil</legend>
      {MAP_THEME_ORDER.map((theme) => {
        const Icon = ICONS[theme];
        const { label } = MAP_THEMES[theme];
        return (
          <label key={theme} title={label} className="cursor-pointer">
            <input
              type="radio"
              name="map-theme"
              value={theme}
              checked={value === theme}
              onChange={() => onChange(theme)}
              className="peer sr-only"
            />
            <span className="flex h-8 items-center gap-1.5 rounded-full px-3 text-sm font-medium text-muted-foreground transition-colors peer-checked:bg-primary peer-checked:text-primary-foreground peer-focus-visible:ring-3 peer-focus-visible:ring-ring/50 hover:text-foreground">
              <Icon className="size-4" aria-hidden />
              {/* Icon only on mobile; the label stays for screen readers. */}
              <span className="max-md:sr-only">{label}</span>
            </span>
          </label>
        );
      })}
    </fieldset>
  );
}
