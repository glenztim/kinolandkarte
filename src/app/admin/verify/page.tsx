import Link from "next/link";
import { buttonVariants } from "@/components/ui/button";
import {
  MigrationMissingError,
  buildQueue,
  listCities,
  listTags,
  loadAllCinemas,
  pickCurrent,
} from "@/lib/admin/queue";
import { getResearchIndex } from "@/lib/admin/research";
import { getSuspicionReasons } from "@/lib/admin/suspicion";
import { VERIFY_FIELDS, VERIFY_KEYS, type VerifyValues } from "@/lib/admin/verifyFields";
import { googleMapsUrl, safeWebsiteUrl, verifyUrl, type QueueMode } from "@/lib/admin/urls";
import type { ResearchRow } from "./ResearchPanel";
import { VerifyForm } from "./VerifyForm";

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
  const params = await searchParams;
  const city = firstValue(params.city);
  const mode: QueueMode = firstValue(params.mode) === "rating" ? "rating" : "suspicious";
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
  const queue = buildQueue(all, { city, mode, research });
  const reviewed = queue.filter((c) => c.verified_at).length;
  // An explicitly requested cinema wins, even if it is already reviewed or outside the city filter.
  const requested = cinemaId ? all.find((c) => c.id === cinemaId) : undefined;
  const current = requested ?? pickCurrent(queue, after);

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
            {reviewed} of {queue.length} reviewed
          </span>
          <Link href="/admin/verify/stats" className="underline underline-offset-4">
            Stats
          </Link>
        </div>
      </header>

      {/* A plain GET form: submitting it reloads this page with ?city=...&mode=... */}
      <form method="get" action="/admin/verify" className="flex flex-wrap items-end gap-3 text-sm">
        <label className="flex flex-col gap-1">
          City
          <select name="city" defaultValue={city ?? ""} className="h-8 rounded-lg border border-border bg-background px-2">
            <option value="">All cities</option>
            {listCities(all).map((c) => (
              <option key={c.city} value={c.city}>
                {c.city} ({c.count})
              </option>
            ))}
          </select>
        </label>
        <label className="flex flex-col gap-1">
          Order
          <select name="mode" defaultValue={mode} className="h-8 rounded-lg border border-border bg-background px-2">
            <option value="suspicious">Suspicious first, then rating count</option>
            <option value="rating">Rating count only</option>
          </select>
        </label>
        <button type="submit" className={buttonVariants({ variant: "outline" })}>
          Apply
        </button>
      </form>

      {current ? (
        <VerifyForm
          key={current.id} // new cinema => fresh form state
          cinema={{
            id: current.id,
            name: current.name,
            city: current.city,
            postcode: current.postcode,
            screenCount: current.screen_count,
            rating: current.google_rating,
            ratingsTotal: current.google_user_ratings_total,
            websiteUrl: safeWebsiteUrl(current.website),
            mapsUrl: googleMapsUrl({
              name: current.name,
              city: current.city,
              latitude: current.latitude,
              longitude: current.longitude,
              googlePlaceId: current.metadata?.google_place_id ?? null,
            }),
          }}
          initialValues={Object.fromEntries(
            VERIFY_KEYS.map((key) => [key, current[key]]),
          ) as unknown as VerifyValues}
          tagSuggestions={listTags(all)}
          initialNotes={current.verified_notes ?? ""}
          reasons={getSuspicionReasons(current, researchInfo)}
          research={{ available: research !== null, rows: researchRows }}
          queue={{ city, mode }}
          alreadyReviewedAt={requested?.verified_at ?? null}
        />
      ) : (
        <div className="rounded-xl border border-border p-6">
          <p className="font-medium">Everything in this queue is reviewed.</p>
          <p className="mt-1 text-sm text-muted-foreground">
            Pick another city, or look at the{" "}
            <Link href="/admin/verify/stats" className="underline">stats</Link>.
          </p>
          <Link href={verifyUrl({ mode })} className={buttonVariants({ variant: "outline" }) + " mt-4"}>
            Back to all cities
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
