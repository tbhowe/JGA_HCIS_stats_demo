import type { ScaleLinear } from 'd3-scale';
import type { ReactNode } from 'react';
import { tailSegments, type Bins } from '../engine/bins';
import { fmtTick } from '../engine/format';
import { pmf } from '../engine/population';
import { normalPdf } from '../engine/stats';
import { C, T } from '../theme';
import type { Dot } from './Stage';

export interface Rect {
  x: number;
  y: number;
  w: number;
  h: number;
}

export type XScale = ScaleLinear<number, number>;

export function CardBg({ r, u, fill = C.card }: { r: Rect; u: number; fill?: string }) {
  return <rect x={r.x} y={r.y} width={r.w} height={r.h} rx={12 * u} fill={fill} />;
}

/** Horizontal axis: a 2 px baseline, tick labels, optional title. */
export function XAxis({
  x,
  y,
  ticks,
  u,
  format = fmtTick,
  title,
  x0,
  x1,
}: {
  x: XScale;
  y: number;
  ticks: number[];
  u: number;
  format?: (v: number, i: number) => string;
  title?: string;
  x0?: number;
  x1?: number;
}) {
  const [r0, r1] = x.range();
  const left = x0 ?? r0;
  const right = x1 ?? r1;
  return (
    <g>
      <line x1={left} x2={right} y1={y} y2={y} stroke={C.axis} strokeWidth={2 * u} />
      {ticks.map((t, i) => (
        <text key={t} x={x(t)} y={y + 22 * u} textAnchor="middle" fontSize={T.tick * u} fill={C.muted}>
          {format(t, i)}
        </text>
      ))}
      {title && (
        <text x={(left + right) / 2} y={y + 50 * u} textAnchor="middle" fontSize={T.label * u} fontWeight={600} fill={C.ink}>
          {title}
        </text>
      )}
    </g>
  );
}

/** Dashed dark vertical line: the true average (or "no difference"). */
export function RefLine({
  x,
  y0,
  y1,
  u,
  colour = C.ink,
  dash = true,
}: {
  x: number;
  y0: number;
  y1: number;
  u: number;
  colour?: string;
  dash?: boolean;
}) {
  return (
    <line
      x1={x}
      x2={x}
      y1={y0}
      y2={y1}
      stroke={colour}
      strokeWidth={2.5 * u}
      strokeDasharray={dash ? `${9 * u} ${6 * u}` : undefined}
    />
  );
}

export function Label({
  x,
  y,
  children,
  u,
  size = T.inPlot,
  weight = 700,
  fill = C.ink,
  anchor = 'start',
  halo = true,
  haloColour = C.card,
}: {
  x: number;
  y: number;
  children: ReactNode;
  u: number;
  size?: number;
  weight?: number;
  fill?: string;
  anchor?: 'start' | 'middle' | 'end';
  halo?: boolean;
  haloColour?: string;
}) {
  return (
    <text
      x={x}
      y={y}
      textAnchor={anchor}
      fontSize={size * u}
      fontWeight={weight}
      fill={fill}
      stroke={halo ? haloColour : undefined}
      strokeWidth={halo ? 5 * u : undefined}
      strokeLinejoin="round"
      paintOrder="stroke"
    >
      {children}
    </text>
  );
}

/** Rough text width for placement decisions (Poppins averages about 0.56 em per character). */
export function textWidth(s: string, px: number, bold = false): number {
  return s.length * px * (bold ? 0.6 : 0.56);
}

/** Bars of the population: share of appointments at each wait 0..maxDay. */
export function PopulationBars({ x, y, maxDay, u, fill = C.teal }: { x: XScale; y: ScaleLinear<number, number>; maxDay: number; u: number; fill?: string }) {
  const bw = barWidth(x(1) - x(0), u);
  const base = y(0);
  const bars = [];
  for (let k = 0; k <= maxDay; k++) {
    const top = y(pmf(k));
    bars.push(<rect key={k} x={x(k) - bw / 2} y={top} width={bw} height={Math.max(0, base - top)} fill={fill} />);
  }
  return <g>{bars}</g>;
}

