"use client";

import { useRef, useState } from "react";
import { ChevronLeft, ChevronRight, Info } from "lucide-react";
import { cn } from "@/lib/utils";
import { CinemaCarouselCard } from "@/components/map/CinemaCarouselCard";
import { ImageCreditsDialog } from "@/components/map/ImageCreditsDialog";
import { getFallbackImage } from "@/lib/cinemaFallbackImage";
import {
  creditForPhoto,
  creditForPlaceholder,
  type ImageCreditEntry,
} from "@/lib/imageCredits";
import type { CinemaImage, CinemaMapPin } from "@/types/cinema";

interface CuratedCarouselProps {
  title: string;
  cinemas: CinemaMapPin[];
  imagesByCinemaId: Record<string, CinemaImage[]>;
  onSelectCinema: (id: string) => void;
}

/**
 * Card width as a fraction of the track — ~3.3 cards visible at once, with
 * the trailing one deliberately cut off (the "peek") to signal more content.
 */
const CARD_WIDTH = "30%";
const CARD_GAP = "0.625rem";

/**
 * Horizontal card row with arrow-only pagination (no native scroll) and a
 * deliberate "peek" — the next card's edge stays partially visible so the
 * row visually signals more content exists, matching the Apple Maps pattern.
 */
export function CuratedCarousel({
  title,
  cinemas,
  imagesByCinemaId,
  onSelectCinema,
}: CuratedCarouselProps) {
  const [index, setIndex] = useState(0);
  // Credits dialog: null = closed; focusKey = cinema to scroll to (null = from the header link).
  const [credits, setCredits] = useState<{ focusKey: string | null } | null>(null);
  const creditsTriggerRef = useRef<HTMLElement | null>(null);
  // Cinemas whose photo failed to load: the card shows the category picture, so the credit follows.
  const [failedPhotoIds, setFailedPhotoIds] = useState<ReadonlySet<string>>(new Set());

  if (cinemas.length === 0) return null;

  const primaryImageOf = (cinemaId: string) =>
    imagesByCinemaId[cinemaId]?.find((image) => image.is_primary) ??
    imagesByCinemaId[cinemaId]?.[0];

  // One entry per card, in card order: exactly what the cards show.
  const creditEntries: ImageCreditEntry[] = cinemas.map((cinema) => {
    const image = primaryImageOf(cinema.id);
    return image && !failedPhotoIds.has(cinema.id)
      ? creditForPhoto(cinema.id, cinema.name, image)
      : creditForPlaceholder(cinema.id, cinema.name, getFallbackImage(cinema));
  });

  const openCredits = (focusKey: string | null, trigger: HTMLElement) => {
    creditsTriggerRef.current = trigger;
    setCredits({ focusKey });
  };
  const closeCredits = () => {
    setCredits(null);
    creditsTriggerRef.current?.focus();
  };
  const handlePhotoError = (cinemaId: string) =>
    setFailedPhotoIds((current) => new Set(current).add(cinemaId));

  const canGoBack = index > 0;
  const canGoForward = index < cinemas.length - 1;

  /**
   * Arrow pagination, one card per click. Both are clamped to
   * `[0, cinemas.length - 1]` so a fast double-click can't step past either
   * end, and the functional update keeps rapid clicks from reading a stale
   * index.
   *
   * The forward bound is the last card, not "last full page": the final
   * step leaves just the last card at the left edge with empty track to its
   * right. `index` is never reset when `cinemas` changes, so after the list
   * shrinks it can sit beyond the new end until the user steps back.
   */
  const goBack = () => setIndex((current) => Math.max(0, current - 1));
  const goForward = () =>
    setIndex((current) => Math.min(cinemas.length - 1, current + 1));

  return (
    <section className="flex flex-col gap-2 px-3 pt-3">
      <div className="flex items-center justify-between gap-2">
        <h2 className="px-0.5 text-sm font-semibold text-foreground">{title}</h2>
        <button
          type="button"
          onClick={(event) => openCredits(null, event.currentTarget)}
          aria-haspopup="dialog"
          className="-my-1 inline-flex h-8 shrink-0 cursor-pointer items-center gap-1 rounded-md px-1.5 text-xs text-muted-foreground transition-colors hover:text-foreground focus-visible:outline-2 focus-visible:outline-primary"
        >
          <Info className="size-3.5" aria-hidden />
          Bildnachweise
        </button>
      </div>

      <div className="relative">
        <div className="overflow-hidden">
          <div
            className="flex transition-transform duration-300 ease-out"
            style={{
              gap: CARD_GAP,
              transform: `translateX(calc(-${index} * (${CARD_WIDTH} + ${CARD_GAP})))`,
            }}
          >
            {cinemas.map((cinema) => {
              return (
                <div
                  key={cinema.id}
                  className="shrink-0"
                  style={{ width: CARD_WIDTH }}
                >
                  <CinemaCarouselCard
                    cinema={cinema}
                    primaryImage={primaryImageOf(cinema.id)}
                    onSelect={onSelectCinema}
                    onShowCredit={openCredits}
                    onPhotoError={handlePhotoError}
                  />
                </div>
              );
            })}
          </div>
        </div>

        {/* The arrows live in an overlay as high as the card pictures (4:3 of a
            30 % wide card = 22.5 % of the track width) and only the buttons take
            clicks, so the ⓘ of a card under the "next" arrow stays tappable. */}
        <div className="pointer-events-none absolute inset-x-0 top-0 aspect-40/9">
        {canGoBack && (
          <div className="group absolute inset-y-0 left-0 flex w-12 items-center justify-start">
            <div className="pointer-events-none absolute inset-0 bg-linear-to-r from-black/60 to-transparent opacity-0 transition-opacity duration-200 group-hover:opacity-100" />
            <button
              type="button"
              onClick={goBack}
              aria-label="Vorherige Kinos"
              className={cn(
                "pointer-events-auto relative ml-1 flex size-7 items-center justify-center rounded-full bg-background/90 text-foreground shadow-sm transition-colors hover:bg-background",
              )}
            >
              <ChevronLeft className="size-4" />
            </button>
          </div>
        )}

        {canGoForward && (
          <div className="group absolute inset-y-0 right-0 flex w-12 items-center justify-end">
            <div className="pointer-events-none absolute inset-0 bg-linear-to-l from-black/60 to-transparent opacity-0 transition-opacity duration-200 group-hover:opacity-100" />
            <button
              type="button"
              onClick={goForward}
              aria-label="Weitere Kinos"
              className="pointer-events-auto relative mr-1 flex size-7 items-center justify-center rounded-full bg-background/90 text-foreground shadow-sm transition-colors hover:bg-background"
            >
              <ChevronRight className="size-4" />
            </button>
          </div>
        )}
        </div>
      </div>

      {credits && (
        <ImageCreditsDialog
          entries={creditEntries}
          focusKey={credits.focusKey}
          onClose={closeCredits}
        />
      )}
    </section>
  );
}
