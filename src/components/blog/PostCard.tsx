import Link from "next/link";
import { Card, CardContent } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { formatPostDate, type PostMeta } from "@/lib/blog";

/**
 * Shared grid card — used by the /blog feed and the "Weitere Artikel"
 * section on a post's detail page, so both present posts identically.
 *
 * Deliberately built on the plain `Card` primitive (bg-card, ring-1) rather
 * than the `bg-card/70 backdrop-blur-xl border-white/10` treatment the map
 * panels layer on top of it — that glassy look is specific to floating over
 * the map; a normal scrolling blog page reads as its own, distinct surface.
 */
export function PostCard({ post }: { post: PostMeta }) {
  return (
    <Link href={`/blog/${post.slug}`} className="group block h-full">
      <Card className="h-full transition-colors group-hover:ring-foreground/20">
        {post.heroImage ? (
          // Author-controlled MDX content can point at any external image
          // host, so this uses a plain <img> rather than next/image (which
          // would require allowlisting every source domain) — same
          // tradeoff already made for cinema images elsewhere in the app.
          // eslint-disable-next-line @next/next/no-img-element
          <img
            src={post.heroImage}
            alt=""
            className="aspect-[16/9] w-full object-cover"
            loading="lazy"
          />
        ) : (
          <div className="aspect-[16/9] w-full bg-muted" />
        )}
        <CardContent className="flex flex-col gap-2 pt-4">
          <span className="text-xs text-muted-foreground">
            {formatPostDate(post.date)}
          </span>
          <h3 className="text-base leading-snug font-semibold text-foreground">
            {post.title}
          </h3>
          {post.excerpt && (
            <p className="line-clamp-2 text-sm text-muted-foreground">
              {post.excerpt}
            </p>
          )}
          {post.tags.length > 0 && (
            <div className="mt-1 flex flex-wrap gap-1.5">
              {post.tags.map((tag) => (
                <Badge key={tag} variant="secondary">
                  {tag}
                </Badge>
              ))}
            </div>
          )}
        </CardContent>
      </Card>
    </Link>
  );
}
