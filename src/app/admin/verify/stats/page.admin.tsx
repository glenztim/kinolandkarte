import Link from "next/link";
import { assertAdminEnabled } from "@/lib/admin/guard";
import { MigrationMissingError } from "@/lib/admin/queue";
import { countVerified, formatLogged, loadLog, loadRecentlyReviewed, summarizeByField } from "@/lib/admin/stats";
import { verifyUrl } from "@/lib/admin/urls";
import { fieldLabel } from "@/lib/admin/verifyFields";

// Decided per request from the environment, never baked in at build time.
export const dynamic = "force-dynamic";

/** "How much did the scraping get wrong?" - read-only summary of the change log. */
export default async function StatsPage() {
  assertAdminEnabled();
  let log;
  let verified;
  let recent;
  try {
    [log, verified, recent] = await Promise.all([loadLog(), countVerified(), loadRecentlyReviewed(50)]);
  } catch (error) {
    if (error instanceof MigrationMissingError) {
      return <p>Run the migration first (see /admin/verify).</p>;
    }
    throw error;
  }

  const correctedCinemas = new Set(log.map((l) => l.cinema_id)).size;
  const percent = verified > 0 ? Math.round((correctedCinemas / verified) * 100) : 0;

  return (
    <div className="space-y-8">
      <header className="flex items-baseline justify-between">
        <h1 className="text-2xl font-semibold">Verification stats</h1>
        <Link href="/admin/verify" className="text-sm underline underline-offset-4">
          Back to queue
        </Link>
      </header>

      <p>
        <strong>{verified}</strong> cinemas reviewed, <strong>{correctedCinemas}</strong> of them
        needed at least one correction (<strong>{percent}%</strong>), <strong>{log.length}</strong>{" "}
        corrected values in total.
      </p>

      <section>
        <h2 className="mb-2 font-medium">Corrections per attribute</h2>
        <table className="w-full text-sm">
          <thead className="text-left text-muted-foreground">
            <tr>
              <th className="py-1">Attribute</th>
              <th>Corrections</th>
              <th>No → Yes (scraping missed it)</th>
              <th>Yes → No (scraping invented it)</th>
              <th>Other (3D brand change, tags added and removed)</th>
            </tr>
          </thead>
          <tbody>
            {summarizeByField(log).map((s) => (
              <tr key={s.field} className="border-t border-border">
                <td className="py-1">{fieldLabel(s.field)}</td>
                <td>{s.total}</td>
                <td>{s.turnedOn}</td>
                <td>{s.turnedOff}</td>
                <td>{s.other}</td>
              </tr>
            ))}
          </tbody>
        </table>
        {log.length === 0 && <p className="mt-2 text-sm text-muted-foreground">No corrections logged yet.</p>}
      </section>

      <section>
        <h2 className="mb-2 font-medium">Latest 50 changes</h2>
        <ul className="space-y-1 text-sm">
          {log.slice(0, 50).map((l, i) => (
            <li key={i}>
              <span className="text-muted-foreground">{new Date(l.changed_at).toLocaleString("de-DE")}</span>{" "}
              <Link href={verifyUrl({ cinema: l.cinema_id })} className="underline underline-offset-4">
                {l.cinemas?.name ?? l.cinema_id}
              </Link>{" "}
              ({l.cinemas?.city ?? "–"}): <strong>{fieldLabel(l.field)}</strong> {formatLogged(l.old_value)} →{" "}
              {formatLogged(l.new_value)}
            </li>
          ))}
        </ul>
      </section>

      <section>
        <h2 className="mb-1 font-medium">Recently reviewed (click to edit again)</h2>
        <p className="mb-2 text-sm text-muted-foreground">
          Includes cinemas you confirmed without changing anything, which the list above doesn&apos;t show.
        </p>
        <ul className="space-y-1 text-sm">
          {recent.map((c) => (
            <li key={c.id}>
              <span className="text-muted-foreground">{new Date(c.verified_at).toLocaleString("de-DE")}</span>{" "}
              <Link href={verifyUrl({ cinema: c.id })} className="underline underline-offset-4">
                {c.name}
              </Link>{" "}
              ({c.city ?? "–"})
            </li>
          ))}
        </ul>
      </section>
    </div>
  );
}
