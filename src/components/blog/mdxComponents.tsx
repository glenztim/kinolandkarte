import { Children, isValidElement } from "react";
import type { MDXComponents } from "mdx/types";
import { ImaxScreens } from "@/components/blog/ImaxScreens";
import { ImaxScreenCompare } from "@/components/blog/ImaxScreenCompare";
import { CinemaImage } from "@/components/blog/CinemaImage";
import { CinemaSources } from "@/components/blog/CinemaSources";
import { PostImage } from "@/components/blog/PostImage";
import { TEXT_COLUMN } from "@/components/blog/postLayout";

/**
 * Custom renderers for the MDX body's HTML elements, passed to
 * <MDXRemote components={...}>.
 *
 * Two responsibilities live here at once:
 *   1. Baseline styling — Tailwind's preflight reset strips all default
 *      element appearance (no bullets, no link color, no heading weight),
 *      so every element a post might use needs an explicit style or it
 *      renders as plain, indistinguishable text.
 *   2. The narrow reading column — text elements get `max-w-[700px]
 *      mx-auto` to inset themselves inside the wider (900px) outer article
 *      wrapper (see PostBody), while `img` deliberately does NOT get that
 *      constraint, so inline images span the full outer wrapper and read as
 *      a visual break slightly wider than the text either side of them.
 */

export const mdxComponents: MDXComponents = {
  // Custom post widgets: registered here so a post can use them as plain JSX
  // (e.g. `<ImaxScreens />`) without an import statement in the .mdx file.
  ImaxScreens,
  ImaxScreenCompare,
  CinemaImage,
  CinemaSources,
  PostImage,
  h2: ({ children }) => (
    <h2
      className={`${TEXT_COLUMN} mt-12 mb-4 text-2xl font-bold tracking-tight text-foreground first:mt-0`}
    >
      {children}
    </h2>
  ),
  h3: ({ children }) => (
    <h3 className={`${TEXT_COLUMN} mt-8 mb-3 text-xl font-semibold tracking-tight text-foreground`}>
      {children}
    </h3>
  ),
  h4: ({ children }) => (
    <h4 className={`${TEXT_COLUMN} mt-6 mb-2 text-base font-semibold text-foreground`}>
      {children}
    </h4>
  ),
  p: ({ children }) => {
    // A standalone `![]()` image still compiles to a lone <img> inside its
    // paragraph, but our `img` renderer below emits a block-level <figure>
    // — invalid nested inside a <p> and a guaranteed hydration mismatch.
    // Unwrap the paragraph in that one case instead of wrapping it.
    const childArray = Children.toArray(children);
    const isSoleImage =
      childArray.length === 1 &&
      isValidElement(childArray[0]) &&
      childArray[0].type === mdxComponents.img;
    if (isSoleImage) return <>{children}</>;

    return (
      <p className={`${TEXT_COLUMN} mb-6 text-base leading-relaxed text-foreground/90`}>
        {children}
      </p>
    );
  },
  a: ({ href, children }) => (
    <a
      href={href}
      target={href?.startsWith("http") ? "_blank" : undefined}
      rel={href?.startsWith("http") ? "noopener noreferrer" : undefined}
      className="text-primary underline underline-offset-2 hover:text-primary/80"
    >
      {children}
    </a>
  ),
  ul: ({ children }) => (
    <ul className={`${TEXT_COLUMN} mb-6 list-disc space-y-2 pl-6 text-base leading-relaxed text-foreground/90`}>
      {children}
    </ul>
  ),
  ol: ({ children }) => (
    <ol className={`${TEXT_COLUMN} mb-6 list-decimal space-y-2 pl-6 text-base leading-relaxed text-foreground/90`}>
      {children}
    </ol>
  ),
  li: ({ children }) => <li>{children}</li>,
  blockquote: ({ children }) => (
    <blockquote
      className={`${TEXT_COLUMN} mb-6 border-l-2 border-primary/60 pl-4 text-base text-muted-foreground italic`}
    >
      {children}
    </blockquote>
  ),
  hr: () => <hr className={`${TEXT_COLUMN} my-10 border-border`} />,
  strong: ({ children }) => <strong className="font-semibold text-foreground">{children}</strong>,
  em: ({ children }) => <em className="italic">{children}</em>,
  code: ({ children }) => (
    <code className="rounded bg-muted px-1.5 py-0.5 font-mono text-[0.85em] text-foreground">
      {children}
    </code>
  ),
  pre: ({ children }) => (
    <pre
      className={`${TEXT_COLUMN} mb-6 overflow-x-auto rounded-lg bg-muted p-4 font-mono text-sm text-foreground`}
    >
      {children}
    </pre>
  ),
  // Inline body image — intentionally left at the outer wrapper's full
  // width (no TEXT_COLUMN) so it reads as a wider break from the prose.
  // `alt` doubles as a caption line, matching how posts will naturally
  // author it: `![Kurzbeschreibung](...)`.
  img: ({ src, alt }) =>
    typeof src === "string" ? (
      <figure className="my-8 w-full">
        {/* Post content is author-controlled MDX from the repo, not user
            input, and heroImage/inline sources can be arbitrary external
            URLs — next/image's domain allowlisting would have to be
            updated per source, so a plain <img> is used here too (same
            tradeoff already made for cinema images in CinemaDetailView). */}
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img
          src={src}
          alt={alt ?? ""}
          className="w-full rounded-lg object-cover"
          loading="lazy"
        />
        {alt && (
          <figcaption className="mt-2 text-center text-xs text-muted-foreground">
            {alt}
          </figcaption>
        )}
      </figure>
    ) : null,
};