/** Share of a sample at each whole-day wait, with waits above maxDay piled at the axis edge. */
export function sampleShares(waits: Int32Array, maxDay: number): { shares: number[]; over: number } {
  const counts = new Array(maxDay + 1).fill(0);
  let over = 0;
  for (const w of waits) {
    if (w > maxDay) over++;
    else counts[w]++;
  }
  return { shares: counts.map((c) => c / waits.length), over };
}

export function SampleBars({
  waits,
  x,
  y,
  maxDay,
  u,
  fill = C.teal,
}: {
  waits: Int32Array;
  x: XScale;
  y: ScaleLinear<number, number>;
  maxDay: number;
  u: number;
  fill?: string;
}) {
  const { shares, over } = sampleShares(waits, maxDay);
  const bw = barWidth(x(1) - x(0), u);
  const base = y(0);
  return (
    <g>
      {shares.map((s, k) =>
        s > 0 ? <rect key={k} x={x(k) - bw / 2} y={y(s)} width={bw} height={Math.max(1.5 * u, base - y(s))} fill={fill} /> : null,
      )}
      {over > 0 && <OverflowMarker x={x(maxDay) + 8 * u} y={base - 8 * u} u={u} side="right" />}
    </g>
  );
}

/** A small arrow at the axis edge for values clipped beyond it. */
export function OverflowMarker({ x, y, u, side }: { x: number; y: number; u: number; side: 'left' | 'right' }) {
  const s = 7 * u;
  const tri =
    side === 'right'
      ? `M${x},${y - s} L${x + s * 1.3},${y} L${x},${y + s} Z`
      : `M${x},${y - s} L${x - s * 1.3},${y} L${x},${y + s} Z`;
  return <path d={tri} fill={C.muted} />;
}

/** Bar width for bars on a whole-day pitch: a small gap, or edge to edge when bars would be narrow. */
export function barWidth(pitch: number, u: number): number {
  const w = pitch * 0.78;
  return w < 8 * u ? pitch : w;
}

/** Horizontal gridlines with share labels to the left. */
export function ShareGrid({ y, x0, x1, ticks, u }: { y: ScaleLinear<number, number>; x0: number; x1: number; ticks: number[]; u: number }) {
  return (
    <g>
      {ticks.map((t) => (
        <g key={t}>
          {t > 0 && <line x1={x0} x2={x1} y1={y(t)} y2={y(t)} stroke={C.grid} strokeWidth={2 * u} />}
          <text x={x0 - 8 * u} y={y(t) + 6 * u} textAnchor="end" fontSize={T.tick * u} fill={C.muted}>
            {Math.round(t * 100)}%
          </text>
        </g>
      ))}
    </g>
  );
}

// ---------------------------------------------------------------------------
// Piles: estimates stacking up as dots, turning into a histogram when the dots
// no longer fit. Heights are in "count per day" so runs with different bin
// widths compare fairly.
//
// Layout (dot size, stacking, scale) uses every item, including those still
// flying in, so a dot's landing slot never moves; only the first `visible`
// items are drawn.
// ---------------------------------------------------------------------------

/** The ghost's outline width, px at u = 1. */
export const GHOST_LINE_W = 2.5;

export interface PileGhost {
  bins: Bins;
  counts: number[];
  /** Every average in the earlier run, including any off the axis. */
  total: number;
}

