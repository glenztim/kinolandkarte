import { safeWebsiteUrl } from "@/lib/admin/urls";
import type { ResearchKey, VerifyValues } from "@/lib/admin/verifyFields";

/** One toggle's worth of research data, prepared on the server in page.tsx. */
export interface ResearchRow {
  key: ResearchKey;
  label: string;
  feature: {
    value: boolean;
    confidence: number;
    scope: "cinema" | "chain_or_domain" | null;
    evidence: { sourceUrl: string; snippet: string }[];
  } | null;
  /** Set when the research import changed this value in the database. */
  importChange: { from: boolean | string | null; to: boolean | string | null } | null;
}

const yesNo = (value: boolean) => (value ? "yes" : "no");

/** true/false -> yes/no, null -> none, a 3D brand -> itself. */
const show = (value: boolean | string | null) =>
  typeof value === "boolean" ? yesNo(value) : (value ?? "none");

/** Is this attribute currently switched on in the form? (For 3D: any brand counts.) */
const isOn = (values: VerifyValues, key: ResearchKey) =>
  key === "has_3d" ? values.has_3d !== null : values[key];

/**
 * Shows what the research pipeline found for this cinema, next to the toggles.
 * Rows where the research disagrees with your CURRENT toggle come first, so
 * the thing to check is at the top. Read the snippet: the pipeline matches
 * keywords, so a snippet can mention IMAX without the cinema having it
 * (a site-wide format legend, a film title, "keine Vorstellungen" next to a format...).
 */
export function ResearchPanel({
  available,
  rows,
  values,
}: {
  available: boolean;
  rows: ResearchRow[];
  values: VerifyValues;
}) {
  const disagrees = (row: ResearchRow) => row.feature !== null && row.feature.value !== isOn(values, row.key);
  const sorted = [...rows].sort((a, b) => Number(disagrees(b)) - Number(disagrees(a)));

  return (
    <details open className="rounded-lg border border-border p-3 text-sm">
      <summary className="cursor-pointer font-medium">Research evidence</summary>

      {!available && (
        <p className="mt-2 text-muted-foreground">
          Research output not found on this machine (data/cinema-research/…/sanitized.json).
        </p>
      )}
      {available && rows.length === 0 && (
        <p className="mt-2 text-muted-foreground">
          The pipeline found nothing for this cinema (no website, page unreadable, or no matching text).
        </p>
      )}

      <ul className="mt-2 space-y-3">
        {sorted.map((row) => (
          <li key={row.key}>
            <p>
              <strong>{row.label}</strong>{" "}
              {row.feature ? (
                <span className={disagrees(row) ? "text-amber-600" : "text-muted-foreground"}>
                  research says <strong>{yesNo(row.feature.value)}</strong> ·{" "}
                  {Math.round(row.feature.confidence * 100)}% ·{" "}
                  {row.feature.scope === "chain_or_domain" ? "chain-wide page" : "this cinema's page"}
                  {disagrees(row) && ` · your toggle: ${yesNo(isOn(values, row.key))}`}
                </span>
              ) : (
                <span className="text-muted-foreground">no research value</span>
              )}
            </p>

            {row.importChange && (
              <p
                className={
                  row.importChange.from === true && row.importChange.to === false
                    ? "text-destructive"
                    : "text-muted-foreground"
                }
              >
                The research import changed this in the database: {show(row.importChange.from)} →{" "}
                {show(row.importChange.to)}
                {row.importChange.from === true &&
                  row.importChange.to === false &&
                  " (switched OFF: check that the evidence really says no)"}
              </p>
            )}

            {row.feature?.evidence.map((e, i) => {
              const href = safeWebsiteUrl(e.sourceUrl);
              return (
                <blockquote key={i} className="mt-1 border-l-2 border-border pl-2 text-muted-foreground">
                  “{e.snippet.length > 240 ? `${e.snippet.slice(0, 240)}…` : e.snippet}”
                  {href && (
                    <>
                      {" "}
                      <a href={href} target="_blank" rel="noopener noreferrer" className="underline">
                        source
                      </a>
                    </>
                  )}
                </blockquote>
              );
            })}
          </li>
        ))}
      </ul>
    </details>
  );
}
