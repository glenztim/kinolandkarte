"use client";

import { useRef, useState, type ComponentType } from "react";
import Image from "next/image";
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
} from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader } from "@/components/ui/card";
import { cn } from "@/lib/utils";
import { getFallbackImage } from "@/lib/cinemaFallbackImage";
import { IMAGE_VARIANT, getImageUrl } from "@/lib/imageUrl";
import { BLUR_DATA_URL } from "@/lib/imagePlaceholder";
import {
  PRIMARY_FORMAT_PRIORITY,
  canonicalizeTag,
  getFeatureDescription,
} from "@/lib/featureDescriptions";
import { CinemaFeatureSections } from "@/components/map/CinemaFeatures";
import { CinemaOpeningHours } from "@/components/map/CinemaOpeningHours";
import { CinemaImageCredit, ExternalLink, ImageCreditLine } from "@/components/map/CinemaImageCredit";
import { creditForPlaceholder } from "@/lib/imageCredits";
import { wikipediaHistoryUrl } from "@/lib/wikipediaCredit";
import { ImageLightbox } from "@/components/map/ImageLightbox";
import { ScoreBadge } from "@/components/map/ScoreBadge";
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
 * - Tag aliases (e.g. "iSens") are mapped to their canonical spelling
 *   ("iSense"); other spelling differences ("Dolby-Atmos" vs "Dolby Atmos")
 *   are not merged.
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
  const tags = new Set([
    ...fromFlags,
    ...(cinema.tags || []).map(canonicalizeTag),
  ]);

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
    <Card className="animate-in fade-in slide-in-from-left-4 flex h-full w-95 max-w-[90vw] flex-col gap-0 overflow-hidden border-border bg-card/70 p-0 backdrop-blur-xl duration-300 ease-out">
      <CardHeader className="border-b border-border bg-card/95 py-3 backdrop-blur-xl">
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

  // 1. Image Resolution & Error State
  const [hasError, setHasError] = useState(false);

  // The API returns only approved photos with complete attribution, primary
  // first (see toDisplayImages); a cinema without any gets an empty array.
  const lightboxImages = cinema.cinema_images;
  const primaryImage = lightboxImages[0];

  // Every approved photo except the hero.
  const galleryImages = lightboxImages.slice(1);

  // Lightbox state: `null` = closed, a number = open at that image. The hero
  // is index 0, the gallery follows, so the "+N weitere" badge opens at 1.
  // Mounting <ImageLightbox> opens the dialog; see that component.
  const [lightboxStart, setLightboxStart] = useState<number | null>(null);
  // The element that opened the lightbox, to hand focus back on close. A ref,
  // not state: changing it must not re-render anything.
  const lightboxTriggerRef = useRef<HTMLElement | null>(null);

  const openLightbox = (startIndex: number, trigger: HTMLElement) => {
    lightboxTriggerRef.current = trigger;
    setLightboxStart(startIndex);
  };
  const closeLightbox = () => {
    setLightboxStart(null);
    lightboxTriggerRef.current?.focus();
  };

  // Only ~7% of rows have a backfilled description, so null is the normal
  // case and the section is hidden entirely rather than showing an empty one.
  const wikipediaDescription = cinema.wikipedia_description?.trim();
  const wikipediaHistory = cinema.wikipedia_entry
    ? wikipediaHistoryUrl(cinema.wikipedia_entry)
    : null;

  // The panel shows the 800 px file from the bucket. If the cinema has no
  // approved photo, or the file failed to load, the category picture is used
  // (without credit badge, lightbox or "+N weitere").
  const heroPhotoSrc = primaryImage
    ? getImageUrl(primaryImage.storage_key, IMAGE_VARIANT.panel)
    : null;
  const hasPhoto = heroPhotoSrc !== null && !hasError;
  const heroImageSrc = hasPhoto ? heroPhotoSrc : getFallbackImage(cinema);

  // `fill` inside the fixed-height hero box (h-40, cropped with object-cover), so
  // nothing shifts while loading. The photo is `unoptimized`: the bucket file is
  // already resized, so Next's image optimizer is not involved. The category
  // fallback is a local file and still goes through the optimizer (`sizes` =
  // rendered width: the 380 px card on desktop, the full sheet width on mobile).
  // Lazy loading is next/image's default. `key` resets the component when it
  // swaps from the photo to the fallback.
  // Inside the lightbox button the button's aria-label names the control, so
  // the img is decorative there (alt=""); the plain fallback image keeps its alt.
  const heroImage = (
    <Image
      key={heroImageSrc}
      src={heroImageSrc}
      alt={hasPhoto ? "" : cinema.name}
      fill
      sizes="(min-width: 768px) 380px, 100vw"
      unoptimized={hasPhoto}
      placeholder={hasPhoto ? "blur" : "empty"}
      blurDataURL={primaryImage?.blur_data_url ?? BLUR_DATA_URL}
      onError={() => setHasError(true)}
      className={cn(
        "object-cover",
        hasPhoto && "filter contrast-110 brightness-95 saturate-85 sepia-[0.15]",
      )}
    />
  );

  const directionsHref =`https://www.google.com/maps/dir/?api=1&destination=${cinema.latitude},${cinema.longitude}`;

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
        {/* Featured pills: score grade, primary format, heritage status — moved
            above the image so they read as headline facts, not a caption. */}
        {(cinema.kino_score !== null || primaryFormat || heritageLabel) && (
          <div className="flex flex-wrap items-center gap-3 p-4 pb-0 text-sm">
            {cinema.kino_score !== null && (
              <div className="flex items-center gap-1.5">
                <span className="text-xs text-muted-foreground">Kinokarte-Score</span>
                <ScoreBadge score={cinema.kino_score} />
              </div>
            )}
            {primaryFormat && <Badge variant="default" shape="square">{primaryFormat}</Badge>}
            {heritageLabel && (
              <Badge
                variant="secondary"
                className="gap-1 border-primary/30 bg-primary/10 text-foreground"
                title={cinema.heritage_status ?? undefined}
              >
                <Landmark className="size-3" />
                {heritageLabel}
              </Badge>
            )}
          </div>
        )}
        {cinema.kino_score !== null && (
          <p className="px-4 pt-1.5 text-xs text-muted-foreground">
            Der Kinokarte-Score zeigt, wie besonders ein Kino ist, anhand von Formaten,
            Technik, Geschichte, Ausstattung und Beliebtheit.
          </p>
        )}

        {/* 2. Inset Wrapper (Paddings match the rest of the card content) */}
        <div className="p-4 pb-0">
          {/* 3. Hero Image Container */}
          <div className="relative h-40 w-full overflow-hidden rounded-lg bg-slate-900 light:bg-muted">
            {/* The photo itself is the click target for the lightbox. A real
                <button> (not an onClick on the img) so it is keyboard
                focusable. The badges below are siblings, not children: links
                and buttons must not be nested inside another button. */}
            {hasPhoto ? (
              <button
                type="button"
                onClick={(event) => openLightbox(0, event.currentTarget)}
                aria-label={`Foto von ${cinema.name} vergrößern`}
                aria-haspopup="dialog"
                className="absolute inset-0 cursor-zoom-in focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-primary"
              >
                {heroImage}
              </button>
            ) : (
              heroImage
            )}

            {/* 4. Tint overlay for photos only (not for the category picture) */}
            {hasPhoto && (
              <div className="absolute inset-0 bg-linear-to-t from-amber-950/40 via-transparent to-indigo-950/20 mix-blend-multiply pointer-events-none" />
            )}

            {/* "+N weitere Aufnahmen": opens the lightbox at the second photo. */}
            {galleryImages.length > 0 && (
              <button
                type="button"
                onClick={(event) => openLightbox(1, event.currentTarget)}
                aria-haspopup="dialog"
                className="absolute top-2 left-2 z-10 cursor-pointer rounded bg-black/60 px-2 py-0.5 text-[10px] whitespace-nowrap text-white/80 backdrop-blur-md transition-colors hover:bg-black/80 hover:text-white focus-visible:outline-2 focus-visible:outline-primary"
              >
                +{galleryImages.length} weitere{" "}
                {galleryImages.length === 1 ? "Aufnahme" : "Aufnahmen"}
              </button>
            )}

            {/* Attribution badge: author, license (link), Commons link (↗) */}
            {hasPhoto && primaryImage && (
              <div className="absolute right-2 bottom-2 z-10 max-w-[85%] rounded bg-black/60 px-2 py-0.5 text-[10px] text-white/80 backdrop-blur-md transition-colors hover:bg-black/80 hover:text-white">
                <CinemaImageCredit image={primaryImage} compact />
              </div>
            )}

            {/* Category picture: marked as such, with the stock photo's credit
                in the same place as the photo credit above. */}
            {!hasPhoto && (
              <div className="absolute right-2 bottom-2 z-10 max-w-[85%] rounded bg-black/60 px-2 py-0.5 text-[10px] text-white/80 backdrop-blur-md transition-colors hover:bg-black/80 hover:text-white">
                <ImageCreditLine
                  entry={creditForPlaceholder(cinema.id, cinema.name, heroImageSrc)}
                  compact
                />
              </div>
            )}
          </div>
        </div>

        {lightboxStart !== null && lightboxImages.length > 0 && (
          <ImageLightbox
            images={lightboxImages}
            startIndex={Math.min(lightboxStart, lightboxImages.length - 1)}
            title={cinema.name}
            onClose={closeLightbox}
          />
        )}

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
              Text (Auszug):{" "}
              {cinema.wikipedia_entry ? (
                <ExternalLink href={cinema.wikipedia_entry}>Wikipedia</ExternalLink>
              ) : (
                "Wikipedia"
              )}
              ,{" "}
              <ExternalLink href="https://creativecommons.org/licenses/by-sa/4.0/deed.de">
                CC BY-SA 4.0
              </ExternalLink>
              {wikipediaHistory && (
                <>
                  {" "}
                  ·{" "}
                  <ExternalLink
                    href={wikipediaHistory}
                    aria-label="Autoren des Wikipedia-Artikels (Versionsverlauf, öffnet in neuem Tab)"
                  >
                    Autoren ↗
                  </ExternalLink>
                </>
              )}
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
                        className="shrink-0 border-primary/30 bg-primary/10 text-foreground"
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
