import Image from "next/image";
import { getPostImage } from "@/lib/postImages";
import { ImageCredit, ImageCreditWarning } from "@/components/blog/ImageCredit";
import { TEXT_COLUMN } from "@/components/blog/postLayout";

/**
 * A credited photo inside a post, read from `lib/postImages.ts`.
 * Usage in any .mdx file: `<PostImage id="odyssey-platter" caption="..." />`.
 *
 * Renders the photo at the width of the text column, uncropped at its own
 * aspect ratio. Underneath: the optional `caption` (editorial text, per use),
 * then the credit line (legal, per photo, from the registry):
 *   Foto: „<title>“ von <author>, <license>, <changes>
 * An unknown id fails the build; incomplete credit fields only show a
 * development-time warning (see ImageCredit).
 */

const IMAGE_DIR = "/images/";

export function PostImage({ id, caption }: { id: string; caption?: string }) {
  const image = getPostImage(id);
  const text = caption?.trim();

  return (
    <figure className={`${TEXT_COLUMN} my-8`}>
      {/* Dimensions are unknown here, so width/height 0 + CSS lets the file's own ratio decide the height. */}
      <Image
        src={`${IMAGE_DIR}${image.src}`}
        alt={image.alt}
        width={0}
        height={0}
        sizes="(min-width: 748px) 700px, calc(100vw - 48px)"
        className="h-auto w-full rounded-lg border border-border bg-muted"
      />

      <figcaption className="mt-2 space-y-0.5">
        {text && <p className="text-sm leading-snug text-foreground/90">{text}</p>}
        <ImageCredit image={image} />
      </figcaption>

      <ImageCreditWarning image={image} subject={id} className="mt-2" />
    </figure>
  );
}
