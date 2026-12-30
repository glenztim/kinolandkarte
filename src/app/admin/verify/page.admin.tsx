import Link from "next/link";
import { buttonVariants } from "@/components/ui/button";
import { assertAdminEnabled } from "@/lib/admin/guard";
import {
  MigrationMissingError,
  buildQueue,
  countFlags,
  listCities,
  listQuickTags,
  listTags,
  loadAllCinemas,
  matchesSelection,
  matchesStatus,
  pickCurrent,
} from "@/lib/admin/queue";
import { loadReviewPhotos } from "@/lib/admin/photos";
import { getResearchIndex } from "@/lib/admin/research";
import { getSuspicionReasons } from "@/lib/admin/suspicion";
import { VERIFY_FIELDS, VERIFY_KEYS, type VerifyValues } from "@/lib/admin/verifyFields";
import { googleMapsUrl, parseFilters, safeWebsiteUrl, verifyUrl } from "@/lib/admin/urls";
import { FilterBar } from "./FilterBar";
import { PhotoReview } from "./PhotoReview";
import type { ResearchRow } from "./ResearchPanel";
import { VerifyForm } from "./VerifyForm";

// Decided per request from the environment, never baked in at build time.
export const dynamic = "force-dynamic";

type SearchParams = Promise<Record<string, string | string[] | undefined>>;

/** Query params can be string | string[] | undefined; we want a plain string. */
function firstValue(v: string | string[] | undefined): string | undefined {
  return (Array.isArray(v) ? v[0] : v) || undefined;
}

/**
 * Server Component: runs on the server on every request, loads the queue
 * from Supabase, decides which cinema is next, and hands the result to the
 * interactive <VerifyForm> (a Client Component).
 */