export interface PileSpec {
  plot: Rect;
  x: XScale;
  bins: Bins;
  /** Bin index of each item in arrival order (-1 below the axis, bins.count above). */
  itemBins: ArrayLike<number>;
  /** How many items have landed and are drawn. Defaults to all. */
  visible?: number;
  /**
   * Optional separate stacking columns for the dot stage, when the histogram
   * bins are too narrow for a readable dot. Defaults to `bins`.
   */
  dotBins?: Bins;
  itemDotBins?: ArrayLike<number>;
  itemColour?: (i: number) => string;
  colour: string;
  /**
   * An earlier run, drawn behind the pile. It is scaled to max(visible count,
   * ghostMinCount) averages, so it stays at a readable height straight after
   * a switch and matches the pile exactly once the pile is bigger.
   */
  ghost?: PileGhost | null;
  ghostMinCount?: number;
  /**
   * Vertical step between stacked dots, px. Below the dot diameter the dots
   * overlap like stacked coins, each with an outline. Defaults to diameter + gap.
   */
  stackPitch?: number;
  /** Smallest stack step allowed, as a share of the dot diameter, before switching to bars. */
  minStackRatio?: number;
  /** Largest and smallest dot diameters allowed, px. */
  dotMax: number;
  dotMin: number;
  gap: number;
  /** Extra height to make room for, in count per day (an overlay curve's peak). */
  extraPeak?: number;
  /** Force histogram bars even if dots would fit. */
  forceBars?: boolean;
  /** Most dots drawn before switching to bars. */
  maxDots?: number;
  highlightLast?: boolean;
  u: number;
}

export interface PileBar {
  i: number;
  lo: number;
  hi: number;
  count: number;
  x0: number;
  x1: number;
  y: number;
}

export interface Slot {
  x: number;
  y: number;
  r: number;
}

export interface PileGeom {
  mode: 'dots' | 'bars' | 'empty';
  /** Visible counts per bin. */
  counts: number[];
  under: number;
  over: number;
  /** All items, visible or not. */
  total: number;
  visible: number;
  baseline: number;
  /** px per (count per day). */
  k: number;
  dots: Dot[];
  bars: PileBar[];
  /** Where each item lands (null when it is off the axis). */
  slots: Array<Slot | null>;
  ghostPath: string | null;
  ghostFilled: boolean;
  /** Height of the ghost's tallest bin, px. */
  ghostPeak: number;
  /** The current pile's footprint, painted over the ghost so the ghost stays entirely behind. */
  mask: Array<{ x0: number; x1: number; y: number }>;
  dotD: number;
}

function binWidth(b: Bins, i: number): number {
  return b.hi(i) - b.lo(i);
}

