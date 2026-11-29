import {
  HUMAN_HEIGHT_M,
  IMAX_SCREENS,
  REFERENCE_SCREEN,
  type ScreenDimensions,
} from "@/lib/imaxScreens";
import { HUMAN_ASPECT, HumanSymbol, formatNumber } from "@/components/blog/imaxChartShared";

/**
 * To-scale comparison of the German IMAX screens, for the IMAX blog post.
 *
 * One inline SVG whose viewBox is in METERS: a rect of `widthM × heightM` is
 * literally that many units wide and tall, so scale is correct by construction.
 * The data lives in `lib/imaxScreens.ts`; nothing is hardcoded here except
 * layout constants (gaps, font sizes, pixels per meter).
 *
 * Server component, no state. It is registered in `mdxComponents.tsx`, so a
 * post can simply write `<ImaxScreens />`. The site is dark-only, so colors come
 * straight from the theme tokens (Tailwind `fill-*` / `stroke-*` utilities).
 */

/** Rendered size: 1 m in the viewBox = this many CSS px (sets how wide the scroll area is). */
const PX_PER_M = 8;

const MARGIN_LEFT_M = 6.5; // room for the height-axis labels and the first human
const MARGIN_RIGHT_M = 2;
const GAP_M = 3.5; // between neighbouring screens; the human stands in it
const GRID_STEP_Y_M = 5;
const GRID_STEP_X_M = 10;

const NAME_FONT_M = 1.5;
const SMALL_FONT_M = 1.25;
const NAME_LINE_M = 1.9;
const SMALL_LINE_M = 1.65;
/** Rough average glyph width as a fraction of the font size, used for wrapping. */
const CHAR_WIDTH_RATIO = 0.62;

/**
 * Fixed id rather than `useId()`: a generated id differed between the
 * prerendered HTML and the client payload and caused a hydration error (#418)
 * in production. A second chart on the same page would define an identical
 * symbol under the same id, which is harmless.
 */
const HUMAN_SYMBOL_ID = "imax-screens-human";
const TITLE_ID = "imax-screens-title";

function wrapLabel(text: string, maxChars: number): string[] {
  const lines: string[] = [];
  let current = "";
  for (const word of text.split(" ")) {
    const next = current ? `${current} ${word}` : word;
    if (next.length > maxChars && current) {
      lines.push(current);
      current = word;
    } else {
      current = next;
    }
  }
  if (current) lines.push(current);
  return lines;
}

interface PlacedScreen {
  screen: ScreenDimensions;
  isReference: boolean;
  x: number;
  nameLines: string[];
  /** y of the last label line's baseline, in meters below the ground line. */
  bottom: number;
}

function layoutScreens(): { placed: PlacedScreen[]; totalWidth: number; labelBottom: number } {
  // Smallest area first. The data file is already in this order; sorting here
  // keeps the chart right even if an entry is added out of order.
  const bySize = [...IMAX_SCREENS].sort(
    (a, b) => a.widthM * a.heightM - b.widthM * b.heightM,
  );
  const all = [
    { screen: REFERENCE_SCREEN, isReference: true },
    ...bySize.map((screen) => ({ screen, isReference: false })),
  ];

  let cursor = MARGIN_LEFT_M;
  let labelBottom = 0;
  const placed = all.map(({ screen, isReference }) => {
    const x = cursor;
    cursor += screen.widthM + GAP_M;

    const maxChars = Math.max(
      8,
      Math.floor((screen.widthM + GAP_M - 1) / (NAME_FONT_M * CHAR_WIDTH_RATIO)),
    );
    const nameLines = wrapLabel(screen.cinema, maxChars);
    // name lines, then city, dimensions and area (see the render below)
    const bottom = 2.6 + nameLines.length * NAME_LINE_M + 3 * SMALL_LINE_M;
    labelBottom = Math.max(labelBottom, bottom);
    return { screen, isReference, x, nameLines, bottom };
  });

  // Rounded so the viewBox attribute isn't littered with float noise.
  const totalWidth = Math.round((cursor - GAP_M + MARGIN_RIGHT_M) * 100) / 100;
  return { placed, totalWidth, labelBottom };
}

