import { getVenue } from "@/lib/imaxScreens";
import { DevWarning } from "@/components/blog/DevWarning";
import { TEXT_COLUMN } from "@/components/blog/postLayout";

/**
 * Source line for ONE cinema, read from `sources` in `lib/imaxScreens.ts`.
 * Usage in a post, directly under the size comparison:
 * `<CinemaSources cinema="traumpalast-leonberg" />`.
 *
 *   Quellen: <label> (<note>), <label>, ...
 *
 * Each label is an external link (new tab). Same small muted style as the
 * image credits. Renders nothing when there are no sources, except in
 * development: a cinema with verified dimensions must have a source, so a
 * visible warning marks the ones that lack it.
 */

const LINK_CLASS = "underline underline-offset-2 hover:text-foreground";

export function CinemaSources({ cinema }: { cinema: string }) {
  const venue = getVenue(cinema);
  const sources = venue.sources ?? [];
  // Only flat screens carry `verified` (the Speyer dome has no dimensions).
  const verified = "verified" in venue && venue.verified === true;
  // The size comparison above ends with a 2rem margin; pull the line up under
  // it. Venues without a chart (the dome) follow plain text instead.
  const spacing = "widthM" in venue ? "-mt-5 mb-8" : "mb-8";

  if (sources.length === 0) {
    if (!verified) return null;
    return (
      <div className={`${TEXT_COLUMN} ${spacing}`}>
        <DevWarning>
          {`„${venue.cinema}“ ist als verifiziert markiert, hat aber keine Quellen (sources in lib/imaxScreens.ts)`}
        </DevWarning>
      </div>
    );
  }

  return (
    <p className={`${TEXT_COLUMN} ${spacing} text-xs leading-relaxed text-muted-foreground`}>
      Quellen:{" "}
      {sources.map((source, i) => (
        <span key={source.url}>
          {i > 0 && ", "}
          <a href={source.url} target="_blank" rel="noopener noreferrer" className={LINK_CLASS}>
            {source.label}
          </a>
          {source.note && ` (${source.note})`}
        </span>
      ))}
    </p>
  );
}
