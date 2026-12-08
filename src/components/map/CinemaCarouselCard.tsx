"use client";

import { useState } from "react";
import Image from "next/image";
import { getFallbackImage } from "@/lib/cinemaFallbackImage";
import { IMAGE_VARIANT, getImageUrl } from "@/lib/imageUrl";
import { BLUR_DATA_URL } from "@/lib/imagePlaceholder";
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
  // The 800 px file from the bucket (served as it is, the card just scales it
  // down); category picture if there is no approved photo or it fails to load.
  const [hasError, setHasError] = useState(false);
  const thumbSrc = primaryImage
    ? getImageUrl(primaryImage.storage_key, IMAGE_VARIANT.panel)
    : null;
  const isPhoto = thumbSrc !== null && !hasError;
  const imageSrc = isPhoto ? thumbSrc : getFallbackImage(cinema);
  const [primaryTag] = getCinemaSignatureTags(cinema, 1);

  return (
    <button
      type="button"
      onClick={() => onSelect(cinema.id)}
      className="flex h-full w-full flex-col overflow-hidden rounded-xl border border-white/10 bg-muted/40 text-left transition-colors hover:border-white/20"
    >
      {/* Fixed aspect ratio box + `fill`: no layout shift while loading. `sizes`:
          a card is 30% of the list column (≈ 120 px); lazy is next/image's default,
          so cards scrolled out of the carousel's view load only when approached. */}
      <div className="relative aspect-4/3 w-full overflow-hidden bg-muted">
        <Image
          key={imageSrc}
          src={imageSrc}
          alt={cinema.name}
          fill
          sizes="(min-width: 768px) 120px, 30vw"
          unoptimized={isPhoto}
          placeholder={isPhoto ? "blur" : "empty"}
          blurDataURL={primaryImage?.blur_data_url ?? BLUR_DATA_URL}
          onError={() => setHasError(true)}
          className="object-cover"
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