export default async function VerifyPage({ searchParams }: { searchParams: SearchParams }) {
  assertAdminEnabled();
  const params = await searchParams;
  const filters = parseFilters(params); // city, order, "has" chips, tags, status: all from the URL
  const after = firstValue(params.after);
  const cinemaId = firstValue(params.cinema); // "show exactly this one" (Back button, stats links)

  let all;
  try {
    all = await loadAllCinemas();
  } catch (error) {
    if (error instanceof MigrationMissingError) return <MigrationNotice />;
    throw error;
  }

  const research = getResearchIndex(); // null if the pipeline output isn't on this machine
  // `ordered` = the city's cinemas in queue order. The rest of the filters are applied on top:
  //   selection = passes the "Has" chips and tag filter (progress is counted over this),
  //   queue     = selection AND the status filter (what Save & Next / Skip walk through).
  const ordered = buildQueue(all, { city: filters.city, mode: filters.mode, research });
  const selection = ordered.filter((c) => matchesSelection(c, filters));
  const inQueue = (c: (typeof all)[number]) => matchesSelection(c, filters) && matchesStatus(c, filters.status);
  const reviewedInSelection = selection.filter((c) => c.verified_at).length;
  const reviewedOverall = all.filter((c) => c.verified_at).length;
  // An explicitly requested cinema wins, even if it is reviewed or outside the filters.
  const requested = cinemaId ? all.find((c) => c.id === cinemaId) : undefined;
  const current = requested ?? pickCurrent(ordered, after, inQueue);
  // With the photo filter on, the page shows the photo card instead of the data form.
  const photos = filters.photos && current ? await loadReviewPhotos(current.id) : null;
  const card = current && {
    id: current.id,
    name: current.name,
    city: current.city,
    postcode: current.postcode,
    websiteUrl: safeWebsiteUrl(current.website),
    mapsUrl: googleMapsUrl({
      name: current.name,
      city: current.city,
      latitude: current.latitude,
      longitude: current.longitude,
      googlePlaceId: current.metadata?.google_place_id ?? null,
    }),
  };

  // Research rows for the current cinema: only toggles the pipeline has something about.
  // (The pipeline knows "3D yes/no" but not the brand, so has_3d is one extra row.)
  const researchInfo = current ? research?.get(current.id) : undefined;
  const researchRows: ResearchRow[] = [...VERIFY_FIELDS, { key: "has_3d", label: "3D" } as const].flatMap((f) => {
    const feature = researchInfo?.features[f.key] ?? null;
    const importChange = researchInfo?.importChanges[f.key] ?? null;
    return feature || importChange ? [{ key: f.key, label: f.label, feature, importChange }] : [];
  });

  return (
    <div className="space-y-6">
      <header className="flex flex-wrap items-baseline justify-between gap-2">
        <h1 className="text-2xl font-semibold">Verify cinemas</h1>
        <div className="flex items-center gap-4 text-sm">
          <span className="font-medium tabular-nums">
            {filters.photos
              ? `${selection.reduce((n, c) => n + c.pending_photos, 0)} photos on ${selection.length} cinemas to review`
              : `${reviewedInSelection} of ${selection.length} reviewed`}
          </span>
          <span className="text-xs text-muted-foreground tabular-nums">
            overall {reviewedOverall} of {all.length}
          </span>
          <Link href="/admin/verify/stats" className="underline underline-offset-4">
            Stats
          </Link>
        </div>
      </header>

      <FilterBar
        filters={filters}
        cities={listCities(all)}
        flagCounts={countFlags(ordered, filters)}
        allTags={listTags(all)}
        pendingPhotoCinemas={ordered.filter((c) => matchesSelection(c, { ...filters, photos: "pending" })).length}
      />

      {current && card && photos ? (
        <PhotoReview key={current.id} cinema={card} initialPhotos={photos} queue={filters} />
      ) : current && card ? (
        <VerifyForm
          key={current.id} // new cinema => fresh form state
          cinema={{
            ...card,
            screenCount: current.screen_count,
            rating: current.google_rating,
            ratingsTotal: current.google_user_ratings_total,
          }}
          initialValues={Object.fromEntries(
            VERIFY_KEYS.map((key) => [key, current[key]]),
          ) as unknown as VerifyValues}
          tagSuggestions={listTags(all)}
          quickTags={listQuickTags(all)}
          initialNotes={current.verified_notes ?? ""}
          reasons={getSuspicionReasons(current, researchInfo)}
          research={{ available: research !== null, rows: researchRows }}
          queue={filters}
          alreadyReviewedAt={requested?.verified_at ?? null}
        />
      ) : (
        <div className="rounded-xl border border-border p-6">
          <p className="font-medium">
            {selection.length === 0
              ? filters.photos
                ? "No photos waiting for review in this selection."
                : "No cinemas match these filters."
              : "Nothing left here: every cinema in this selection is done."}
          </p>
          <p className="mt-1 text-sm text-muted-foreground">
            Change the filters above, or look at the{" "}
            <Link href="/admin/verify/stats" className="underline">stats</Link>.
          </p>
          <Link href={verifyUrl({})} className={buttonVariants({ variant: "outline" }) + " mt-4"}>
            Reset filters
          </Link>
        </div>
      )}
    </div>
  );
}

function MigrationNotice() {
  return (
    <div className="rounded-xl border border-border p-6">
      <h1 className="text-xl font-semibold">Run the migrations first</h1>
      <p className="mt-2 text-sm">
        A database column this tool needs doesn&apos;t exist yet. In the Supabase dashboard (SQL
        editor) run the files in <code>supabase/migrations/</code> that you haven&apos;t run yet, oldest
        first, then reload this page:
      </p>
      <ul className="mt-2 list-disc pl-6 text-sm">
        <li>
          <code>20261110000000_add_cinema_verification.sql</code>: <code>verified_at</code>,{" "}
          <code>verified_notes</code> and the change log
        </li>
        <li>
          <code>20261129000000_add_cinema_screen_details_flag.sql</code>:{" "}
          <code>has_screen_details</code>
        </li>
      </ul>
    </div>
  );
}
