"use client";

import { useState } from "react";
import { Badge } from "@/components/ui/badge";
import { SIGNATURE_PILL_TAGS } from "@/lib/featureDescriptions";
import { POPULAR_CITIES, type PopularCity } from "@/lib/popularCities";
import { ExpandedFilterPanel } from "@/components/map/ExpandedFilterPanel";

interface FilterPillsRowProps {
  activeSignatureTags: string[];
  onToggleSignatureTag: (tag: string) => void;
  activePracticalKeys: string[];
  onTogglePracticalKey: (key: string) => void;
  activeCityName: string | null;
  onSelectCity: (city: PopularCity) => void;
  /** Fired when "Alle Merkmale anzeigen" is opened (mobile grows the sheet). */
  onExpand?: () => void;
}

/**
 * A `Badge` that behaves like a toggle button. Used for both the signature
 * format pills and the city pills, which differ only in their inactive
 * variant (outline vs. secondary), so the two rows read as separate groups.
 *
 * Exists because `Badge` renders a non-interactive element: this adds
 * `role="button"`, tab focus and Enter/Space activation so the pills are
 * keyboard-accessible. `preventDefault` on Space stops the page from
 * scrolling.
 *
 * It doesn't set `aria-pressed`, so assistive tech hears the active state
 * only through the visual variant.
 */
function PillButton({
  active,
  variant,
  onClick,
  children,
}: {
  active: boolean;
  variant: "signature" | "city";
  onClick: () => void;
  children: React.ReactNode;
}) {
  return (
    <Badge
      variant={active ? "default" : variant === "city" ? "secondary" : "outline"}
      role="button"
      tabIndex={0}
      onClick={onClick}
      onKeyDown={(event) => {
        if (event.key === "Enter" || event.key === " ") {
          event.preventDefault();
          onClick();
        }
      }}
      className="cursor-pointer select-none"
    >
      {children}
    </Badge>
  );
}

/**
 * The search/filter header: signature format pills (collapsed) or the full
 * "Alle Merkmale" panel (expanded) — both grow this same header in place —
 * a divider, then the visually distinct city pill row. "Alle Merkmale
 * anzeigen" is a plain text link, not a pill, so it doesn't read as a 7th
 * filter option.
 */
export function FilterPillsRow({
  activeSignatureTags,
  onToggleSignatureTag,
  activePracticalKeys,
  onTogglePracticalKey,
  activeCityName,
  onSelectCity,
  onExpand,
}: FilterPillsRowProps) {
  const [isExpanded, setIsExpanded] = useState(false);

  return (
    <div className="flex flex-col gap-2">
      {isExpanded ? (
        <ExpandedFilterPanel
          activeSignatureTags={activeSignatureTags}
          onToggleSignatureTag={onToggleSignatureTag}
          activePracticalKeys={activePracticalKeys}
          onTogglePracticalKey={onTogglePracticalKey}
          onClose={() => setIsExpanded(false)}
        />
      ) : (
        <div className="flex flex-wrap items-center gap-1.5">
          {SIGNATURE_PILL_TAGS.map((tag) => (
            <PillButton
              key={tag}
              variant="signature"
              active={activeSignatureTags.includes(tag)}
              onClick={() => onToggleSignatureTag(tag)}
            >
              {tag}
            </PillButton>
          ))}

          <button
            type="button"
            onClick={() => {
              setIsExpanded(true);
              onExpand?.();
            }}
            className="ml-1 text-xs text-primary underline-offset-4 hover:underline"
          >
            Alle Merkmale anzeigen
          </button>
        </div>
      )}

      <hr className="border-t border-white/10" />

      <div className="flex flex-wrap gap-1.5">
        {POPULAR_CITIES.map((city) => (
          <PillButton
            key={city.name}
            variant="city"
            active={activeCityName === city.name}
            onClick={() => onSelectCity(city)}
          >
            {city.name}
          </PillButton>
        ))}
      </div>
    </div>
  );
}
