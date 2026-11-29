import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { MDXRemote } from "next-mdx-remote/rsc";
import { getAllSlugs, getPostBySlug, getOtherPosts, heroImageUrl } from "@/lib/blog";
import { mdxComponents } from "@/components/blog/mdxComponents";
import { PostHero } from "@/components/blog/PostHero";
import { PostCard } from "@/components/blog/PostCard";
import { POST_WRAPPER } from "@/components/blog/postLayout";

/** Static generation: post content only changes on deploy, so every slug is built up front. */
export function generateStaticParams() {
  return getAllSlugs().map((slug) => ({ slug }));
}

export async function generateMetadata({
  params,
}: {
  params: Promise<{ slug: string }>;
}): Promise<Metadata> {
  const { slug } = await params;
  const post = getPostBySlug(slug);
  if (!post) return {};

  return {
    title: `${post.title} – Kinokarte Blog`,
    description: post.excerpt || undefined,
    openGraph: post.heroImage
      ? { images: [{ url: heroImageUrl(post.heroImage), alt: post.heroImage.alt || undefined }] }
      : undefined,
  };
}

export default async function BlogPostPage({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  const { slug } = await params;
  const post = getPostBySlug(slug);
  if (!post) notFound();

  const otherPosts = getOtherPosts(slug);

  return (
    <article>
      <PostHero post={post} />

      {/* The reading column: MDX text elements inset themselves to 700px
          via mdxComponents; this 900px wrapper is what inline images are
          allowed to span, so they read as a deliberate, slightly wider
          break rather than edge-to-edge bleed. */}
      <div className={`${POST_WRAPPER} py-12`}>
        <MDXRemote source={post.content} components={mdxComponents} />
      </div>

      {otherPosts.length > 0 && (
        <section className="mx-auto w-full max-w-6xl border-t border-border px-6 py-12">
          <h2 className="text-xl font-semibold tracking-tight text-foreground">
            Weitere Artikel
          </h2>
          <div className="mt-6 grid grid-cols-1 gap-6 sm:grid-cols-2 lg:grid-cols-3">
            {otherPosts.map((other) => (
              <PostCard key={other.slug} post={other} />
            ))}
          </div>
        </section>
      )}
    </article>
  );
}
