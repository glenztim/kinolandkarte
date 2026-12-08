"use client";

import { useEffect, useId, useRef, useState } from "react";
import Image from "next/image";
import { ChevronLeft, ChevronRight, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { CinemaImageCredit } from "@/components/map/CinemaImageCredit";
import { IMAGE_VARIANT, getImageUrl } from "@/lib/imageUrl";
import { BLUR_DATA_URL } from "@/lib/imagePlaceholder";
import type { CinemaImage } from "@/types/cinema";

/** Horizontal finger travel (px) that counts as a swipe rather than a tap. */
const SWIPE_THRESHOLD = 50;

interface ImageLightboxProps {
  images: CinemaImage[];
  /** Index of the image shown first. Read once, when the lightbox mounts. */
  startIndex: number;
  /** Cinema name: dialog title and alt text. */
  title: string;
  /** Called after the dialog has closed (Esc, backdrop, X button). */
  onClose: () => void;
}

/**
 * Full-size photo viewer built on the native `<dialog>` element.
 *
 * The parent mounts this only while the viewer is open (`{open && <ImageLightbox …/>}`),
 * so there is no "open" prop to keep in sync: mounting opens the dialog,
 * and every way of closing it ends in the dialog's `close` event, which
 * calls `onClose` so the parent unmounts it.
 *
 * What `showModal()` already does for us: top layer rendering (above all
 * z-indexes, unaffected by parent `overflow`/`transform`), a focus trap,
 * making the rest of the page inert, `Esc` to close, the `::backdrop`, and
 * initial focus on the first focusable element (the X button).
 * What we add: backdrop click, X button, arrow keys, swipe, counter.
 */
export function ImageLightbox({ images, startIndex, title, onClose }: ImageLightboxProps) {
  const dialogRef = useRef<HTMLDialogElement>(null);
  const titleId = useId();
  const [index, setIndex] = useState(startIndex);
  // Images whose large (1600 px) file failed to load; they use the 800 px file instead.
  const [downgradedIds, setDowngradedIds] = useState<ReadonlySet<string>>(new Set());
  const touchStartX = useRef<number | null>(null);

  const count = images.length;
  const current = images[index];

  // Open the dialog as modal once, on mount. `open` guard: React Strict Mode
  // runs effects twice in development, and showModal() on an open dialog
  // would throw in older browsers.
  useEffect(() => {
    const dialog = dialogRef.current;
    if (dialog && !dialog.open) dialog.showModal();
  }, []);

  // Wraps around, so "next" on the last image shows the first.
  const goTo = (delta: number) => setIndex((i) => (i + delta + count) % count);

  const handleKeyDown = (event: React.KeyboardEvent<HTMLDialogElement>) => {
    // Esc is handled here instead of relying on the dialog's native close:
    // on mobile the non-dismissible Vaul drawer (MobileSheet) sits underneath
    // and calls preventDefault() on every Esc keydown, which cancels the
    // native close. This also covers narrow desktop windows (< 768 px).
    if (event.key === "Escape") {
      event.preventDefault();
      dialogRef.current?.close();
      return;
    }
    if (count < 2) return;
    if (event.key === "ArrowLeft") goTo(-1);
    else if (event.key === "ArrowRight") goTo(1);
  };

  // The <dialog> fills the whole viewport and is transparent; the visible
  // panel is a child. A click whose target is the dialog itself therefore
  // landed outside the panel, on the dimmed area.
  const handleBackdropClick = (event: React.MouseEvent<HTMLDialogElement>) => {
    if (event.target === event.currentTarget) dialogRef.current?.close();
  };

  const handleTouchEnd = (event: React.TouchEvent) => {
    const startX = touchStartX.current;
    touchStartX.current = null;
    if (startX === null || count < 2) return;
    const deltaX = event.changedTouches[0].clientX - startX;
    if (Math.abs(deltaX) >= SWIPE_THRESHOLD) goTo(deltaX < 0 ? 1 : -1);
  };

  const src = getImageUrl(
    current.storage_key,
    downgradedIds.has(current.id) ? IMAGE_VARIANT.panel : IMAGE_VARIANT.lightbox,
  );

  return (
    <dialog
      ref={dialogRef}
      aria-labelledby={titleId}
      onClose={onClose}
      onClick={handleBackdropClick}
      onKeyDown={handleKeyDown}
      // `open:flex` (not plain `flex`) so a dialog that isn't open yet stays display:none.
      className="m-0 h-dvh max-h-none w-screen max-w-none items-center justify-center border-0 bg-transparent p-0 text-foreground backdrop:bg-black/80 backdrop:backdrop-blur-sm open:flex open:animate-in open:fade-in motion-reduce:animate-none"
    >
      <div className="flex h-[calc(100dvh-1rem)] w-[calc(100vw-1rem)] flex-col overflow-hidden rounded-xl border border-white/10 bg-card/95 shadow-2xl md:h-[60vh] md:w-[60vw]">
        <div className="flex shrink-0 items-center gap-3 border-b border-white/10 px-4 py-2">
          <h2 id={titleId} className="min-w-0 flex-1 truncate text-sm font-semibold">
            {title}
          </h2>
          {count > 1 && (
            // role=status is a polite live region: screen readers announce "2 / 3" on change.
            <p role="status" className="shrink-0 text-xs text-muted-foreground tabular-nums">
              {index + 1} / {count}
            </p>
          )}
          <Button
            variant="ghost"
            size="icon"
            onClick={() => dialogRef.current?.close()}
            aria-label="Bildansicht schließen"
          >
            <X />
          </Button>
        </div>

        {/* `touch-pan-y`: vertical scrolling stays with the browser, so the
            horizontal swipe is ours and doesn't trigger browser back-navigation. */}
        <div
          className="relative min-h-0 flex-1 touch-pan-y bg-black/40"
          onTouchStart={(event) => {
            touchStartX.current = event.touches[0].clientX;
          }}
          onTouchEnd={handleTouchEnd}
        >
          {/* The photo sits in an absolutely positioned, centred box. `key` remounts it per
              photo (and per size step), so the old one never lingers while the next loads.
              Files are served as they are (`unoptimized`: already resized WebP in the bucket).
              Eager, not lazy: the user just asked for this photo.
              - normal photos fill the box (`object-contain`, never cropped);
              - `low_res` photos (original under 1000 px) are shown at their natural size and
                only ever scaled DOWN to fit, never stretched. width/height come from the DB, so
                the box has the right aspect ratio before the file arrives. */}
          {src && (
            <div className="absolute inset-0 flex items-center justify-center">
              <Image
                key={src}
                src={src}
                alt={count > 1 ? `${title} (Foto ${index + 1} von ${count})` : title}
                width={current.width}
                height={current.height}
                unoptimized
                loading="eager"
                placeholder="blur"
                blurDataURL={current.blur_data_url ?? BLUR_DATA_URL}
                onError={() => {
                  // 1600 px file failed: step down to the 800 px file once. No further fallback.
                  if (!downgradedIds.has(current.id)) {
                    setDowngradedIds((previous) => new Set(previous).add(current.id));
                  }
                }}
                className={
                  current.low_res
                    ? "h-auto max-h-full w-auto max-w-full"
                    : "h-full w-full object-contain"
                }
              />
            </div>
          )}

          {count > 1 && (
            <>
              <Button
                variant="secondary"
                size="icon-lg"
                onClick={() => goTo(-1)}
                aria-label="Vorheriges Bild"
                className="absolute inset-y-0 left-2 my-auto rounded-full bg-black/50 text-white hover:bg-black/70"
              >
                <ChevronLeft />
              </Button>
              <Button
                variant="secondary"
                size="icon-lg"
                onClick={() => goTo(1)}
                aria-label="Nächstes Bild"
                className="absolute inset-y-0 right-2 my-auto rounded-full bg-black/50 text-white hover:bg-black/70"
              >
                <ChevronRight />
              </Button>
            </>
          )}
        </div>

        <CinemaImageCredit
          image={current}
          className="shrink-0 border-t border-white/10 px-4 py-2 text-xs text-muted-foreground"
        />
      </div>
    </dialog>
  );
}
