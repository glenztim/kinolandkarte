"use client";

import { FilterPill } from "@/components/map/FilterPill";
import { FEATURE_META } from "@/lib/cinemaFeatures";
import { getFeatureDescription } from "@/lib/featureDescriptions";
import type { ExtraFilterOptions } from "@/lib/filterOptions";

interface ExpandedFilterPanelProps {
  options: ExtraFilterOptions;
  activeSignatureTags: string[];
  onToggleSignatureTag: (tag: string) => void;
  activePracticalKeys: string[];
  onTogglePracticalKey: (key: string) => void;
  /** Rendered as the last item of the chip list (the "Weniger" toggle). */
  trailing?: React.ReactNode;
}

/**
 * The filters behind the "+ n weitere" toggle as one continuous chip list:
 * format/venue tags first, then the curated handful of decision-relevant
 * amenity/accessibility keys (with their icons). Which filters appear and in
 * what order is decided by `getExtraFilterOptions`; this only renders them.
 * Mixing all ~25 raw amenity keys in here would be as unscannable as putting
 * them in the quick-pill row.
 *
 * The top padding lives here, inside the `overflow-hidden` container of
 * `FilterPillsRow`, so the collapsed panel (0fr) leaves no gap. The collapse
 * animation and the toggle live in `FilterPillsRow`.
 */
export function ExpandedFilterPanel({
  options,
  activeSignatureTags,
  onToggleSignatureTag,
  activePracticalKeys,
  onTogglePracticalKey,
  trailing,
}: ExpandedFilterPanelProps) {
  return (
    <div className="flex flex-wrap gap-1.5 pt-1.5 pb-1">
      {options.tags.map((tag) => (
        <FilterPill
          key={tag}
          active={activeSignatureTags.includes(tag)}
          onClick={() => onToggleSignatureTag(tag)}
        >
          {getFeatureDescription(tag).label}
        </FilterPill>
      ))}

      {options.practicalKeys.map((key) => {
        const meta = FEATURE_META[key];
        const Icon = meta.icon;
        return (
          <FilterPill
            key={key}
            active={activePracticalKeys.includes(key)}
            onClick={() => onTogglePracticalKey(key)}
          >
            <Icon />
            {meta.label}
          </FilterPill>
        );
      })}

      {trailing}
    </div>
  );
}
