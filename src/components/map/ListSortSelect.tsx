"use client";

import { LIST_SORT_OPTIONS, type ListSortMode } from "@/lib/listSort";

interface ListSortSelectProps {
  value: ListSortMode;
  onChange: (mode: ListSortMode) => void;
}

/**
 * "Sortieren nach: [Distanz ▾]" next to the list heading. A native <select>:
 * keyboard and screen-reader support for free, and the OS picker on phones.
 * The root sets `color-scheme: dark`, so the opened menu is dark as well.
 */
import { ChevronDown } from "lucide-react";

export function ListSortSelect({ value, onChange }: ListSortSelectProps) {
  return (
    <label className="flex shrink-0 items-center gap-1.5 text-xs text-muted-foreground">
      Sortieren nach:
      <div className="relative">
        <select
          value={value}
          onChange={(event) => onChange(event.target.value as ListSortMode)}
          className="h-7 cursor-pointer appearance-none rounded-md border border-transparent bg-transparent py-0 pl-2 pr-6 text-xs font-medium text-foreground outline-none transition-colors hover:bg-accent/50 focus-visible:border-ring focus-visible:ring-2 focus-visible:ring-ring/25"
        >
          {LIST_SORT_OPTIONS.map((option) => (
            <option key={option.value} value={option.value}>
              {option.label}
            </option>
          ))}
        </select>
        <ChevronDown className="pointer-events-none absolute right-1.5 top-1/2 size-3.5 -translate-y-1/2 text-muted-foreground" />
      </div>
    </label>
  );
}
