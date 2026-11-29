import { cn } from "@/lib/utils";
import { DevWarning } from "@/components/blog/DevWarning";
import type { CreditedImage } from "@/types/blog";

/**
 * Photo credit line, shared by the post hero and <CinemaImage>:
 *
 *   Foto: „<title>“ von <author>, <license>, <changes>
 *
 * The title links to `sourceUrl`, the license to `licenseUrl`. `changes` is
 * optional; when set it is appended, and for ShareAlike licenses (name
 * contains "SA") followed by "(Ausschnitt ebenfalls unter <license>)".
 * Renders nothing while there is nothing to credit yet.
 *
 * `variant` says what the text sits on:
 *   "inherit"  the page's own theme colours (muted text) — captions under images
 *   "onLight"  dark text for a light background
 *   "onDark"   light, slightly transparent text for a dark background or photo
 *              overlay (the hero); links are underlined only on hover/focus
 *
 * `as` picks the element: "p" by default, "figcaption" inside a <figure>.
 */

type Variant = "inherit" | "onLight" | "onDark";

const UNDERLINED = "underline underline-offset-2";

const VARIANT_CLASS: Record<Variant, { text: string; link: string }> = {
  inherit: { text: "text-muted-foreground", link: `${UNDERLINED} hover:text-foreground` },
  onLight: { text: "text-neutral-700", link: `${UNDERLINED} hover:text-black` },
  onDark: {
    text: "text-white/75",
    link: "rounded-sm underline-offset-2 hover:text-white hover:underline focus-visible:text-white focus-visible:underline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white",
  },
};

/** Credit fields that must be filled once `src` is set (`changes` is optional). */
const FIELD_LABELS: Record<Exclude<keyof CreditedImage, "src" | "changes">, string> = {
  alt: "alt",
  title: "title",
  author: "author",
  license: "license",
  licenseUrl: "licenseUrl",
  sourceUrl: "sourceUrl",
};

/** "SA" as its own token, so "CC BY-SA 4.0" and "CC BY-NC-SA 3.0" match. */
const SHARE_ALIKE = /(^|[^A-Za-z])SA([^A-Za-z]|$)/;

/** True when there is anything to show in the credit line. */
export function hasCredit(image: CreditedImage): boolean {
  return Boolean(
    image.title.trim() || image.author.trim() || image.license.trim() || image.sourceUrl.trim(),
  );
}

/** Names of the credit fields that are still empty. */
export function missingCreditFields(image: CreditedImage): string[] {
  return (Object.keys(FIELD_LABELS) as (keyof typeof FIELD_LABELS)[])
    .filter((key) => !image[key].trim())
    .map((key) => FIELD_LABELS[key]);
}

function ExternalLink({
  href,
  linkClass,
  children,
}: {
  href: string;
  linkClass: string;
  children: React.ReactNode;
}) {
  return (
    <a
      href={href}
      target="_blank"
      rel="noopener noreferrer"
      className={linkClass}
    >
      {children}
    </a>
  );
}

export function ImageCredit({
  image,
  variant = "inherit",
  as: Tag = "p",
  className,
}: {
  image: CreditedImage;
  variant?: Variant;
  as?: "p" | "figcaption";
  className?: string;
}) {
  if (!hasCredit(image)) return null;

  const { text, link } = VARIANT_CLASS[variant];
  const title = image.title.trim();
  const author = image.author.trim();
  const license = image.license.trim();
  const changes = (image.changes ?? "").trim();
  const sourceUrl = image.sourceUrl.trim();
  const licenseUrl = image.licenseUrl.trim();

  // Foto: „<title>“ von <author>, <license>, <changes>
  const titleNode = title ? (
    <>
      „{sourceUrl ? <ExternalLink href={sourceUrl} linkClass={link}>{title}</ExternalLink> : title}“
    </>
  ) : sourceUrl ? (
    <ExternalLink href={sourceUrl} linkClass={link}>
      Quelle
    </ExternalLink>
  ) : null;
  const licenseNode = license ? (
    licenseUrl ? (
      <ExternalLink href={licenseUrl} linkClass={link}>
        {license}
      </ExternalLink>
    ) : (
      license
    )
  ) : null;
  const changesText = changes
    ? SHARE_ALIKE.test(license)
      ? `${changes} (Ausschnitt ebenfalls unter ${license})`
      : changes
    : "";
  const tail = [licenseNode, changesText].filter(Boolean);

  return (
    <Tag className={cn("text-xs leading-relaxed", text, className)}>
      Foto:{titleNode && <> {titleNode}</>}
      {author && <> von {author}</>}
      {tail.map((part, i) => (
        <span key={i}>
          {i === 0 && !titleNode && !author ? " " : ", "}
          {part}
        </span>
      ))}
    </Tag>
  );
}

/**
 * Development-only notice that a picture with `src` set still lacks credit
 * fields. Renders nothing in production or when the credit is complete.
 * `subject` names the picture in the message, e.g. a cinema or post title.
 */
export function ImageCreditWarning({
  image,
  subject,
  className,
}: {
  image: CreditedImage;
  subject: string;
  className?: string;
}) {
  const missing = missingCreditFields(image);
  if (process.env.NODE_ENV === "production" || missing.length === 0) return null;

  return (
    <DevWarning className={className}>
      {`Bildnachweis für „${subject}“ unvollständig, es fehlt: ${missing.join(", ")}`}
    </DevWarning>
  );
}
