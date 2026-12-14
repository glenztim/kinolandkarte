"use client";

import { useEffect, useId, useRef, useState } from "react";
import { X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import { ImageCreditLine } from "@/components/map/CinemaImageCredit";
import type { ImageCreditEntry } from "@/lib/imageCredits";

interface ImageCreditsDialogProps {
  entries: ImageCreditEntry[];
  /** Entry to scroll to and highlight briefly (the ⓘ of a card); null = just open at the top. */
  focusKey: string | null;
  /** Called after the dialog has closed (Esc, backdrop, X button). */
  onClose: () => void;
}

const HIGHLIGHT_MS = 1800;

/**
 * "Bildnachweise": the credits of all pictures of one carousel, in a native
 * `<dialog>` (same pattern as ImageLightbox: the parent mounts it only while it
 * is open, every way of closing ends in the `close` event).
 *
 * `showModal()` gives the top layer (so it also sits above the mobile bottom
 * sheet), the focus trap, inert background, and initial focus on the first
 * focusable element (the X button). Added here: backdrop click, Esc (see
 * handleKeyDown) and the scroll-to-entry highlight. Focus returning to the
 * trigger is done by the parent, which knows the trigger.
 *
 * Layout: centred panel (max. 360 px) from `md` up; below that it is docked to
 * the bottom edge like a sheet. The dialog itself fills the viewport and is
 * transparent, the visible panel is its child.
 */
export function ImageCreditsDialog({ entries, focusKey, onClose }: ImageCreditsDialogProps) {
  const dialogRef = useRef<HTMLDialogElement>(null);
  const listRef = useRef<HTMLUListElement>(null);
  const titleId = useId();
  const [highlightKey, setHighlightKey] = useState<string | null>(focusKey);

  useEffect(() => {
    const dialog = dialogRef.current;
    // `open` guard: Strict Mode runs effects twice in development.
    if (dialog && !dialog.open) dialog.showModal();

    if (!focusKey) return;
    const target = Array.from(listRef.current?.children ?? []).find(
      (el) => (el as HTMLElement).dataset.creditKey === focusKey,
    );
    target?.scrollIntoView({ block: "center" });
    const timer = window.setTimeout(() => setHighlightKey(null), HIGHLIGHT_MS);
    return () => window.clearTimeout(timer);
  }, [focusKey]);

  const handleKeyDown = (event: React.KeyboardEvent<HTMLDialogElement>) => {
    // Esc by hand, not via the native close: on mobile the Vaul drawer under
    // us calls preventDefault() on every Esc keydown, which would cancel it
    // (same reason as in ImageLightbox).
    if (event.key === "Escape") {
      event.preventDefault();
      dialogRef.current?.close();
    }
  };

  // A click whose target is the dialog itself landed outside the panel.
  const handleBackdropClick = (event: React.MouseEvent<HTMLDialogElement>) => {
    if (event.target === event.currentTarget) dialogRef.current?.close();
  };

  return (
    <dialog
      ref={dialogRef}
      aria-labelledby={titleId}
      onClose={onClose}
      onClick={handleBackdropClick}
      onKeyDown={handleKeyDown}
      // The dialog sits inside the Vaul drawer's DOM: keep drags in it from moving the sheet.
      data-vaul-no-drag=""
      // `open:flex` (not plain `flex`) so a dialog that isn't open yet stays display:none.
      className="m-0 h-dvh max-h-none w-screen max-w-none items-end justify-center border-0 bg-transparent p-0 text-foreground backdrop:bg-black/70 backdrop:backdrop-blur-sm open:flex md:items-center"
    >
      <div className="flex max-h-[80dvh] w-full flex-col overflow-hidden rounded-t-2xl border border-white/10 bg-card shadow-2xl animate-in fade-in duration-200 max-md:slide-in-from-bottom-8 motion-reduce:animate-none md:max-h-[70dvh] md:w-90 md:rounded-xl">
        <div className="flex shrink-0 items-center gap-3 border-b border-white/10 py-2 pr-2 pl-4">
          <h2 id={titleId} className="min-w-0 flex-1 text-sm font-semibold">
            Bildnachweise
          </h2>
          <Button
            variant="ghost"
            size="icon"
            onClick={() => dialogRef.current?.close()}
            aria-label="Bildnachweise schließen"
          >
            <X />
          </Button>
        </div>

        <ul
          ref={listRef}
          className="min-h-0 flex-1 overflow-y-auto overscroll-contain p-2 pb-[max(0.5rem,env(safe-area-inset-bottom))]"
        >
          {entries.map((entry) => (
            <li
              key={entry.key}
              data-credit-key={entry.key}
              className={cn(
                "rounded-lg px-2.5 py-2 transition-colors duration-500",
                highlightKey === entry.key && "bg-primary/15 ring-1 ring-primary/50",
              )}
            >
              <p className="text-sm font-medium text-foreground">{entry.cinemaName}</p>
              <ImageCreditLine entry={entry} className="text-xs text-muted-foreground" />
            </li>
          ))}
        </ul>
      </div>
    </dialog>
  );
}
