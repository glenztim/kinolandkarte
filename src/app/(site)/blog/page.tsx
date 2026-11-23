import type { Metadata } from "next";
import { getAllPosts, paginatePosts } from "@/lib/blog";
import { PostCard } from "@/components/blog/PostCard";
import { BlogPagination } from "@/components/blog/BlogPagination";

export const metadata: Metadata = {
  title: "Blog – Kinokarte",
  description: "Neuigkeiten und Hintergründe rund um Kinos in Deutschland.",
};

export default async function BlogIndexPage({
  searchParams,
}: {
  searchParams: Promise<{ page?: string }>;
}) {
  const { page } = await searchParams;
  const { posts, currentPage, totalPages } = paginatePosts(
    getAllPosts(),
    Number(page) || 1,
  );

  return (
    <div className="mx-auto w-full max-w-6xl px-6 py-12">
      <h1 className="text-3xl font-bold tracking-tight text-foreground">Blog</h1>
      <p className="mt-2 text-muted-foreground">
        Neuigkeiten und Hintergründe rund um Kinos in Deutschland.
      </p>

      {posts.length === 0 ? (
        <p className="mt-12 text-center text-sm text-muted-foreground">
          Noch keine Beiträge veröffentlicht.
        </p>
      ) : (
        <div className="mt-10 grid grid-cols-1 gap-6 sm:grid-cols-2 lg:grid-cols-3">
          {posts.map((post) => (
            <PostCard key={post.slug} post={post} />
          ))}
        </div>
      )}

      <BlogPagination currentPage={currentPage} totalPages={totalPages} />
    </div>
  );
}
