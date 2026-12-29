"use client";

import { useCallback, useEffect, useRef, useState } from "react";

const MIN_THUMB_PX = 32;

interface PillScrollbarProps {
  /** The scrolling element to mirror (react-window's outer div). */
  element: HTMLElement | null;
  /** Anything that changes the scrollable content height (e.g. row count). */
  contentKey: number;
}

/**
 * Pill-shaped scrollbar for engines whose native scrollbar can't be shaped
 * (Firefox). Mirrors `element`'s scroll position and is draggable. Hidden in
 * Chromium/WebKit via globals.css, which style their native bar instead.
 */
export function PillScrollbar({ element, contentKey }: PillScrollbarProps) {
  const trackRef = useRef<HTMLDivElement>(null);
  const [thumb, setThumb] = useState({ top: 0, height: 0, visible: false });

  /**
   * Re-derives thumb size and position from the scroller's live geometry.
   * The thumb is always computed from the real scroll position, never stored
   * independently, so it can't drift from the content.
   *
   * Size is proportional to the visible fraction of the content, floored at
   * `MIN_THUMB_PX` so it stays grabbable in a ~1,800-row list. Position maps
   * `scrollTop` over the scrollable range onto the track space left over
   * after the thumb.
   *
   * Edge cases:
   * - Content fits, within a 1 px tolerance for sub-pixel rounding: the
   *   thumb hides. The write is skipped if it is already hidden, so idle
   *   scroll and resize events don't re-render.
   * - Track not laid out yet (height 0): hidden until the next call.
   * - Element or track missing (mid-mount or unmount): no-op.
   */
  const update = useCallback(() => {
    const track = trackRef.current;
    if (!element || !track) return;
    const { scrollTop, scrollHeight, clientHeight } = element;
    const trackHeight = track.clientHeight;
    if (scrollHeight <= clientHeight + 1 || trackHeight === 0) {
      setThumb((current) => (current.visible ? { top: 0, height: 0, visible: false } : current));
      return;
    }
    const height = Math.max(MIN_THUMB_PX, (clientHeight / scrollHeight) * trackHeight);
    const top = (scrollTop / (scrollHeight - clientHeight)) * (trackHeight - height);
    setThumb({ top, height, visible: true });
  }, [element]);

  useEffect(() => {
    if (!element) return;
    element.addEventListener("scroll", update, { passive: true });
    const observer = new ResizeObserver(update);
    observer.observe(element);
    const frame = requestAnimationFrame(update);
    return () => {
      element.removeEventListener("scroll", update);
      observer.disconnect();
      cancelAnimationFrame(frame);
    };
  }, [element, update, contentKey]);

  /**
   * Thumb drag. Converts pointer travel on the track into scroll travel on
   * the content, using the ratio of the two ranges, and writes
   * `element.scrollTop` directly. The resulting scroll event calls `update`,
   * so the thumb follows the real position instead of the pointer.
   *
   * Uses a delta from the drag start (not absolute pointer position), so
   * grabbing the thumb anywhere doesn't make it jump. Pointer capture keeps
   * the drag alive when the cursor leaves the thin track; if capture fails,
   * the drag still works while the cursor stays on the thumb.
   * `stopPropagation` keeps the track's page-jump handler from also firing.
   *
   * Geometry is snapshotted at drag start, so content that changes length
   * mid-drag is only picked up by the next drag. Listeners are removed on
   * `pointerup` and `pointercancel`.
   */
  const onThumbPointerDown = (event: React.PointerEvent<HTMLDivElement>) => {
    if (!element || !trackRef.current) return;
    event.preventDefault();
    event.stopPropagation();
    const target = event.currentTarget;
    try {
      target.setPointerCapture(event.pointerId);
    } catch {
      // Not an active pointer; the drag still works while the cursor stays on the thumb.
    }
    const startY = event.clientY;
    const startScroll = element.scrollTop;
    const scrollRange = element.scrollHeight - element.clientHeight;
    const thumbRange = trackRef.current.clientHeight - thumb.height;

    const onMove = (move: PointerEvent) => {
      element.scrollTop = startScroll + ((move.clientY - startY) / thumbRange) * scrollRange;
    };
    const onUp = () => {
      target.removeEventListener("pointermove", onMove);
      target.removeEventListener("pointerup", onUp);
      target.removeEventListener("pointercancel", onUp);
    };
    target.addEventListener("pointermove", onMove);
    target.addEventListener("pointerup", onUp);
    target.addEventListener("pointercancel", onUp);
  };

  /**
   * Click on the empty track: page up or down by one viewport, smooth-scrolled,
   * matching native scrollbar behaviour. Direction comes from whether the
   * click is above or below the thumb's top edge.
   *
   * Clicks on the thumb itself are filtered out (`target !== currentTarget`)
   * as a second guard alongside the thumb's `stopPropagation`. Because thumb
   * clicks never get here, "at or below the top edge" always means the track
   * under the thumb.
   */
  const onTrackPointerDown = (event: React.PointerEvent<HTMLDivElement>) => {
    if (!element || event.target !== event.currentTarget) return;
    const rect = event.currentTarget.getBoundingClientRect();
    const direction = event.clientY < rect.top + thumb.top ? -1 : 1;
    element.scrollBy({ top: direction * element.clientHeight, behavior: "smooth" });
  };

  return (
    <div
      ref={trackRef}
      onPointerDown={onTrackPointerDown}
      aria-hidden
      className="pill-scrollbar absolute top-0 right-0 bottom-0 w-2.5 py-0.5"
      style={{ visibility: thumb.visible ? "visible" : "hidden" }}
    >
      <div
        onPointerDown={onThumbPointerDown}
        className="absolute inset-x-0.5 cursor-default touch-none rounded-full bg-foreground/25 transition-colors hover:bg-foreground/40 active:bg-foreground/50"
        style={{ top: thumb.top, height: thumb.height }}
      />
    </div>
  );
}
