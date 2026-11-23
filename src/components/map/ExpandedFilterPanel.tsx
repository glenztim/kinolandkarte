"use client";

import { Badge } from "@/components/ui/badge";
import { FEATURE_DESCRIPTIONS } from "@/lib/featureDescriptions";
import { FEATURE_META, PRACTICAL_FILTER_KEYS } from "@/lib/cinemaFeatures";

interface ExpandedFilterPanelProps {
  activeSignatureTags: string[];
  onToggleSignatureTag: (tag: string) => void;
  activePracticalKeys: string[];
  onTogglePracticalKey: (key: string) => void;
  onClose: () => void;
}

const ALL_SIGNATURE_TAGS = Object.keys(FEATURE_DESCRIPTIONS);

/**
 * Full multiselect filter panel — rendered in place of the signature pill
 * row inside `FilterPillsRow` when expanded, so it grows the search header
 * itself rather than opening a separate card elsewhere in the layout.
 * Format tags ("Besondere Merkmale") and the curated handful of
 * decision-relevant amenity/accessibility keys ("Praktische Filter") are
 * kept under clearly separate headings — mixing all ~25 raw amenity keys in
 * here would be just as unscannable as putting them in the quick-pill row.
 */
export function ExpandedFilterPanel({
  activeSignatureTags,
  onToggleSignatureTag,
  activePracticalKeys,
  onTogglePracticalKey,
  onClose,
}: ExpandedFilterPanelProps) {
  return (
    <div className="flex flex-col gap-4">
      <div className="flex items-center justify-between">
        <h2 className="text-sm font-semibold text-foreground">Alle Merkmale</h2>
        <button
          type="button"
          onClick={onClose}
          className="text-xs text-primary underline-offset-4 hover:underline"
        >
          Weniger anzeigen
        </button>
      </div>

      <div className="flex flex-col gap-2">
        <h3 className="text-xs font-semibold text-muted-foreground uppercase">
          Besondere Merkmale
        </h3>
        <div className="flex flex-wrap gap-1.5">
          {ALL_SIGNATURE_TAGS.map((tag) => (
            <Badge
              key={tag}
              variant={activeSignatureTags.includes(tag) ? "default" : "outline"}
              role="button"
              tabIndex={0}
              onClick={() => onToggleSignatureTag(tag)}
              onKeyDown={(event) => {
                if (event.key === "Enter" || event.key === " ") {
                  event.preventDefault();
                  onToggleSignatureTag(tag);
                }
              }}
              className="cursor-pointer select-none"
            >
              {FEATURE_DESCRIPTIONS[tag].label}
            </Badge>
          ))}
        </div>
      </div>

      <div className="flex flex-col gap-2">
        <h3 className="text-xs font-semibold text-muted-foreground uppercase">
          Praktische Filter
        </h3>
        <div className="flex flex-wrap gap-1.5">
          {PRACTICAL_FILTER_KEYS.map((key) => {
            const meta = FEATURE_META[key];
            const Icon = meta.icon;
            return (
              <Badge
                key={key}
                variant={activePracticalKeys.includes(key) ? "default" : "outline"}
                role="button"
                tabIndex={0}
                onClick={() => onTogglePracticalKey(key)}
                onKeyDown={(event) => {
                  if (event.key === "Enter" || event.key === " ") {
                    event.preventDefault();
                    onTogglePracticalKey(key);
                  }
                }}
                className="cursor-pointer select-none"
              >
                <Icon />
                {meta.label}
              </Badge>
            );
          })}
        </div>
      </div>
    </div>
  );
}
