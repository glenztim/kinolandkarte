import { compareByScoreDesc } from "./cinemaScore.ts";

/**
 * How the cinema list is ordered.
 * - distance: nearest first (the default). Without a reference point or area
 *   there is nothing to measure from, so the list stays in its A–Z load order.
 * - score: Kinokarte-Score descending, unscored cinemas last.
 * - az / za: by name.
 */
export type ListSortMode = "distance" | "score" | "az" | "za";

export const DEFAULT_LIST_SORT: ListSortMode = "distance";

export const LIST_SORT_OPTIONS: readonly { value: ListSortMode; label: string }[] = [
  { value: "distance", label: "Distanz zum Punkt" },
  { value: "score", label: "Kinokarte-Score" },
  { value: "az", label: "A bis Z" },
  { value: "za", label: "Z bis A" },
];

interface SortableEntry {
  cinema: { name: string; kino_score: number | null };
}

const compareNames = (a: string, b: string) => a.localeCompare(b, "de");

/**
 * Re-orders list entries for the chosen mode and returns the same array.
 *
 * Expects entries in the default order already (nearest first, or A–Z when
 * there is no reference point). "distance" therefore leaves them alone, and
 * "score" relies on `Array.prototype.sort` being stable so that equal scores
 * (and all unscored cinemas) keep that order.
 */
export function applyListSort<T extends SortableEntry>(entries: T[], mode: ListSortMode): T[] {
  switch (mode) {
    case "score":
      return entries.sort((a, b) => compareByScoreDesc(a.cinema.kino_score, b.cinema.kino_score));
    case "az":
      return entries.sort((a, b) => compareNames(a.cinema.name, b.cinema.name));
    case "za":
      return entries.sort((a, b) => compareNames(b.cinema.name, a.cinema.name));
    case "distance":
      return entries;
  }
}
