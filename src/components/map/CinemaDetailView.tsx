"use client";

import { useState, type ComponentType } from "react";
import {
  Armchair,
  ArrowLeft,
  Clapperboard,
  Globe,
  Landmark,
  MapPin,
  Navigation,
  Phone,
  Share2,
  Star,
} from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader } from "@/components/ui/card";
import { cn } from "@/lib/utils";
import { getFallbackImage } from "@/lib/cinemaFallbackImage";
import {
  PRIMARY_FORMAT_PRIORITY,
  getFeatureDescription,
} from "@/lib/featureDescriptions";
import { CinemaFeatureSections } from "@/components/map/CinemaFeatures";
import { CinemaOpeningHours } from "@/components/map/CinemaOpeningHours";
import type { CinemaDetails } from "@/types/cinema";
import { ScrollArea } from "../ui/scroll-area";

interface CinemaDetailViewProps {
  cinema: CinemaDetails | null;
  isLoading: boolean;
  onBack: () => void;
}

/**
 * Builds the one-line postal address ("Hauptstr. 5, 10115 Berlin") shown in
 * "Adresse & Kontakt" and used as the share text.
 *
 * Exists because the address is stored as four separate, individually
 * nullable OSM-derived columns, and gaps are common.
 *
 * Edge cases:
 * - Any missing part is skipped without leaving stray spaces or commas, so
 *   "10115 Berlin" or "Hauptstr." alone are valid results.
 * - A house number without a street still renders on its own ("5, Berlin").
 * - All four empty → `null`, which hides the address row entirely.
 */
function formatAddress(cinema: CinemaDetails): string | null {
  const streetLine = [cinema.street, cinema.housenumber]
    .filter(Boolean)
    .join(" ");
  const cityLine = [cinema.postcode, cinema.city].filter(Boolean).join(" ");
  const parts = [streetLine, cityLine].filter((part) => part.length > 0);
  return parts.length > 0 ? parts.join(", ") : null;
}

const FEATURE_FLAG_LABELS: Record<string, string> = {
  has_imax: "IMAX",
  has_70mm: "70mm",
  has_35mm: "35mm",
  has_dolby_atmos: "Dolby Atmos",
  has_dolby_cinema: "Dolby Cinema",
  has_4dx: "4DX",
  has_dbox: "D-BOX",
  has_screenx: "ScreenX",
};

/**
 * Collects every format/feature label for the "Ausstattung & Formate" list
 * and for picking the primary badge.
 *
 * Exists because the same information arrives through three channels: the
 * dedicated boolean columns (`has_imax`, `has_70mm`, …), the free-form
 * `tags` array, and `is_arthouse`. This merges them into one list.
 *
 * Edge cases:
 * - A feature present both as a flag and as a tag (e.g. `has_imax` plus
 *   "IMAX" in `tags`) appears once; the `Set` dedupes exact label matches.
 * - Labels that differ only in spelling ("Dolby-Atmos" vs "Dolby Atmos") are
 *   not merged.
 * - `tags` may be null.
 * - Order is flags first (in table order), then tags, then "Arthouse".
 *
 * The local `FEATURE_FLAG_LABELS` shadows the module-level record above;
 * only this local array is used.
 */
function getFeatureTags(cinema: CinemaDetails) {
  // 1. Explicitly type the tuple array to fix the implicit 'any' binding errors
  const FEATURE_FLAG_LABELS: [keyof CinemaDetails, string][] = [
    ["has_imax", "IMAX"],
    ["has_imax3d", "IMAX 3D"],
    ["has_70mm", "70mm"],
    ["has_35mm", "35mm"],
    ["has_dolby_atmos", "Dolby Atmos"],
    ["has_dolby_cinema", "Dolby Cinema"],
    ["has_4dx", "4DX"],
    ["has_dbox", "D-BOX"],
    ["has_screenx", "ScreenX"],
    ["has_laser_projection", "Laser"],
  ];

  // 2. Safely evaluate boolean flags (making sure not to invoke a string as a function)
  const fromFlags = FEATURE_FLAG_LABELS.filter(([key]) =>
    Boolean(cinema[key]),
  ).map(([, label]) => label);

  // 3. Combine with tags array, safely handling null/undefined values
  const tags = new Set([...fromFlags, ...(cinema.tags || [])]);

  if (cinema.is_arthouse) {
    tags.add("Arthouse");
  }

  return Array.from(tags);
}

