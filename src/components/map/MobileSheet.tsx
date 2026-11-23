"use client";

import { useMemo } from "react";
import { Drawer } from "vaul";

export type SheetSnap = "peek" | "half" | "full";

const SNAP_ORDER: SheetSnap[] = ["peek", "half", "full"];

/** Visible height of the peek state: handle + search bar. */
export const SHEET_PEEK_HEIGHT = 84;
/** Handle row above the content (margins + bar). */
const HANDLE_ROW_HEIGHT = 24;
/** Strip of map left visible above the sheet at "full". */
const FULL_TOP_GAP = 56;
/** Minimum distance between neighbouring snap points on very short viewports. */
const MIN_SNAP_STEP = 80;

/**
 * Visible sheet height (px) for each snap, derived from the map area height.
 *
 * Exists so snap state can be stored as a name ("peek" | "half" | "full")
 * while the pixel values are recomputed on every resize or rotation. It is
 * exported because `MapExplorer` needs the same numbers to pad the map's
 * camera above the sheet.
 *
 * Edge cases:
 * - On very short viewports (landscape phones), `half` and `full` are pushed
 *   up to stay at least `MIN_SNAP_STEP` apart. The snaps stay distinct and
 *   draggable, even if `full` then exceeds the available height.
 * - `peek` is fixed (search bar only) and never scales.
 * - `availableHeight = 0` (not measured yet) still returns valid numbers;
 *   `MobileSheet` simply doesn't mount until it is measured.
 */
export function getSnapHeights(availableHeight: number): Record<SheetSnap, number> {
  const peek = SHEET_PEEK_HEIGHT;
  const half = Math.max(Math.round(availableHeight * 0.5), peek + MIN_SNAP_STEP);
  const full = Math.max(availableHeight - FULL_TOP_GAP, half + MIN_SNAP_STEP);
  return { peek, half, full };
}

interface MobileSheetProps {
  /** Height (px) of the map area the sheet slides over. */
  availableHeight: number;
  snap: SheetSnap;
  onSnapChange: (snap: SheetSnap) => void;
  children: React.ReactNode;
}

/**
 * Non-modal, non-dismissible Vaul drawer with three snap points. Non-modal
 * means no overlay and no scroll lock, so the map above stays interactive.
 * Snap state is kept as a name ("peek" | …) and mapped to px here, because
 * the px values change on resize/rotation while the name must not.
 */
export function MobileSheet({
  availableHeight,
  snap,
  onSnapChange,
  children,
}: MobileSheetProps) {
  const heights = useMemo(() => getSnapHeights(availableHeight), [availableHeight]);
  const snapPoints = useMemo(
    () => SNAP_ORDER.map((name) => `${heights[name]}px`),
    [heights],
  );

  // Not measured yet: mounting Vaul now would snap against a stale height.
  if (availableHeight === 0) return null;

  return (
    <Drawer.Root
      open
      modal={false}
      dismissible={false}
      handleOnly
      snapPoints={snapPoints}
      activeSnapPoint={snapPoints[SNAP_ORDER.indexOf(snap)]}
      setActiveSnapPoint={(point) => {
        const index = snapPoints.indexOf(String(point));
        if (index !== -1) onSnapChange(SNAP_ORDER[index]);
      }}
    >
      <Drawer.Portal>
        <Drawer.Content
          // Autofocusing the search field would pop the keyboard on load.
          onOpenAutoFocus={(event) => event.preventDefault()}
          aria-describedby={undefined}
          className="fixed inset-x-0 bottom-0 z-30 flex h-dvh flex-col rounded-t-2xl border border-b-0 border-white/10 bg-card/95 shadow-2xl outline-none backdrop-blur-xl"
        >
          <Drawer.Title className="sr-only">Kinos in Deutschland</Drawer.Title>
          <Drawer.Handle className="mt-3 mb-2 shrink-0" />
          {/* The drawer is viewport-tall; only its top `heights[snap]` px are
              on screen, so content is sized to that, not to the drawer. */}
          <div
            className="flex min-h-0 flex-col"
            style={{ height: heights[snap] - HANDLE_ROW_HEIGHT }}
          >
            {children}
          </div>
        </Drawer.Content>
      </Drawer.Portal>
    </Drawer.Root>
  );
}
