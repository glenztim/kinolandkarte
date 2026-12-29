"use client";

import { useState } from "react";
import Image from "next/image";
import { Info } from "lucide-react";
import { getFallbackImage } from "@/lib/cinemaFallbackImage";
import { IMAGE_VARIANT, getImageUrl } from "@/lib/imageUrl";
import { BLUR_DATA_URL } from "@/lib/imagePlaceholder";
import { getCinemaSignatureTags, type CinemaImage, type CinemaMapPin } from "@/types/cinema";

interface CinemaCarouselCardProps {
  cinema: CinemaMapPin;
  primaryImage: CinemaImage | undefined;
  onSelect: (id: string) => void;
  /** Opens the credits dialog at this card's entry; `trigger` is the ⓘ button (gets the focus back). */
  onShowCredit: (id: string, trigger: HTMLElement) => void;
  /** The photo failed to load and the category picture is shown instead (the credit changes with it). */
  onPhotoError: (id: string) => void;
}

export function CinemaCarouselCard({
  cinema,
  primaryImage,
  onSelect,
  onShowCredit,
  onPhotoError,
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
    // The card is a plain container: the "stretched link" button below covers it
    // and opens the details; the ⓘ button is its sibling (not a child), above it
    // in z-order, so no interactive element is nested in another.
    <div className="relative flex h-full w-full flex-col overflow-hidden rounded-xl border border-border bg-muted/40 text-left transition-colors hover:border-foreground/20">
      <button
        type="button"
        onClick={() => onSelect(cinema.id)}
        aria-label={`${cinema.name}${cinema.city ? `, ${cinema.city}` : ""}: Details öffnen`}
        className="absolute inset-0 z-10 cursor-pointer rounded-xl focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-primary"
      />

      {/* Fixed aspect ratio box + `fill`: no layout shift while loading. `sizes`:
          a card is 30% of the list column (≈ 120 px); lazy is next/image's default,
          so cards scrolled out of the carousel's view load only when approached.
          alt="": the stretched button names the card. */}
      <div className="relative aspect-4/3 w-full overflow-hidden bg-muted">
        <Image
          key={imageSrc}
          src={imageSrc}
          alt=""
          fill
          sizes="(min-width: 768px) 120px, 30vw"
          unoptimized={isPhoto}
          placeholder={isPhoto ? "blur" : "empty"}
          blurDataURL={primaryImage?.blur_data_url ?? BLUR_DATA_URL}
          onError={() => {
            setHasError(true);
            onPhotoError(cinema.id);
          }}
          className="object-cover"
        />

        {/* Placeholder marker: plain text, readable through a soft two-layer
            shadow (no chip). Not interactive (taps pass through to the card);
            same 18 px line as the ⓘ circle, truncates before it could run into
            it (≈ 107 px cards: the text fits). */}
        {!isPhoto && (
          <span className="pointer-events-none absolute bottom-1 left-1.5 z-20 max-w-[calc(100%-2.25rem)] truncate text-[10px] leading-[18px] text-white/95 [text-shadow:0_1px_2px_rgba(0,0,0,.8),0_0_6px_rgba(0,0,0,.5)]">
            Symbolbild
          </span>
        )}

        {/* ⓘ: the tap area is 40 px, the visible circle 18 px in its bottom-right
            corner, so the area never reaches beyond the picture. The circle is
            lightly dark at rest (readable on light and dark photos thanks to the
            white glyph + hairline ring) and darker only while the button itself
            is hovered or focused; hovering the card changes nothing. The glyph
            colour is the same in every state. */}
        <button
          type="button"
          onClick={(event) => onShowCredit(cinema.id, event.currentTarget)}
          aria-label={`Bildnachweis für ${cinema.name}`}
          aria-haspopup="dialog"
          className="group/info absolute right-0 bottom-0 z-20 flex size-10 cursor-pointer items-end justify-end p-1 focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-primary"
        >
          <span className="flex size-[18px] items-center justify-center rounded-full bg-black/40 text-white ring-1 ring-white/30 transition-colors duration-150 group-hover/info:bg-black/70 group-focus-visible/info:bg-black/70">
            <Info className="size-3" aria-hidden />
          </span>
        </button>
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
    </div>
  );
}
