import Image from "next/image";
import { formatPostDate, heroImageUrl, type PostFrontmatter } from "@/lib/blog";
import { hasCredit, ImageCredit, ImageCreditWarning } from "@/components/blog/ImageCredit";
import { POST_WRAPPER, TEXT_COLUMN_OFFSET } from "@/components/blog/postLayout";

/**
 * The single post's hero, rendered from the post's frontmatter. Full-bleed
 * (not inset into the reading column).
 *
 * With `heroImage`: a tall banner (~65% of the viewport, clamped) with the
 * image, a fade to the page background, category label, title and date at the
 * bottom, and the photo credit pinned top-right on a dark backdrop (always
 * visible, no hover). The navbar sits above the hero in normal flow, so the
 * credit can never overlap it.
 *
 * Without `heroImage`: a compact text-only header with the same text layout.
 *
 * The text starts at the same x as the article body (see postLayout.ts); the
 * headline may run wider than the body column but never starts left of it.
 *
 * Deliberately not built from the `Card`/glassmorphic panel styling the map
 * UI uses: this is a different mode of the app (long-form reading vs.
 * browsing), so it gets a plain full-bleed image + gradient scrim treatment
 * instead, closer to an editorial magazine header.
 */
export function PostHero({ post }: { post: PostFrontmatter }) {
  const hero = post.heroImage;

  return (
    <header
      className={
        hero
          ? "relative flex h-[65svh] max-h-[760px] min-h-[420px] w-full items-end overflow-hidden bg-muted"
          : "relative flex w-full items-end border-b border-border bg-gradient-to-b from-muted/50 to-background pt-16"
      }
    >
      {hero && (
        <>
          <Image
            src={heroImageUrl(hero)}
            alt={hero.alt}
            fill
            // Full-bleed: as wide as the viewport at every breakpoint. The hero
            // is the LCP element, so it is preloaded (Next.js 16 replaced
            // `priority` with `preload`).
            sizes="100vw"
            preload
            className="object-cover"
          />
          {/* Fade to the page background so the overlaid title stays legible over any image. */}
          <div className="absolute inset-0 bg-gradient-to-t from-background via-background/40 to-background/10" />

          {/* Subtle dark corner gradient so the credit stays readable on bright photos. */}
          {!hero.stock && hasCredit(hero) && (
            <div
              aria-hidden
              className="pointer-events-none absolute top-0 right-0 h-32 w-4/5 bg-gradient-to-bl from-black/45 via-black/15 to-transparent sm:w-1/2"
            />
          )}

          {/* Credit, top-right of the hero (not of the image element). */}
          {!hero.stock && (hasCredit(hero) || process.env.NODE_ENV !== "production") && (
            <div className="absolute top-3 right-3 flex max-w-[70%] flex-col items-end gap-2 sm:top-4 sm:right-4 sm:max-w-md">
              {hasCredit(hero) && (
                <ImageCredit
                  image={hero}
                  variant="onDark"
                  // No backdrop box: a soft black outline (stacked text-shadows) keeps the text legible on any photo.
                  className="text-right text-[11px] leading-snug [text-shadow:0_0_2px_#000,0_0_3px_#000,0_0_5px_#000,0_1px_3px_#000]"
                />
              )}
              <ImageCreditWarning
                image={hero}
                subject={post.title}
                className="bg-black/80 text-right"
              />
            </div>
          )}
        </>
      )}

      <div className={`relative ${POST_WRAPPER} ${hero ? "pb-10" : "pb-10 md:pb-12"}`}>
        <div className={TEXT_COLUMN_OFFSET}>
          {post.tags.length > 0 && (
            <p className="mb-3 text-xs font-medium tracking-wide text-primary uppercase">
              {post.tags.join(" · ")}
            </p>
          )}
          <h1 className="text-3xl leading-tight font-bold tracking-tight text-foreground text-balance md:text-5xl">
            {post.title}
          </h1>
          <p className="mt-4 text-sm text-muted-foreground">{formatPostDate(post.date)}</p>
        </div>
      </div>
    </header>
  );
}