export function pileGeometry(s: PileSpec): PileGeom {
  const { plot, x, bins, itemBins, u } = s;
  const baseline = plot.y + plot.h;
  const total = itemBins.length;
  const visible = Math.min(total, s.visible ?? total);

  const allCounts = new Array(bins.count).fill(0);
  const counts = new Array(bins.count).fill(0);
  let under = 0;
  let over = 0;
  for (let i = 0; i < total; i++) {
    const b = itemBins[i];
    if (b < 0 || b >= bins.count) {
      if (i < visible) b < 0 ? under++ : over++;
      continue;
    }
    allCounts[b]++;
    if (i < visible) counts[b]++;
  }

  const dBins = s.dotBins ?? bins;
  const dItems = s.itemDotBins ?? itemBins;
  const dotCounts = new Array(dBins.count).fill(0);
  let maxDotCount = 0;
  for (let i = 0; i < total; i++) {
    const b = dItems[i];
    if (b >= 0 && b < dBins.count) maxDotCount = Math.max(maxDotCount, ++dotCounts[b]);
  }
  const dw0 = binWidth(dBins, 0);
  const dBinPx = Math.abs(x(dBins.hi(0)) - x(dBins.lo(0)));
  const dotD = Math.min(s.dotMax, dBinPx - s.gap);
  const pitch = Math.min(dotD + s.gap, s.stackPitch ?? Infinity);
  const overlapping = pitch < dotD + s.gap * 0.5;
  const binPx = Math.abs(x(bins.hi(0)) - x(bins.lo(0)));

  let maxUnits = 0; // count per day, all items
  for (let i = 0; i < bins.count; i++) maxUnits = Math.max(maxUnits, allCounts[i] / binWidth(bins, i));
  // The ghost holds as many averages as the current pile: its shares times the current count.
  const ghost = s.ghost && s.ghost.total > 0 ? s.ghost : null;
  let ghostShareMax = 0; // share per day
  if (ghost) for (let i = 0; i < ghost.bins.count; i++) ghostShareMax = Math.max(ghostShareMax, ghost.counts[i] / ghost.total / binWidth(ghost.bins, i));
  const ghostMin = s.ghostMinCount ?? 200;
  const ghostMax = ghostShareMax * Math.max(total, ghostMin);
  const extra = s.extraPeak ?? 0;

  const dotsAllowed =
    !s.forceBars &&
    dotD >= s.dotMin &&
    pitch >= dotD * (s.minStackRatio ?? 1) - 1e-9 &&
    dBinPx <= s.dotMax * 1.8 &&
    total <= (s.maxDots ?? 600);
  const kDots = pitch * dw0; // px per count-per-day when stacked as dots
  const fitsAsDots = Math.max(maxDotCount / dw0, ghostMax, extra) * kDots <= plot.h;

  const mode: PileGeom['mode'] = total === 0 && !ghost ? 'empty' : dotsAllowed && fitsAsDots ? 'dots' : 'bars';
  const peak = Math.max(maxUnits, ghostMax, extra);
  const k = mode !== 'bars' || peak === 0 ? kDots : Math.min(kDots, plot.h / (peak * 1.04));

  const dots: Dot[] = [];
  const bars: PileBar[] = [];
  const slots: Array<Slot | null> = new Array(total).fill(null);
  const mask: PileGeom['mask'] = [];
  const lastVisible = visible - 1;

  if (mode === 'dots') {
    const level = new Array(dBins.count).fill(0);
    const visLevel = new Array(dBins.count).fill(0);
    for (let i = 0; i < total; i++) {
      const b = dItems[i];
      if (b < 0 || b >= dBins.count) continue;
      const cx = x((dBins.lo(b) + dBins.hi(b)) / 2);
      const cy = baseline - (level[b] + 0.5) * pitch;
      level[b]++;
      slots[i] = { x: cx, y: cy, r: dotD / 2 };
      if (i >= visible) continue;
      visLevel[b]++;
      const last = s.highlightLast && i === lastVisible;
      dots.push({
        x: cx,
        y: cy,
        r: dotD / 2,
        fill: s.itemColour ? s.itemColour(i) : s.colour,
        stroke: last ? C.ink : overlapping ? C.card : undefined,
        strokeWidth: last ? 2.5 * u : overlapping ? 1.5 * u : undefined,
      });
    }
    for (let b = 0; b < dBins.count; b++) {
      if (!visLevel[b]) continue;
      const cx = x((dBins.lo(b) + dBins.hi(b)) / 2);
      mask.push({ x0: cx - dBinPx / 2, x1: cx + dBinPx / 2, y: baseline - visLevel[b] * pitch - (dotD - pitch) / 2 - s.gap });
    }
  } else if (mode === 'bars') {
    // A small gap between bars, or edge to edge when bars would be narrow.
    const inset = binPx - s.gap < 8 * u ? 0 : s.gap / 2;
    const level = new Array(bins.count).fill(0);
    for (let i = 0; i < total; i++) {
      const b = itemBins[i];
      if (b < 0 || b >= bins.count) continue;
      level[b]++;
      const w = binWidth(bins, b);
      slots[i] = { x: x((bins.lo(b) + bins.hi(b)) / 2), y: baseline - (level[b] / w) * k, r: Math.min(dotD, binPx) / 2 };
    }
    for (let i = 0; i < bins.count; i++) {
      if (!counts[i]) continue;
      const lo = bins.lo(i);
      const hi = bins.hi(i);
      const y = baseline - (counts[i] / (hi - lo)) * k;
      bars.push({ i, lo, hi, count: counts[i], x0: x(lo) + inset, x1: x(hi) - inset, y });
      mask.push({ x0: x(lo), x1: x(hi), y });
    }
  }

  let ghostPath: string | null = null;
  let ghostPeak = 0;
  if (ghost) {
    const ghostN = Math.max(visible, ghostMin);
    let d = '';
    for (let i = 0; i < ghost.bins.count; i++) {
      const h = (ghost.counts[i] / ghost.total / binWidth(ghost.bins, i)) * ghostN * k;
      ghostPeak = Math.max(ghostPeak, h);
      const xa = x(ghost.bins.lo(i));
      const xb = x(ghost.bins.hi(i));
      const y = baseline - h;
      d += i === 0 ? `M${xa},${baseline} L${xa},${y} L${xb},${y}` : ` L${xa},${y} L${xb},${y}`;
    }
    d += ` L${x(ghost.bins.hi(ghost.bins.count - 1))},${baseline} Z`;
    ghostPath = d;
  }

  return { mode, counts, under, over, total, visible, baseline, k, dots, bars, slots, ghostPath, ghostFilled: mode === 'bars', ghostPeak, mask, dotD };
}

