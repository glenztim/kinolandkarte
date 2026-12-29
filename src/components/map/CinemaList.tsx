"use client";

import { useCallback, useEffect, useState } from "react";
import { List, type ListImperativeAPI, type RowComponentProps } from "react-window";
import { PillScrollbar } from "@/components/map/PillScrollbar";
import { CinemaListItem } from "@/components/map/CinemaListItem";
import type { CinemaMapPin } from "@/types/cinema";

interface CinemaListRow {
  cinema: CinemaMapPin;
  distanceKm: number | null;
}

interface CinemaListProps {
  cinemas: CinemaListRow[];
  selectedCinemaId: string | null;
  onSelectCinema: (id: string) => void;
  /** A new value scrolls back to the top (e.g. the map was moved). */
  scrollResetKey: unknown;
}

/**
 * Fixed pixel row height matching `CinemaListItem`'s content (name, city/
 * distance, a reserved-height tags slot) plus a small gap. `react-window`
 * positions rows by `index * rowHeight`, so this has to be a single constant
 * that covers every row rather than each item's natural height.
 */
const ROW_HEIGHT = 88;

interface RowProps {
  rows: CinemaListRow[];
  selectedCinemaId: string | null;
  onSelectCinema: (id: string) => void;
}

/**
 * react-window row renderer. Defined at module level (not inline in
 * `CinemaList`) so its identity is stable; an inline component would remount
 * every visible row on each parent render.
 *
 * `style` carries the absolute `top`/`height` react-window computes from
 * `ROW_HEIGHT` and must be applied unchanged. The `pb-1` gap lives inside
 * that box, because rows can't have margins between them. Selection is
 * derived per row from `selectedCinemaId`, so only the affected rows
 * change their output when the selection moves.
 */
function Row({
  index,
  style,
  ariaAttributes,
  rows,
  selectedCinemaId,
  onSelectCinema,
}: RowComponentProps<RowProps>) {
  const { cinema, distanceKm } = rows[index];
  return (
    <div style={style} {...ariaAttributes} className="pb-1">
      <CinemaListItem
        cinema={cinema}
        distanceKm={distanceKm}
        isSelected={cinema.id === selectedCinemaId}
        onSelect={onSelectCinema}
      />
    </div>
  );
}

/**
 * Virtualized replacement for a plain `<ul>` of `CinemaListItem`s — with up
 * to ~1,800 unfiltered cinemas, mounting every row at once is the dominant
 * cost of opening the list. Only the rows currently in (or near) view are
 * ever in the DOM.
 */
export function CinemaList({
  cinemas,
  selectedCinemaId,
  onSelectCinema,
  scrollResetKey,
}: CinemaListProps) {
  // The scroller element, for the Firefox-only pill scrollbar (see globals.css).
  const [scroller, setScroller] = useState<HTMLElement | null>(null);
  /**
   * Captures react-window's scroll container once it mounts. The element goes
   * into state rather than a ref so `PillScrollbar` re-renders and attaches
   * its listeners when the element appears, and detaches when it goes
   * (`api` is `null` on unmount). Memoised, so react-window doesn't see a new
   * ref callback on every render and re-run it.
   */
  const listRef = useCallback(
    (api: ListImperativeAPI | null) => setScroller(api?.element ?? null),
    [],
  );

  useEffect(() => {
    scroller?.scrollTo({ top: 0 });
  }, [scroller, scrollResetKey]);

  return (
    <div className="pill-scroll-wrap relative h-full w-full">
      <List
        listRef={listRef}
        className="pill-scroll-host"
        rowCount={cinemas.length}
        rowHeight={ROW_HEIGHT}
        rowComponent={Row}
        rowProps={{ rows: cinemas, selectedCinemaId, onSelectCinema }}
        style={{ height: "100%", width: "100%" }}
      />
      <PillScrollbar element={scroller} contentKey={cinemas.length} />
    </div>
  );
}
