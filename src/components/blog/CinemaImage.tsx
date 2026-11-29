import Image from "next/image";
import { getVenue } from "@/lib/imaxScreens";
import { ImageCredit, ImageCreditWarning } from "@/components/blog/ImageCredit";

/**
 * Photo of one cinema, read from `lib/imaxScreens.ts`.
 * Usage in a post: `<CinemaImage cinema="traumpalast-leonberg" />`.
 *
 *  - `image.src` empty  -> visible 3:2 placeholder ("Bild fehlt: <name>")
 *  - `image.src` filled -> next/image from /public/images/imax/<src>, cropped
 *    to 3:2 (object-cover), with a credit line:
 *      Foto: „<title>“ von <author>, <license>, <changes>
 *    The title links to sourceUrl, the license to licenseUrl. `changes` is
 *    optional; when set, it is appended, and for ShareAlike licenses
 *    (name contains "SA") followed by "(Ausschnitt ebenfalls unter <license>)".
 *  - src filled but attribution incomplete -> image still renders; in
 *    development (never in production) a visible warning lists what is missing.
 */

const IMAGE_DIR = "/images/imax/";

export function CinemaImage({ cinema }: { cinema: string }) {
  const venue = getVenue(cinema);
  const { image } = venue;
  const hasImage = image.src.trim() !== "";

  if (!hasImage) {
    return (
      <figure className="mx-auto my-6 w-full max-w-[700px]">
        <div
          role="img"
          aria-label={`Bild fehlt: ${venue.cinema}`}
          className="flex aspect-[3/2] w-full items-center justify-center rounded-lg border-2 border-dashed border-primary/60 bg-muted px-4 text-center text-sm font-semibold text-muted-foreground"
        >
          {`Bild fehlt: ${venue.cinema}`}
        </div>
      </figure>
    );
  }

  return (
    <figure className="mx-auto my-6 w-full max-w-[700px]">
      <div className="relative aspect-[2/1] w-full overflow-hidden rounded-lg border border-border bg-muted">
        <Image
          src={`${IMAGE_DIR}${image.src}`}
          alt={image.alt}
          fill
          sizes="(min-width: 748px) 700px, calc(100vw - 48px)"
          className="object-cover"
        />
      </div>

      <ImageCredit image={image} as="figcaption" className="mt-2" />

      <ImageCreditWarning image={image} subject={venue.cinema} className="mt-2" />
    </figure>
  );
}
