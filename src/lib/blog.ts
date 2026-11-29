import { cache } from "react";
import { readdirSync, readFileSync } from "node:fs";
import path from "node:path";
import matter from "gray-matter";
import type { HeroImage } from "@/types/blog";

/**
 * Blog content lives as MDX files in /content/blog, not in Supabase — this
 * is a personal, low-frequency publishing flow (write a file, git push,
 * done), so there is no admin UI and no database table to keep in sync.
 * Every export here is server-only (reads the filesystem with node:fs) and
 * must only ever be imported from Server Components / route handlers.
 */

const CONTENT_DIR = path.join(process.cwd(), "content", "blog");

export interface PostFrontmatter {
  title: string;
  slug: string;
  /** ISO date string, e.g. "2025-03-12". */
  date: string;
  excerpt: string;
  /**
   * Optional hero image with its photo credit (fields documented on
   * `CreditedImage` in types/blog.ts). null renders a text-only hero.
   * See README "Blog hero images" for how to add one.
   */
  heroImage: HeroImage | null;
  tags: string[];
}

export type PostMeta = PostFrontmatter;

export interface Post extends PostFrontmatter {
  /** Raw MDX body, compiled at render time by <MDXRemote source={...} />. */
  content: string;
}

function requireString(
  data: Record<string, unknown>,
  field: string,
  file: string,
): string {
  const value = data[field];
  if (typeof value !== "string" || value.trim() === "") {
    throw new Error(
      `content/blog/${file}: missing or invalid required frontmatter field "${field}"`,
    );
  }
  return value;
}

const IMAGE_BASE = "/images/";

/** Public URL of a hero image: `src` is relative to /public/images/ (a leading "/" is kept as is). */
export function heroImageUrl(hero: HeroImage): string {
  return hero.src.startsWith("/") ? hero.src : `${IMAGE_BASE}${hero.src}`;
}

/**
 * Frontmatter `heroImage` is an object (see `CreditedImage`). A bare string
 * is still accepted as the legacy form for project-owned stock images and
 * needs no credit. Missing credit fields become "" so a post can be
 * published (with a dev-only warning) before they are filled in.
 */
function parseHeroImage(value: unknown, file: string): HeroImage | null {
  const field = (obj: Record<string, unknown>, key: string): string =>
    typeof obj[key] === "string" ? obj[key].trim() : "";

  if (typeof value === "string") {
    return value.trim()
      ? {
          src: value.trim(),
          alt: "",
          title: "",
          author: "",
          license: "",
          licenseUrl: "",
          sourceUrl: "",
          stock: true,
        }
      : null;
  }
  if (typeof value !== "object" || value === null || Array.isArray(value)) return null;

  const obj = value as Record<string, unknown>;
  const src = field(obj, "src");
  if (!src) return null;
  if (/^[a-z][a-z0-9+.-]*:|^\/\/|(^|\/)\.\.(\/|$)/i.test(src)) {
    throw new Error(
      `content/blog/${file}: heroImage.src must be a file path relative to /public/images/, got "${src}"`,
    );
  }

  return {
    src,
    alt: field(obj, "alt"),
    title: field(obj, "title"),
    author: field(obj, "author"),
    license: field(obj, "license"),
    licenseUrl: field(obj, "licenseUrl"),
    sourceUrl: field(obj, "sourceUrl"),
    changes: field(obj, "changes"),
  };
}

function parseFrontmatter(data: Record<string, unknown>, file: string): PostFrontmatter {
  const title = requireString(data, "title", file);
  const slug = requireString(data, "slug", file);
  const date = requireString(data, "date", file);

  if (Number.isNaN(Date.parse(date))) {
    throw new Error(`content/blog/${file}: frontmatter "date" is not a valid date: "${date}"`);
  }

  return {
    title,
    slug,
    date,
    // excerpt/heroImage/tags degrade gracefully rather than failing the
    // build — a missing thumbnail shouldn't block publishing a post.
    excerpt: typeof data.excerpt === "string" ? data.excerpt : "",
    heroImage: parseHeroImage(data.heroImage, file),
    tags: Array.isArray(data.tags) ? data.tags.filter((t) => typeof t === "string") : [],
  };
}

/** All posts, sorted newest first. Cached per request so the grid, pagination and `generateMetadata` don't each re-read the filesystem. */
export const getAllPosts = cache((): PostMeta[] => {
  let filenames: string[];
  try {
    filenames = readdirSync(CONTENT_DIR);
  } catch {
    return [];
  }

  const posts = filenames
    .filter((name) => name.endsWith(".mdx"))
    .map((filename) => {
      const raw = readFileSync(path.join(CONTENT_DIR, filename), "utf8");
      const { data } = matter(raw);
      return parseFrontmatter(data, filename);
    });

  return posts.sort((a, b) => Date.parse(b.date) - Date.parse(a.date));
});

/**
 * A single post by slug, including its unrendered MDX body. The filename
 * (`<slug>.mdx`) is the source of truth for routing, matching the
 * `/content/blog/<slug>.mdx` convention — the frontmatter `slug` field is
 * carried along for completeness but not what resolves the lookup.
 */
export const getPostBySlug = cache((slug: string): Post | null => {
  const filename = `${slug}.mdx`;
  let raw: string;
  try {
    raw = readFileSync(path.join(CONTENT_DIR, filename), "utf8");
  } catch {
    return null;
  }

  const { data, content } = matter(raw);
  return { ...parseFrontmatter(data, filename), content };
});

export function getAllSlugs(): string[] {
  return getAllPosts().map((post) => post.slug);
}

/** Most recent posts excluding `slug` — no topical-relatedness logic given the low post volume. */
export function getOtherPosts(slug: string, limit = 3): PostMeta[] {
  return getAllPosts()
    .filter((post) => post.slug !== slug)
    .slice(0, limit);
}

export interface PaginatedPosts {
  posts: PostMeta[];
  currentPage: number;
  totalPages: number;
}

export const BLOG_PAGE_SIZE = 12;

/** 1-indexed; out-of-range pages clamp instead of erroring, so a stale ?page= link degrades to the nearest valid page. */
export function paginatePosts(
  posts: PostMeta[],
  page: number,
  pageSize = BLOG_PAGE_SIZE,
): PaginatedPosts {
  const totalPages = Math.max(1, Math.ceil(posts.length / pageSize));
  const currentPage = Math.min(Math.max(1, page), totalPages);
  const start = (currentPage - 1) * pageSize;
  return { posts: posts.slice(start, start + pageSize), currentPage, totalPages };
}

export function formatPostDate(dateStr: string): string {
  // "YYYY-MM-DD" parses as UTC midnight; formatting in the server's local
  // timezone would shift the displayed date back a day west of UTC, so the
  // format is pinned to UTC to match how it was parsed.
  return new Date(dateStr).toLocaleDateString("de-DE", {
    day: "2-digit",
    month: "long",
    year: "numeric",
    timeZone: "UTC",
  });
}
