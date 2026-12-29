import { cn } from "@/lib/utils";
import type { CinemaImage } from "@/types/cinema";
import type { ImageCreditEntry } from "@/lib/imageCredits";

const LINK_CLASS =
  "underline decoration-current/40 underline-offset-2 hover:decoration-current focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary rounded-sm";

/** External link that opens in a new tab (and can't reach back via `window.opener`). */
export function ExternalLink({
  href,
  className,
  children,
  ...rest
}: React.ComponentProps<"a"> & { href: string }) {
  return (
    <a
      href={href}
      target="_blank"
      rel="noopener noreferrer"
      className={cn(LINK_CLASS, className)}
      {...rest}
    >
      {children}
    </a>
  );
}

/**
 * Photo credit for one approved image: author, license (linked to the license
 * text when there is a link, plain text otherwise, e.g. public domain), and a
 * link to the Commons file page.
 *
 * Author, license and source link are guaranteed by `toDisplayImages`; an image
 * without them never reaches the UI. The author is already
 * coalesce(author_override, author).
 *
 * `compact` is the one-line badge on the detail panel's hero image: only the
 * author truncates, so license and arrow stay visible however long the name is.
 * Without it, the full sentence for the lightbox wraps:
 * "Foto: Author · CC BY-SA 3.0 · Quelle: Wikimedia Commons ↗".
 */
export function CinemaImageCredit({
  image,
  compact = false,
  className,
}: {
  image: CinemaImage;
  compact?: boolean;
  className?: string;
}) {
  const { author, license, license_url: licenseUrl, source_url: sourceUrl } = image;

  const licenseNode = licenseUrl ? (
    <ExternalLink
      href={licenseUrl}
      className={compact ? "shrink-0" : undefined}
      aria-label={`Lizenz ${license} (öffnet in neuem Tab)`}
    >
      {license}
    </ExternalLink>
  ) : (
    <span className={compact ? "shrink-0" : undefined}>{license}</span>
  );

  if (compact) {
    return (
      <div className={cn("flex items-center gap-1", className)}>
        <span className="truncate">Foto: {author}</span>
        <span aria-hidden>·</span>
        {licenseNode}
        <ExternalLink
          href={sourceUrl}
          className="ml-0.5 shrink-0 px-0.5"
          aria-label="Bildquelle auf Wikimedia Commons (öffnet in neuem Tab)"
          title="Bildquelle auf Wikimedia Commons"
        >
          ↗
        </ExternalLink>
      </div>
    );
  }

  return (
    <p className={cn("leading-relaxed", className)}>
      Foto: {author} · {licenseNode} · Quelle:{" "}
      <ExternalLink href={sourceUrl}>Wikimedia Commons ↗</ExternalLink>
    </p>
  );
}

/**
 * The credit as one line of text, for the credits dialog and the detail view's
 * badge. Reads the shared `ImageCreditEntry`, so both always say the same.
 *
 * - Photo:       "Foto: <Autor ↗> · <Lizenz>"
 * - Placeholder: "Symbolbild · Foto: <Autor> auf Pexels ↗"
 *   (without a known photographer: "Symbolbild · Foto auf Pexels ↗")
 *
 * With `compact` only the author truncates (one-line badge on the hero image).
 */
export function ImageCreditLine({
  entry,
  compact = false,
  className,
}: {
  entry: ImageCreditEntry;
  compact?: boolean;
  className?: string;
}) {
  const { author, license, licenseUrl, sourceUrl, isPlaceholder } = entry;
  const arrow = sourceUrl ? (
    <ExternalLink
      href={sourceUrl}
      className="shrink-0 px-0.5"
      aria-label={`Bildquelle${isPlaceholder ? " auf Pexels" : ""} (öffnet in neuem Tab)`}
    >
      ↗
    </ExternalLink>
  ) : null;

  if (isPlaceholder) {
    return (
      <p className={cn(compact ? "flex items-center gap-1" : "leading-relaxed", className)}>
        <span className="shrink-0">Symbolbild</span>
        <span aria-hidden> · </span>
        <span className={compact ? "truncate" : undefined}>
          {author ? `Foto: ${author} auf Pexels` : "Foto auf Pexels"}
        </span>
        {arrow}
      </p>
    );
  }

  const authorNode = sourceUrl ? (
    <ExternalLink href={sourceUrl} className={compact ? "truncate" : undefined}>
      {author}
    </ExternalLink>
  ) : (
    <span className={compact ? "truncate" : undefined}>{author}</span>
  );
  const licenseNode = license ? (
    licenseUrl ? (
      <ExternalLink
        href={licenseUrl}
        className={compact ? "shrink-0" : undefined}
        aria-label={`Lizenz ${license} (öffnet in neuem Tab)`}
      >
        {license}
      </ExternalLink>
    ) : (
      <span className={compact ? "shrink-0" : undefined}>{license}</span>
    )
  ) : null;

  return (
    <p className={cn(compact ? "flex items-center gap-1" : "leading-relaxed", className)}>
      <span className={compact ? "flex min-w-0 gap-1" : undefined}>
        <span className="shrink-0">Foto:</span> {authorNode}
      </span>
      {licenseNode && (
        <>
          <span aria-hidden> · </span>
          {licenseNode}
        </>
      )}
      {arrow}
    </p>
  );
}
