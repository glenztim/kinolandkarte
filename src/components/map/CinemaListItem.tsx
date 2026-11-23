"use client";

import { Star } from "lucide-react";
import { cn } from "@/lib/utils";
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
          {cinema.google_rating !== null && (
            <span className="mt-0.5 flex shrink-0 items-center gap-0.5 text-xs text-muted-foreground">
              <Star className="size-3 fill-primary text-primary" />
              {cinema.google_rating.toFixed(1)}
            </span>
          )}
        </div>
        <div className="flex items-center justify-between gap-2 text-xs text-muted-foreground">
          <span className="truncate">{cinema.city ?? "—"}</span>
          {distanceKm !== null && (
            <span className="shrink-0">{distanceKm.toFixed(1)} km</span>
          )}
        </div>
        {/* Fixed-height slot regardless of whether there are tags to show —
            keeps every row the same height, which the virtualized list
            above relies on for its fixed row-size math. */}
        <div className="mt-1.5 min-h-[22px]">
          <SignatureFeatureTags cinema={cinema} />
        </div>
      </button>
    </div>
  );
}
