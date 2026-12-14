import type { CinemaImage } from "@/types/cinema";

/**
 * One credit line, in the shape every consumer reads: the carousel's credits
 * dialog and the detail view's hero badge. It is derived from the data that
 * already exists (`cinema_images` rows for real photos, the table below for the
 * category pictures); there is no second data source.
 */
export interface ImageCreditEntry {
  /** Cinema id: one entry per carousel card. */
  key: string;
  cinemaName: string;
  /** Photographer. null only for a placeholder whose photographer is not known (yet). */
  author: string | null;
  /** Short license name, e.g. "CC BY-SA 4.0". null for placeholders (Pexels license, no credit duty). */
  license: string | null;
  licenseUrl: string | null;
  /** Page of the image: Commons file page, or the Pexels photo page. */
  sourceUrl: string | null;
  /** Stock picture shown because the cinema has no approved photo. */
  isPlaceholder: boolean;
}

export const PEXELS_URL = "https://www.pexels.com";

/**
 * Credits of the category pictures in public/images/fallbacks/ (all from
 * Pexels; no attribution is legally required there, but it is shown anyway).
 *
 * TODO: fill in `author` (photographer name) and `sourceUrl` (the photo's page
 * on pexels.com) per file. The repo has no record of them, and they must not be
 * guessed. While they are null the UI shows "Symbolbild · Foto auf Pexels ↗"
 * and links to pexels.com.
 */
const FALLBACK_CREDITS: Record<string, { author: string | null; sourceUrl: string | null }> = {
  "70mm-cinema.jpg": { author: null, sourceUrl: null },
  "imax-cinema.jpg": { author: null, sourceUrl: null },
  "arthouse-cinema.jpg": { author: null, sourceUrl: null },
  "default-cinema.jpg": { author: null, sourceUrl: null },
};

/** Credit of a real (approved) photo. Author, license and source are guaranteed by `toDisplayImages`. */
export function creditForPhoto(
  cinemaId: string,
  cinemaName: string,
  image: Pick<CinemaImage, "author" | "license" | "license_url" | "source_url">,
): ImageCreditEntry {
  return {
    key: cinemaId,
    cinemaName,
    author: image.author,
    license: image.license,
    licenseUrl: image.license_url,
    sourceUrl: image.source_url,
    isPlaceholder: false,
  };
}

/** Credit of the category picture; `fallbackSrc` is what `getFallbackImage` returned. */
export function creditForPlaceholder(
  cinemaId: string,
  cinemaName: string,
  fallbackSrc: string,
): ImageCreditEntry {
  const file = fallbackSrc.split("/").pop() ?? "";
  const known = FALLBACK_CREDITS[file];
  return {
    key: cinemaId,
    cinemaName,
    author: known?.author ?? null,
    license: null,
    licenseUrl: null,
    sourceUrl: known?.sourceUrl ?? PEXELS_URL,
    isPlaceholder: true,
  };
}
