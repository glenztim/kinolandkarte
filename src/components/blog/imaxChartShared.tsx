/**
 * Pieces shared by the IMAX charts (`ImaxScreens` overview and the per-cinema
 * `ImaxScreenCompare`), so the person silhouette and number format exist once.
 */

/** Human symbol is drawn in a 32 × 100 box (see <HumanSymbol>). */
export const HUMAN_ASPECT = 32 / 100;

const nf = new Intl.NumberFormat("de-DE", { maximumFractionDigits: 2 });
export const formatNumber = (value: number) => nf.format(value);

/**
 * One flat human silhouette, to be placed with `<use href="#id">`.
 * Render it inside `<defs>` of an SVG; the id must be unique per SVG element
 * tree on the page when the SVGs differ, and may be shared when identical.
 */
export function HumanSymbol({ id }: { id: string }) {
  return (
    <symbol id={id} viewBox="0 0 32 100">
      <circle cx="16" cy="9" r="8.5" />
      <rect x="5" y="20" width="22" height="42" rx="7" />
      <rect x="9" y="58" width="6" height="42" rx="2" />
      <rect x="17" y="58" width="6" height="42" rx="2" />
    </symbol>
  );
}