/**
 * Picks the single headline format badge shown next to the rating: the
 * cinema's most notable format, not just its first tag.
 *
 * Ranking follows `PRIMARY_FORMAT_PRIORITY` (70mm > IMAX > Dolby Cinema …),
 * not the order of `tags`, so a 70mm + IMAX house always leads with "70mm".
 *
 * Edge cases:
 * - Matching is exact and case-sensitive against the labels
 *   `getFeatureTags` produces.
 * - Tags outside the priority list (e.g. "Arthouse") never become primary.
 * - No match → `null`, and the badge is omitted.
 */
function getPrimaryFormat(tags: string[]): string | null {
  return (
    PRIMARY_FORMAT_PRIORITY.find((format) => tags.includes(format)) ?? null
  );
}

/**
 * A cinema can combine several of these flags (a drive-in lot is technically
 * open-air too), so this picks the most specific one that actually applies —
 * a venue-type label is more informative than a generic one.
 *
 * Precedence: Autokino > Freiluftkino > Programmkino > Kino. That makes an
 * open-air arthouse screening a "Freiluftkino". With no flags set, it falls
 * back to plain "Kino", so the subtitle is never empty.
 */
function getCategoryLabel(cinema: CinemaDetails): string {
  if (cinema.is_drive_in) return "Autokino";
  if (cinema.is_open_air) return "Freiluftkino";
  if (cinema.is_arthouse) return "Programmkino";
  return "Kino";
}

/**
 * `inception` is a date column ("YYYY-01-01"); only the year is shown.
 *
 * Exists because the stored month/day are placeholders (the column is
 * year-precise in practice), and showing "1. Januar 1957" would claim
 * precision the data doesn't have.
 *
 * Edge cases:
 * - `null` or an empty string → `null` (the "seit …" segment is hidden).
 * - A non-numeric prefix → `NaN` → `null`.
 * - "0000-…" yields `0`. The caller renders with `inceptionYear && …`, so
 *   React would print a literal "0" in that case.
 * - Years before 1000 or negative years aren't handled: only the first four
 *   characters are read.
 */
function getInceptionYear(inception: string | null): number | null {
  if (!inception) return null;
  const year = Number(inception.slice(0, 4));
  return Number.isFinite(year) ? year : null;
}

/**
 * `heritage_status` is a free-text German heritage-register entry (e.g.
 * "Kulturdenkmal in Baden-Württemberg") — too long for a pill, so this keeps
 * just the register name; the full text stays available via the pill's
 * `title` tooltip.
 *
 * Edge cases:
 * - The prefix match is case-sensitive.
 * - Any other wording (e.g. "Denkmalgeschützt") is returned unshortened and
 *   may wrap the pill.
 * - `null` or an empty string → `null`, and the pill is hidden.
 */
function getHeritageLabel(status: string | null): string | null {
  if (!status) return null;
  if (status.startsWith("Kulturdenkmal")) return "Kulturdenkmal";
  if (status.startsWith("Baudenkmal")) return "Baudenkmal";
  return status;
}

export function CinemaDetailView({
  cinema,
  isLoading,
  onBack,
}: CinemaDetailViewProps) {
  return (
    <Card className="animate-in fade-in slide-in-from-left-4 flex h-full w-95 max-w-[90vw] flex-col gap-0 overflow-hidden border-white/10 bg-card/70 p-0 backdrop-blur-xl duration-300 ease-out">
      <CardHeader className="border-b border-white/10 bg-card/95 py-3 backdrop-blur-xl">
        <Button variant="ghost" size="sm" onClick={onBack} className="w-fit">
          <ArrowLeft />
          Zurück
        </Button>
      </CardHeader>

      <CardContent className="flex min-h-0 flex-1 flex-col p-0">
        <ScrollArea className="min-h-0 flex-1">
          
            <CinemaDetailContent cinema={cinema} isLoading={isLoading} />
        </ScrollArea>
      </CardContent>
    </Card>
  );
}

/**
 * The detail content (loading / error / full body) with no assumptions about
 * its container — the desktop card and the mobile sheet both render this.
 */
export function CinemaDetailContent({
  cinema,
  isLoading,
}: {
  cinema: CinemaDetails | null;
  isLoading: boolean;
}) {
  if (isLoading) {
    return (
      <p className="px-4 py-6 text-center text-sm text-muted-foreground">
        Lädt Ausstattung…
      </p>
    );
  }
  if (!cinema) {
    return (
      <p className="px-4 py-6 text-center text-sm text-muted-foreground">
        Dieses Kino konnte nicht geladen werden.
      </p>
    );
  }
  return <CinemaDetailBody cinema={cinema} />;
}

