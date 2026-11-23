import { formatPostDate, type PostFrontmatter } from "@/lib/blog";

/**
 * The single post's hero banner. Full-bleed (not inset into the reading
 * column) and capped well short of full-viewport height — 50–60vh reads as
 * a strong editorial opener without tipping into a fullscreen splash the
 * reader has to scroll past to reach the first line of text.
 *
 * Deliberately not built from the `Card`/glassmorphic panel styling the map
 * UI uses: this is a different mode of the app (long-form reading vs.
 * browsing), so it gets a plain full-bleed image + gradient scrim treatment
 * instead, closer to an editorial magazine header.
 */
export function PostHero({ post }: { post: PostFrontmatter }) {
  return (
    <header className="relative flex h-[55vh] min-h-[360px] w-full items-end overflow-hidden bg-muted">
      {post.heroImage && (
        // See PostCard for why this is a plain <img>, not next/image.
        // eslint-disable-next-line @next/next/no-img-element
        <img
          src={post.heroImage}
          alt=""
          className="absolute inset-0 h-full w-full object-cover"
        />
      )}
      {/* Scrim so the overlaid title stays legible over any image. */}
      <div className="absolute inset-0 bg-gradient-to-t from-background via-background/40 to-background/10" />

      <div className="relative mx-auto w-full max-w-[900px] px-6 pb-10">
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
    </header>
  );
}
