"use client";

import { getFallbackImage } from "@/lib/cinemaFallbackImage";
import { getCinemaSignatureTags, type CinemaImage, type CinemaMapPin } from "@/types/cinema";

interface CinemaCarouselCardProps {
  cinema: CinemaMapPin;
  primaryImage: CinemaImage | undefined;
  onSelect: (id: string) => void;
}

export function CinemaCarouselCard({
  cinema,
  primaryImage,
  onSelect,
}: CinemaCarouselCardProps) {
  const imageSrc = primaryImage?.url ?? getFallbackImage(cinema);
  const [primaryTag] = getCinemaSignatureTags(cinema, 1);

  return (
    <button
      type="button"
      onClick={() => onSelect(cinema.id)}
      className="flex h-full w-full flex-col overflow-hidden rounded-xl border border-white/10 bg-muted/40 text-left transition-colors hover:border-white/20"
    >
      <div className="aspect-4/3 w-full overflow-hidden bg-muted">
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img
          src={imageSrc}
          alt={cinema.name}
          className="h-full w-full object-cover"
          loading="lazy"
        />
      </div>
      {/* Fixed two-line block — always renders both lines regardless of
          content, so cards never vary in height depending on whether a
          signature tag applies. */}
      <div className="flex flex-col gap-1 p-2.5">
        <div className="truncate text-sm font-medium text-foreground">
          {cinema.name}
        </div>
        <div className="truncate text-xs text-muted-foreground">
          {cinema.city ?? "—"}
          {primaryTag ? ` · ${primaryTag}` : ""}
        </div>
      </div>
    </button>
  );
}