/**
 * The full detail layout for a loaded cinema. Split from
 * `CinemaDetailContent` so the hooks here (`hasError`) only run once data
 * exists, and so the early returns above stay hook-free.
 *
 * `hasError` is not reset when `cinema` changes, but the parent shows its
 * loading state between selections, which unmounts this component, so each
 * cinema starts with a fresh `hasError`.
 */
function CinemaDetailBody({ cinema }: { cinema: CinemaDetails }) {
  const address = formatAddress(cinema);
  const featureTags = getFeatureTags(cinema);
  const primaryFormat = getPrimaryFormat(featureTags);
  const category = getCategoryLabel(cinema);
  const inceptionYear = getInceptionYear(cinema.inception);
  const heritageLabel = getHeritageLabel(cinema.heritage_status);
  const hasStats = cinema.screen_count !== null || cinema.total_capacity !== null;
  //const primaryImage =
  //  cinema.cinema_images.find((image) => image.is_primary) ??
  //  cinema.cinema_images[0];
  //const heroImageSrc = primaryImage?.url ?? getFallbackImage(cinema);

  // 1. Image Resolution & Error State
  const [hasError, setHasError] = useState(false);
  const primaryImage =
    cinema.cinema_images.find((image) => image.is_primary) ??
    cinema.cinema_images[0];

  // Every image not used as the hero. `cinema_images` is the single source
  // for both the primary and the gallery (is_primary splits them), so this is
  // the data a future "alle Fotos" gallery renders — see the boundary below.
  const galleryImages = cinema.cinema_images.filter(
    (image) => image.id !== primaryImage?.id,
  );

  // Only ~7% of rows have a backfilled description, so null is the normal
  // case and the section is hidden entirely rather than showing an empty one.
  const wikipediaDescription = cinema.wikipedia_description?.trim();

  // If a primary image exists AND hasn't failed loading, treat it as a WikiData/remote image
  const isWikiDataImage = Boolean(primaryImage?.url) && !hasError;
  const heroImageSrc = isWikiDataImage
    ? primaryImage.url
    : getFallbackImage(cinema);

  // Extract attribution metadata from primaryImage
  const attributionSource = primaryImage?.source ?? "WikiData";
  const imageCaption = primaryImage?.caption ?? cinema.name;

  const directionsHref = `https://www.google.com/maps/dir/?api=1&destination=${cinema.latitude},${cinema.longitude}`;

  /**
   * "Teilen" action. Prefers the native share sheet (mobile, Safari); where
   * that doesn't exist it falls back to copying the URL, so the button never
   * does nothing on desktop browsers that have a clipboard API.
   *
   * Edge cases:
   * - Cancelling the share sheet rejects with `AbortError`; that, and a
   *   denied clipboard permission, are swallowed on purpose.
   * - The clipboard fallback gives no visual confirmation.
   * - Neither API available (insecure context, old browser): silent no-op.
   * - The shared URL is `window.location.href`, and selecting a cinema
   *   doesn't change the URL, so recipients land on the map, not on this
   *   cinema. Name and address travel only in `text`, which the clipboard
   *   path drops.
   */
  const handleShare = async () => {
    const shareData = {
      title: cinema.name,
      text: [cinema.name, address].filter(Boolean).join(" – "),
      url: window.location.href,
    };
    try {
      if (navigator.share) {
        await navigator.share(shareData);
      } else if (navigator.clipboard) {
        await navigator.clipboard.writeText(shareData.url);
      }
    } catch {
      // User cancelled the share sheet or clipboard access was denied —
      // nothing to recover from, just drop it.
    }
  };

  return (
    
    <div className="flex flex-col">
      {/* Header */}
      <div className="p-4 pb-0">
        <h2 className="text-lg font-semibold text-foreground ">
          {cinema.name}
        </h2>
        <p className="text-sm text-muted-foreground">
          {category}
          {cinema.city && ` • ${cinema.city}`}
          {inceptionYear && ` • seit ${inceptionYear}`}
        </p>
      </div>

      <div>
        {/* Featured pills: rating, primary format, heritage status — moved
            above the image so they read as headline facts, not a caption. */}
        {(cinema.google_rating !== null || primaryFormat || heritageLabel) && (
          <div className="flex flex-wrap items-center gap-3 p-4 pb-0 text-sm">
            {cinema.google_rating !== null && (
              <div className="flex items-center gap-1">
                <Star className="size-4 fill-primary text-primary" />
                <span className="font-medium text-foreground">
                  {cinema.google_rating.toFixed(1)}
                </span>
                {cinema.google_user_ratings_total !== null && (
                  <span className="text-muted-foreground">
                    ({cinema.google_user_ratings_total.toLocaleString("de-DE")})
                  </span>
                )}
              </div>
            )}
            {primaryFormat && <Badge variant="default" shape="square">{primaryFormat}</Badge>}
            {heritageLabel && (
              <Badge
                variant="secondary"
                className="gap-1 border-primary/30 bg-primary/10 text-white"
                title={cinema.heritage_status ?? undefined}
              >
                <Landmark className="size-3" />
                {heritageLabel}
              </Badge>
            )}
          </div>
        )}

        {/* 2. Inset Wrapper (Paddings match the rest of the card content) */}
        <div className="p-4 pb-0">
          {/* 3. Hero Image Container */}
          <div className="relative h-40 w-full overflow-hidden rounded-lg bg-slate-900">
            <img
              src={heroImageSrc}
              alt={primaryImage?.caption ?? cinema.name}
              onError={() => setHasError(true)}
              className={`h-full w-full object-cover ${
                isWikiDataImage
                  ? "filter contrast-110 brightness-95 saturate-85 sepia-[0.15]"
                  : ""
              }`}
            />

            {/* 4. Tint Overlay for WikiData images only */}
            {isWikiDataImage && (
              <div className="absolute inset-0 bg-linear-to-t from-amber-950/40 via-transparent to-indigo-950/20 mix-blend-multiply pointer-events-none" />
            )}

            {/*
              GALLERY BOUNDARY — the future "alle Fotos" viewer mounts here
              and renders `galleryImages`. Deliberately a static count badge
              for now rather than a button, so it surfaces that more photos
              exist without shipping a control that does nothing.
            */}
            {galleryImages.length > 0 && (
              <div className="absolute top-2 left-2 z-10 rounded bg-black/60 px-2 py-0.5 text-[10px] whitespace-nowrap text-white/80 backdrop-blur-md">
                +{galleryImages.length} weitere{" "}
                {galleryImages.length === 1 ? "Aufnahme" : "Aufnahmen"}
              </div>
            )}

            {/* WikiData Attribution Badge */}
            {isWikiDataImage && (
              <div
                className="absolute bottom-2 right-2 z-10 flex max-w-[80%] items-center gap-1 rounded bg-black/60 px-2 py-0.5 text-[10px] text-white/80 backdrop-blur-md transition-opacity hover:bg-black/80 hover:text-white"
                title={primaryImage?.caption ?? undefined}
              >
                <span className="truncate">Quelle: {imageCaption}</span>
                <a
                  href={primaryImage.url}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="ml-1 underline decoration-white/40 hover:decoration-white"
                >
                  ↗
                </a>
              </div>
            )}
          </div>
        </div>

        {/* Action Row */}
        <div className="grid grid-cols-4 gap-2 p-4">
          <ActionButton icon={Navigation} label="Route" href={directionsHref} />
          <ActionButton icon={Globe} label="Website" href={cinema.website} />
          <ActionButton
            icon={Phone}
            label="Anrufen"
            href={cinema.phone ? `tel:${cinema.phone}` : null}
          />
          <ActionButton icon={Share2} label="Teilen" onClick={handleShare} />
        </div>

        {/* Über dieses Kino */}
        {wikipediaDescription && (
          <section className="flex flex-col gap-2 p-5 bg-chart- rounded-xl">
            <h3 className="text-sm font-semibold text-foreground">
              Über dieses Kino
            </h3>
            <p className="text-sm leading-relaxed text-muted-foreground">
              {wikipediaDescription}
            </p>
            <p className="text-[10px] text-muted-foreground/70">
              Quelle: Wikipedia
            </p>
          </section>
        )}

        {/* Ausstattung & Formate */}
        {(featureTags.length > 0 || hasStats) && (
          <section className="flex flex-col gap-3 p-4">
            <h3 className="text-sm font-semibold text-foreground">
              Ausstattung &amp; Formate
            </h3>

            {/* Saal-/Sitzplatzzahl: plain facts, not premium formats — kept
                visually distinct from the badge list below (a muted stat
                row instead of a Badge) so they don't read as another format. */}
            {hasStats && (
              <div className="flex gap-4 rounded-lg bg-muted/40 px-3 py-2">
                {cinema.screen_count !== null && (
                  <div className="flex items-center gap-2">
                    <Clapperboard className="size-4 text-muted-foreground" />
                    <span className="text-sm font-semibold text-foreground">
                      {cinema.screen_count}
                    </span>
                    <span className="text-xs text-muted-foreground">
                      {cinema.screen_count === 1 ? "Saal" : "Säle"}
                    </span>
                  </div>
                )}
                {cinema.total_capacity !== null && (
                  <div className="flex items-center gap-2">
                    <Armchair className="size-4 text-muted-foreground" />
                    <span className="text-sm font-semibold text-foreground">
                      {cinema.total_capacity.toLocaleString("de-DE")}
                    </span>
                    <span className="text-xs text-muted-foreground">
                      Sitzplätze
                    </span>
                  </div>
                )}
              </div>
            )}

            {featureTags.length > 0 && (
              <ul className="flex flex-col gap-2">
                {featureTags.map((tag) => {
                  const { label, description, premium } =
                    getFeatureDescription(tag);
                  return (
                    <li key={tag} className="flex items-center gap-3">
                      <Badge
                        variant={premium ? "default" : "secondary"}
                        className="shrink-0 border-primary/30 bg-primary/10 text-white"
                        shape="square"
                      >
                        {label}
                      </Badge>
                      <span className="text-sm text-muted-foreground">
                        {description}
                      </span>
                    </li>
                  );
                })}
              </ul>
            )}
          </section>
        )}

        {/* Öffnungszeiten */}
        <CinemaOpeningHours
          rows={cinema.opening_hours_rows}
          meta={cinema.opening_hours}
        />

        {/* Ausstattung, Bezahlung & Barrierefreiheit */}
        <CinemaFeatureSections
          amenities={cinema.amenities}
          accessibility={cinema.accessibility}
        />

        {/* Rezensionen */}
        {cinema.reviews.length > 0 && (
          <section className="flex flex-col gap-2 p-4">
            <h3 className="text-sm font-semibold text-foreground">
              Rezensionen
            </h3>
            <div className="flex flex-col gap-2">
              {cinema.reviews.map((review) => (
                <Card key={review.id} className="bg-muted/40 p-3">
                  <p className="text-sm text-foreground">{review.content}</p>
                  <p className="mt-2 text-xs text-muted-foreground">
                    {review.author_name}
                  </p>
                </Card>
              ))}
            </div>
          </section>
        )}

        {/* Adresse & Kontakt */}
        {(address || cinema.website || cinema.phone) && (
          <section className="flex flex-col gap-2 p-4">
            <h3 className="text-sm font-semibold text-foreground">
              Adresse &amp; Kontakt
            </h3>
            <ul className="flex flex-col gap-2 text-sm text-muted-foreground">
              {address && (
                <li className="flex items-start gap-2">
                  <MapPin className="mt-0.5 size-4 shrink-0" />
                  <span>{address}</span>
                </li>
              )}
              {cinema.website && (
                <li className="flex items-start gap-2">
                  <Globe className="mt-0.5 size-4 shrink-0" />
                  <a
                    href={cinema.website}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="truncate text-primary hover:underline"
                  >
                    {cinema.website}
                  </a>
                </li>
              )}
              {cinema.phone && (
                <li className="flex items-center gap-2">
                  <Phone className="size-4 shrink-0" />
                  <span>{cinema.phone}</span>
                </li>
              )}
            </ul>
          </section>
        )}
      </div>
      
    </div>
  );
}

