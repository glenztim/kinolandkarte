import {
  HUMAN_HEIGHT_M,
  REFERENCE_SCREEN,
  getScreen,
  type ScreenDimensions,
} from "@/lib/imaxScreens";
import { HUMAN_ASPECT, HumanSymbol, formatNumber } from "@/components/blog/imaxChartShared";

/**
 * Size comparison for ONE cinema: its screen next to the typical reference
 * screen and a 1.75 m person, bottom-aligned on a common ground line.
 * Usage in a post: `<ImaxScreenCompare cinema="traumpalast-leonberg" />`.
 *
 * Same visual language as the overview (`ImaxScreens`): viewBox in meters,
 * solid outline = verified dimensions, dashed = estimate or unconfirmed.
 * All data comes from `lib/imaxScreens.ts`; the slug is looked up there and an
 * unknown slug throws, so a typo fails the build instead of rendering nothing.
 *
 * Unlike the overview this chart is NOT fixed to a pixel-per-meter scale: the
 * viewBox is fitted to the two screens and the SVG fills the column width, so
 * the person stays visible even next to the biggest hall. Because of that, the
 * scale differs from chart to chart; the caption says so.
 */

const MARGIN_LEFT_M = 6.5; // room for the height-axis labels and the first person
const MARGIN_RIGHT_M = 2;
const GAP_M = 3.5; // the second person stands in this gap
const GRID_STEP_Y_M = 5;
const GRID_STEP_X_M = 10;

function Swatch({ verified, reference }: { verified: boolean; reference?: boolean }) {
  const color = reference
    ? "border-muted-foreground bg-foreground/5"
    : "border-primary bg-primary/15";
  return (
    <span
      aria-hidden="true"
      className={`inline-block h-3 w-5 shrink-0 rounded-sm border-2 ${
        verified ? "border-solid" : "border-dashed"
      } ${color}`}
    />
  );
}

function Dimensions({ screen }: { screen: ScreenDimensions }) {
  const approx = screen.verified ? "" : "≈ ";
  const area = Math.round(screen.widthM * screen.heightM);
  return (
    <>
      {approx}
      {formatNumber(screen.widthM)} × {formatNumber(screen.heightM)} m ({approx}
      {formatNumber(area)} m²)
    </>
  );
}

export function ImaxScreenCompare({ cinema }: { cinema: string }) {
  const screen = getScreen(cinema);
  const ref = REFERENCE_SCREEN;

  const refX = MARGIN_LEFT_M;
  const screenX = refX + ref.widthM + GAP_M;
  const totalWidth = Math.round((screenX + screen.widthM + MARGIN_RIGHT_M) * 100) / 100;

  const tallest = Math.max(ref.heightM, screen.heightM);
  const gridTop = Math.ceil(tallest / GRID_STEP_Y_M) * GRID_STEP_Y_M;
  // Stroke and text sizes follow the chart width, since the SVG is scaled to fit.
  const strokeW = totalWidth / 220;
  const dash = `${strokeW * 4} ${strokeW * 2.4}`;
  const axisFont = Math.max(1, totalWidth * 0.02);

  // Leave room above the top grid line for its label.
  const viewTop = -(gridTop + axisFont + 1);
  const viewHeight = -viewTop + 1;

  const humanWidth = HUMAN_HEIGHT_M * HUMAN_ASPECT;
  const humanId = `imax-compare-human-${screen.slug}`;
  const titleId = `imax-compare-title-${screen.slug}`;

  const yTicks: number[] = [];
  for (let m = GRID_STEP_Y_M; m <= gridTop; m += GRID_STEP_Y_M) yTicks.push(m);
  const xTicks: number[] = [];
  for (let m = MARGIN_LEFT_M; m <= totalWidth; m += GRID_STEP_X_M) xTicks.push(m);

  const items = [
    { s: ref, x: refX, isReference: true },
    { s: screen, x: screenX, isReference: false },
  ];

  return (
    <figure className="mx-auto my-8 w-full max-w-[700px]">
      <div className="overflow-hidden rounded-lg border border-border bg-card">
        <svg
          viewBox={`0 ${viewTop} ${totalWidth} ${viewHeight}`}
          className="block h-auto w-full"
          role="img"
          aria-labelledby={titleId}
        >
          {/* A single string child: React 19 drops <title> content that is split
              into several children, which breaks hydration. */}
          <title id={titleId}>
            {`Größenvergleich: ${screen.cinema}, ${screen.city} (${screen.verified ? "" : "ca. "}${formatNumber(screen.widthM)} × ${formatNumber(screen.heightM)} m) neben einem typischen Kinosaal (${formatNumber(ref.widthM)} × ${formatNumber(ref.heightM)} m, Annahme) und einer ${formatNumber(HUMAN_HEIGHT_M)} Meter großen Person.`}
          </title>

          <defs>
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
                fontSize={axisFont}
                className="fill-muted-foreground"
              >
                {m} m
              </text>
            ))}
          </g>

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

          {items.map(({ s, x, isReference }) => (
            <g key={isReference ? "reference" : s.cinema}>
              <use
                href={`#${humanId}`}
                x={x - humanWidth - 0.9}
                y={-HUMAN_HEIGHT_M}
                width={humanWidth}
                height={HUMAN_HEIGHT_M}
                className="fill-foreground/70"
              />
              {/* Dashed outline = unverified figure or an assumption. */}
              <rect
                x={x}
                y={-s.heightM}
                width={s.widthM}
                height={s.heightM}
                rx={0.3}
                strokeWidth={strokeW}
                strokeDasharray={s.verified ? undefined : dash}
                className={
                  isReference
                    ? "fill-foreground/5 stroke-muted-foreground"
                    : "fill-primary/15 stroke-primary"
                }
              />
            </g>
          ))}
        </svg>
      </div>

      <figcaption className="mt-3 space-y-2 text-xs leading-relaxed text-muted-foreground">
        <ul className="space-y-1">
          <li className="flex items-center gap-2">
            <Swatch verified={ref.verified} reference />
            <span>
              <span className="font-semibold text-foreground">{ref.cinema}</span> (Annahme):{" "}
              <Dimensions screen={ref} />
            </span>
          </li>
          <li className="flex items-center gap-2">
            <Swatch verified={screen.verified} />
            <span>
              <span className="font-semibold text-foreground">
                {screen.cinema}, {screen.city}
              </span>
              : <Dimensions screen={screen} />
              {screen.verified ? "" : " – Maße nicht bestätigt"}
            </span>
          </li>
        </ul>
        <p>
          Beide Leinwände und die Person ({formatNumber(HUMAN_HEIGHT_M)} m) sind in dieser Grafik
          im selben Maßstab gezeichnet, das Raster zeigt Meter. Der Maßstab ist auf jede Grafik
          einzeln angepasst; die Größen verschiedener Grafiken lassen sich daher nur über die
          Zahlen vergleichen, nicht über die Pixel.
        </p>
      </figcaption>
    </figure>
  );
}
