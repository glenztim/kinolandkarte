import { haversineKm, type Coordinates } from "./distance.ts";
import { applyListSort, type ListSortMode } from "./listSort.ts";
import { filterByBounds, type MapBounds } from "./mapBounds.ts";

/** Whether the list starts out restricted to the visible map area. */
export const LIST_FOLLOWS_MAP_DEFAULT = true;

interface ListedCinema {
  id: string;
  name: string;
  latitude: number;
  longitude: number;
  kino_score: number | null;
}

export interface CinemaListRow<T> {
  cinema: T;
  distanceKm: number | null;
}

interface BuildCinemaListInput<T> {
  /** Already narrowed by the search text and filter pills. */
  cinemas: T[];
  /** Visible map area to restrict to; null lists every cinema. */
  bounds: MapBounds | null;
  /** Where distances are measured from; null while the map isn't ready. */
  referencePoint: Coordinates | null;
  sortMode: ListSortMode;
  /** Shown first, whether or not it is inside `bounds`. */
  selected: T | null;
}

/**
 * The rows of the cinema list. `count` is the number of cinemas in scope (the
 * one in the heading); it can be one less than `rows` when the selected cinema
 * is pinned from outside the visible area.
 */
export function buildCinemaList<T extends ListedCinema>({
  cinemas,
  bounds,
  referencePoint,
  sortMode,
  selected,
}: BuildCinemaListInput<T>): { rows: CinemaListRow<T>[]; count: number } {
  const scoped = bounds ? filterByBounds(cinemas, bounds, (cinema) => cinema) : cinemas;

  const toRow = (cinema: T): CinemaListRow<T> => ({
    cinema,
    distanceKm: referencePoint ? haversineKm(referencePoint, cinema) : null,
  });

  // Nearest first (A–Z load order without a reference point) is the "distance"
  // mode; the other modes re-order it.
  const ordered = scoped.map(toRow);
  if (referencePoint) ordered.sort((a, b) => a.distanceKm! - b.distanceKm!);
  const rows = applyListSort(ordered, sortMode);

  return {
    rows: selected
      ? [toRow(selected), ...rows.filter((row) => row.cinema.id !== selected.id)]
      : rows,
    count: scoped.length,
  };
}