interface ActionButtonProps {
  icon: ComponentType<{ className?: string }>;
  label: string;
  href?: string | null;
  onClick?: () => void;
}

/**
 * One tile in the four-up action row (Route / Website / Anrufen / Teilen).
 *
 * Exists so the row keeps a fixed 4-column layout whatever data a cinema
 * has: a missing website or phone renders a disabled tile instead of
 * collapsing the grid and shifting the others.
 *
 * Mode is chosen in order:
 * - `href`: renders a link styled as a button. External links open in a new
 *   tab with `noopener noreferrer`; `tel:` links stay in the same tab, so the
 *   OS dialer handles them.
 * - `onClick`: renders a button.
 * - Neither, or a `null`/empty `href`: renders a disabled button.
 *
 * Passing both `href` and `onClick` means `onClick` is ignored.
 */
function ActionButton({ icon: Icon, label, href, onClick }: ActionButtonProps) {
  const content = (
    <>
      <Icon className="size-4" />
      <span className="text-xs">{label}</span>
    </>
  );

  const className = cn("h-auto flex-col gap-1 py-2");

  if (href) {
    return (
      <Button
        variant="secondary"
        nativeButton={false}
        className={className}
        render={
          <a
            href={href}
            target={href.startsWith("tel:") ? undefined : "_blank"}
            rel={href.startsWith("tel:") ? undefined : "noopener noreferrer"}
          />
        }
      >
        {content}
      </Button>
    );
  }

  if (onClick) {
    return (
      <Button variant="secondary" className={className} onClick={onClick}>
        {content}
      </Button>
    );
  }

  return (
    <Button variant="secondary" className={className} disabled>
      {content}
    </Button>
  );
}