/**
 * Ghost and histogram bars of a pile. The ghost sits entirely behind the
 * current pile: the pile's footprint is painted over it before the bars.
 * Bars beyond ±tailGap are split exactly at the line and drawn red.
 */
export function PileBars({
  geom,
  x,
  u,
  colour,
  tailGap,
  plot,
}: {
  geom: PileGeom;
  x: XScale;
  u: number;
  colour: string;
  tailGap?: number | null;
  plot: Rect;
}) {
  const clipId = `pile-clip-${Math.round(plot.x)}-${Math.round(plot.y)}`;
  return (
    <g>
      <defs>
        <clipPath id={clipId}>
          <rect x={plot.x} y={plot.y - 4 * u} width={plot.w} height={plot.h + 4 * u} />
        </clipPath>
      </defs>
      <g clipPath={`url(#${clipId})`}>
        {geom.ghostPath && (
          <>
            <path
              d={geom.ghostPath}
              fill={geom.ghostFilled ? C.ghostFill : 'none'}
              stroke={C.ghostLine}
              strokeWidth={GHOST_LINE_W * u}
              strokeLinejoin="round"
            />
            {geom.mask.map((m, i) => (
              <rect key={`m${i}`} x={m.x0} y={m.y} width={m.x1 - m.x0} height={geom.baseline - m.y + u} fill={C.card} />
            ))}
          </>
        )}
        {geom.bars.map((b) => (
          <rect key={b.i} x={b.x0} y={b.y} width={Math.max(1, b.x1 - b.x0)} height={geom.baseline - b.y} fill={colour} />
        ))}
        {tailGap != null &&
          geom.bars.flatMap((b) =>
            tailSegments(b.lo, b.hi, tailGap).map(([a, c], j) => {
              // Keep the gap between neighbouring bars, but cut exactly at the line.
              const xa = Math.max(x(a), b.x0);
              const xc = Math.min(x(c), b.x1);
              return xc > xa ? <rect key={`${b.i}-${j}`} x={xa} y={b.y} width={xc - xa} height={geom.baseline - b.y} fill={C.red} /> : null;
            }),
          )}
      </g>
    </g>
  );
}

/** Normal curve on a pile's count-per-day scale: total × pdf. */
export function normalPath(x: XScale, geom: PileGeom, total: number, mu: number, sigma: number, x0: number, x1: number, steps = 240): string {
  let d = '';
  for (let i = 0; i <= steps; i++) {
    const v = x0 + ((x1 - x0) * i) / steps;
    const y = geom.baseline - total * normalPdf(v, mu, sigma) * geom.k;
    d += `${i ? 'L' : 'M'}${x(v).toFixed(2)},${y.toFixed(2)}`;
  }
  return d;
}

/** A horizontal bracket with end ticks, as in the deck's 68% and 95% bands. */
export function Bracket({ xa, xb, y, u, colour = C.teal }: { xa: number; xb: number; y: number; u: number; colour?: string }) {
  const t = 9 * u;
  return <path d={`M${xa},${y - t} L${xa},${y} L${xb},${y} L${xb},${y - t}`} fill="none" stroke={colour} strokeWidth={3 * u} />;
}

/** Positioned HTML text block. */
export function Block({ x, y, w, children, align = 'left' }: { x: number; y: number; w: number; children: ReactNode; align?: 'left' | 'right' }) {
  return (
    <div className="block" style={{ left: x, top: y, width: w, textAlign: align }}>
      {children}
    </div>
  );
}