export function ImaxScreens() {
  const humanId = HUMAN_SYMBOL_ID;

  const { placed, totalWidth, labelBottom } = layoutScreens();
  const tallest = Math.max(REFERENCE_SCREEN.heightM, ...IMAX_SCREENS.map((s) => s.heightM));
  const gridTop = Math.ceil(tallest / GRID_STEP_Y_M) * GRID_STEP_Y_M;
  const viewTop = -(gridTop + 1.5);
  const viewHeight = -viewTop + labelBottom + 1;

  const humanWidth = HUMAN_HEIGHT_M * HUMAN_ASPECT;

  const yTicks: number[] = [];
  for (let m = GRID_STEP_Y_M; m <= gridTop; m += GRID_STEP_Y_M) yTicks.push(m);
  const xTicks: number[] = [];
  for (let m = MARGIN_LEFT_M; m <= totalWidth; m += GRID_STEP_X_M) xTicks.push(m);

  return (
    <figure className="my-10 w-full">
      <div
        role="region"
        aria-label="Maßstabsgetreuer Größenvergleich der IMAX-Leinwände in Deutschland (horizontal scrollbar)"
        tabIndex={0}
        className="overflow-x-auto rounded-lg border border-border bg-card focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none"
      >
        <svg
          viewBox={`0 ${viewTop} ${totalWidth} ${viewHeight}`}
          width={totalWidth * PX_PER_M}
          height={viewHeight * PX_PER_M}
          className="block max-w-none"
          role="img"
          aria-labelledby={TITLE_ID}
        >
          {/* A single string child: React 19 drops <title> content that is split
              into several text/expression children, which breaks hydration. */}
          <title id={TITLE_ID}>
            {`Maßstabsgetreuer Größenvergleich: ${IMAX_SCREENS.length} IMAX-Leinwände in Deutschland neben einem durchschnittlichen Kinosaal und einer ${formatNumber(HUMAN_HEIGHT_M)} Meter großen Person.`}
          </title>

          <defs>
            {/* One flat human silhouette, defined once and placed with <use>. */}
            <HumanSymbol id={humanId} />
          </defs>

          {/* Faint meter grid. Strokes stay 1px regardless of the viewBox scale. */}
          <g className="stroke-foreground/10" strokeWidth={1} aria-hidden="true">
            {yTicks.map((m) => (
              <line
                key={`y${m}`}
                x1={0}
                x2={totalWidth}
                y1={-m}
                y2={-m}
                vectorEffect="non-scaling-stroke"
              />
            ))}
            {xTicks.map((m) => (
              <line
                key={`x${m}`}
                x1={m}
                x2={m}
                y1={-gridTop}
                y2={0}
                vectorEffect="non-scaling-stroke"
              />
            ))}
          </g>
          <g aria-hidden="true">
            {yTicks.map((m) => (
              <text
                key={`yl${m}`}
                x={0.5}
                y={-m - 0.4}
                fontSize={SMALL_FONT_M}
                className="fill-muted-foreground"
              >
                {m} m
              </text>
            ))}
          </g>

          {/* Ground line */}
          <line
            x1={0}
            x2={totalWidth}
            y1={0}
            y2={0}
            className="stroke-foreground/30"
            strokeWidth={1}
            vectorEffect="non-scaling-stroke"
            aria-hidden="true"
          />

          {placed.map(({ screen, isReference, x, nameLines }) => {
            const area = screen.widthM * screen.heightM;
            const approx = screen.verified ? "" : "≈ ";
            let y = 2.6 + NAME_FONT_M;
            const nameY = nameLines.map((_, i) => y + i * NAME_LINE_M);
            y = nameY[nameY.length - 1] + SMALL_LINE_M;
            const cityY = y;
            const dimsY = cityY + SMALL_LINE_M;
            const areaY = dimsY + SMALL_LINE_M;

            return (
              <g key={`${screen.city}-${screen.cinema}`}>
                <title>
                  {`${screen.cinema}, ${screen.city}: ${approx}${formatNumber(screen.widthM)} × ${formatNumber(screen.heightM)} m (${screen.format})${screen.verified ? "" : ", nicht verifiziert"}`}
                </title>

                {/* Human, 1.75 m, standing in the gap to the left of the screen */}
                <use
                  href={`#${humanId}`}
                  x={x - humanWidth - 0.9}
                  y={-HUMAN_HEIGHT_M}
                  width={humanWidth}
                  height={HUMAN_HEIGHT_M}
                  className="fill-foreground/70"
                />

                {/* Screen: bottom-aligned on the common ground line.
                    Dashed outline = unverified figure or an assumption. */}
                <rect
                  x={x}
                  y={-screen.heightM}
                  width={screen.widthM}
                  height={screen.heightM}
                  rx={0.3}
                  strokeWidth={0.25}
                  strokeDasharray={screen.verified ? undefined : "0.9 0.6"}
                  className={
                    isReference
                      ? "fill-foreground/5 stroke-muted-foreground"
                      : "fill-primary/15 stroke-primary"
                  }
                />

                <text
                  fontSize={NAME_FONT_M}
                  fontWeight={600}
                  className="fill-foreground"
                >
                  {nameLines.map((line, i) => (
                    <tspan key={i} x={x} y={nameY[i]}>
                      {line}
                    </tspan>
                  ))}
                </text>
                <text x={x} y={cityY} fontSize={SMALL_FONT_M} className="fill-muted-foreground">
                  {screen.city}
                </text>
                <text
                  x={x}
                  y={dimsY}
                  fontSize={SMALL_FONT_M}
                  className="fill-foreground/90"
                  style={{ fontVariantNumeric: "tabular-nums" }}
                >
                  {approx}
                  {formatNumber(screen.widthM)} × {formatNumber(screen.heightM)} m
                </text>
                <text
                  x={x}
                  y={areaY}
                  fontSize={SMALL_FONT_M}
                  className="fill-muted-foreground"
                  style={{ fontVariantNumeric: "tabular-nums" }}
                >
                  {approx}
                  {formatNumber(Math.round(area))} m²
                </text>
              </g>
            );
          })}
        </svg>
      </div>

      <figcaption className="mt-3 space-y-2 text-xs leading-relaxed text-muted-foreground">
        <p className="flex flex-wrap items-center gap-x-5 gap-y-1">
          <span className="inline-flex items-center gap-2">
            <span className="inline-block h-3 w-5 rounded-sm border-2 border-solid border-primary bg-primary/15" />
            Maße aus verlässlicher Quelle bestätigt
          </span>
          <span className="inline-flex items-center gap-2">
            <span className="inline-block h-3 w-5 rounded-sm border-2 border-dashed border-primary bg-primary/15" />
            Schätzung oder Quellen widersprechen sich (≈)
          </span>
          <span className="inline-flex items-center gap-2">
            <span className="inline-block h-3 w-5 rounded-sm border-2 border-dashed border-muted-foreground bg-foreground/5" />
            Annahme für einen typischen Saal
          </span>
        </p>
        <p>
          Alle Leinwände und die Person ({formatNumber(HUMAN_HEIGHT_M)} m) sind im selben
          Maßstab gezeichnet; das Raster zeigt Meter. Die Kuppel in Speyer fehlt, weil sie
          sich nicht als Rechteck darstellen lässt. Wischen oder scrollen, um alle Säle zu
          sehen.
        </p>
      </figcaption>
    </figure>
  );
}
