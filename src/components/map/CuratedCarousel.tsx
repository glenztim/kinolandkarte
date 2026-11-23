"use client";

import { useState } from "react";
import { ChevronLeft, ChevronRight } from "lucide-react";
import { cn } from "@/lib/utils";
import { CinemaCarouselCard } from "@/components/map/CinemaCarouselCard";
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

  if (cinemas.length === 0) return null;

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
      <h2 className="px-0.5 text-sm font-semibold text-foreground">{title}</h2>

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
              const primaryImage =
                imagesByCinemaId[cinema.id]?.find((image) => image.is_primary) ??
                imagesByCinemaId[cinema.id]?.[0];

              return (
                <div
                  key={cinema.id}
                  className="shrink-0"
                  style={{ width: CARD_WIDTH }}
                >
                  <CinemaCarouselCard
                    cinema={cinema}
                    primaryImage={primaryImage}
                    onSelect={onSelectCinema}
                  />
                </div>
              );
            })}
          </div>
        </div>

        {canGoBack && (
          <div className="group absolute inset-y-0 left-0 flex w-12 items-center justify-start">
            <div className="pointer-events-none absolute inset-0 bg-linear-to-r from-black/60 to-transparent opacity-0 transition-opacity duration-200 group-hover:opacity-100" />
            <button
              type="button"
              onClick={goBack}
              aria-label="Vorherige Kinos"
              className={cn(
                "relative ml-1 flex size-7 items-center justify-center rounded-full bg-background/90 text-foreground shadow-sm transition-colors hover:bg-background",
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
              className="relative mr-1 flex size-7 items-center justify-center rounded-full bg-background/90 text-foreground shadow-sm transition-colors hover:bg-background"
            >
              <ChevronRight className="size-4" />
            </button>
          </div>
        )}
      </div>
    </section>
  );
}
