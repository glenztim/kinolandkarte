"use client";

import { cn } from "@/lib/utils";
import { ScoreBadge } from "@/components/map/ScoreBadge";
import { SignatureFeatureTags } from "@/components/map/SignatureFeatureTags";
import type { CinemaMapPin } from "@/types/cinema";

interface CinemaListItemProps {
  cinema: CinemaMapPin;
  /** Already computed by the list's distance sort — never recomputed here. */
  distanceKm: number | null;
  isSelected: boolean;
  onSelect: (id: string) => void;
}

export function CinemaListItem({
  cinema,
  distanceKm,
  isSelected,
  onSelect,
}: CinemaListItemProps) {
  return (
    <div>
      <button
        type="button"
        onClick={() => onSelect(cinema.id)}
        aria-pressed={isSelected}
        className={cn(
          "w-full rounded-lg px-3 py-2 text-left transition-colors hover:bg-accent border",
          isSelected && "bg-accent",
        )}
      >
        <div className="flex items-start justify-between gap-2">
          <div className="min-w-0 flex-1 truncate text-sm font-semibold text-foreground">
            {cinema.name}
          </div>
          <ScoreBadge score={cinema.kino_score} className="mt-0.5" />
        </div>
        <div className="truncate text-xs text-muted-foreground">
          {cinema.city ?? "—"}
        </div>
        {/* Fixed-height slot regardless of whether there are tags to show —
            keeps every row the same height, which the virtualized list
            above relies on for its fixed row-size math. The distance sits at
            the right end of this bottom row. */}
        <div className="mt-1.5 flex min-h-[22px] items-center justify-between gap-2">
          <SignatureFeatureTags cinema={cinema} className="min-w-0" />
          {distanceKm !== null && (
            <span className="ml-auto shrink-0 text-xs text-muted-foreground">
              {distanceKm.toFixed(1)} km
            </span>
          )}
        </div>
      </button>
    </div>
  );
}
