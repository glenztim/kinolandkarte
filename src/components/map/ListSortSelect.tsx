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
export function ListSortSelect({ value, onChange }: ListSortSelectProps) {
  return (
    <label className="flex shrink-0 items-center gap-1.5 text-xs text-muted-foreground">
      Sortieren nach:
      <select
        value={value}
        onChange={(event) => onChange(event.target.value as ListSortMode)}
        className="h-7 cursor-pointer rounded-md border border-input bg-transparent px-1.5 text-xs text-foreground outline-none transition-colors focus-visible:border-ring focus-visible:ring-3 focus-visible:ring-ring/50 dark:bg-input/30"
      >
        {LIST_SORT_OPTIONS.map((option) => (
          <option key={option.value} value={option.value}>
            {option.label}
          </option>
        ))}
      </select>
    </label>
  );
}
