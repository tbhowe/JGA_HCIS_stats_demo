import { scaleLinear, type ScaleLinear } from 'd3-scale';
import type { ReactNode } from 'react';
import { fmt, fmtInt } from '../engine/format';
import { C, T } from '../theme';
import { Block, CardBg, Label, PopulationBars, RefLine, SampleBars, ShareGrid, XAxis, sampleShares, type Rect, type XScale } from './chart';

export interface Fragments {
  under: ReactNode[];
  over: ReactNode[];
  html: ReactNode[];
}

export function fragments(): Fragments {
  return { under: [], over: [], html: [] };
}

export interface WaitsPlot {
  plot: Rect;
  x: XScale;
  y: ScaleLinear<number, number>;
}

const Y_TICKS = [0, 0.2, 0.4];

/** Radius of a sample's average marker on its axis, px at u = 1. */
export const AVG_DOT_R = 11;

/** Standard metrics for a card that shows waits on a 0..maxDay axis. */
export function waitsPlotRect(card: Rect, u: number, headH: number): Rect {
  const pad = 14 * u;
  const yAxisW = 46 * u;
  const unitW = 46 * u;
  const tickH = 28 * u;
  return {
    x: card.x + pad + yAxisW,
    y: card.y + pad + headH,
    w: card.w - 2 * pad - yAxisW - unitW,
    h: card.h - 2 * pad - headH - tickH,
  };
}

function waitsScales(plot: Rect, maxDay: number, yMax: number): WaitsPlot {
  return {
    plot,
    x: scaleLinear().domain([-0.7, maxDay + 0.7]).range([plot.x, plot.x + plot.w]),
    y: scaleLinear().domain([0, yMax]).range([plot.y + plot.h, plot.y]),
  };
}

function waitsFrame(f: Fragments, key: string, card: Rect, wp: WaitsPlot, maxDay: number, u: number) {
  const ticks = [];
  for (let t = 0; t <= maxDay; t += 10) ticks.push(t);
  f.under.push(
    <g key={`${key}-frame`}>
      <CardBg r={card} u={u} />
      <ShareGrid y={wp.y} x0={wp.plot.x} x1={wp.plot.x + wp.plot.w} ticks={Y_TICKS} u={u} />
      <XAxis x={wp.x} y={wp.plot.y + wp.plot.h} ticks={ticks} u={u} />
      <text x={wp.x(maxDay) + 16 * u} y={wp.plot.y + wp.plot.h + 22 * u} fontSize={T.tick * u} fill={C.muted}>
        days
      </text>
    </g>,
  );
}

/**
 * The population card: share of appointments at each wait, the true average as
 * a dashed dark line, and the made-up-data label.
 */
export function populationCard(
  f: Fragments,
  opts: { card: Rect; u: number; maxDay: number; title: string; sub?: string },
): WaitsPlot {
  const { card, u, maxDay } = opts;
  const pad = 14 * u;
  const headH = opts.sub ? 56 * u : 32 * u;
  const wp = waitsScales(waitsPlotRect(card, u, headH), maxDay, 0.45);
  waitsFrame(f, 'pop', card, wp, maxDay, u);
  const { plot, x } = wp;
  f.under.push(<PopulationBars key="pop-bars" x={x} y={wp.y} maxDay={maxDay} u={u} />);
  f.over.push(
    <g key="pop-labels">
      <RefLine x={x(5)} y0={plot.y - 4 * u} y1={plot.y + plot.h} u={u} />
      <Label x={x(5) + 10 * u} y={plot.y + 16 * u} u={u}>
        True average:
      </Label>
      <Label x={x(5) + 10 * u} y={plot.y + 40 * u} u={u}>
        5.0 days
      </Label>
    </g>,
  );
  f.html.push(
    <Block key="pop-title" x={card.x + pad} y={card.y + pad - 4 * u} w={card.w - 2 * pad}>
      <div className="block-title">{opts.title}</div>
      {opts.sub && <div className="block-sub">{opts.sub}</div>}
    </Block>,
  );
  return wp;
}

/**
 * A card with one sample's waits as shares, on the population's scales, with
 * the sample's average as a large dot on the axis and a readout.
 */
export function sampleCard(
  f: Fragments,
  opts: {
    key: string;
    card: Rect;
    u: number;
    maxDay: number;
    title: ReactNode;
    waits: Int32Array | null;
    colour?: string;
    readoutLabel?: string;
    readoutDp?: number;
    readoutColour?: string;
    emptyText?: string;
    /** When set, the bars grow in; a new key replays it. */
    growKey?: number | null;
    /** Show the average dot and readout (default true). */
    showAverage?: boolean;
  },
): WaitsPlot {
  const { card, u, maxDay, waits, key } = opts;
  const colour = opts.colour ?? C.teal;
  const pad = 14 * u;
  const shares = waits ? sampleShares(waits, maxDay).shares : [];
  const yMax = Math.max(0.45, ...shares.map((s) => s * 1.05));
  const wp = waitsScales(waitsPlotRect(card, u, 32 * u), maxDay, yMax);
  waitsFrame(f, key, card, wp, maxDay, u);
  const { plot, x } = wp;
  f.html.push(
    <Block key={`${key}-title`} x={card.x + pad} y={card.y + pad - 4 * u} w={card.w - 2 * pad}>
      <div className="block-title">{opts.title}</div>
    </Block>,
  );
  if (waits) {
    let sum = 0;
    for (const w of waits) sum += w;
    const avg = sum / waits.length;
    const bars = <SampleBars waits={waits} x={x} y={wp.y} maxDay={maxDay} u={u} fill={colour} />;
    f.under.push(
      opts.growKey != null ? (
        <g key={`${key}-bars-${opts.growKey}`} className="grow">
          {bars}
        </g>
      ) : (
        <g key={`${key}-bars`}>{bars}</g>
      ),
    );
    if (opts.showAverage === false) return wp;
    f.over.push(
      <circle
        key={`${key}-avg-${opts.growKey ?? ''}`}
        className={opts.growKey != null ? 'pop' : undefined}
        cx={x(Math.min(avg, maxDay))}
        cy={plot.y + plot.h}
        r={AVG_DOT_R * u}
        fill={colour}
        stroke={C.white}
        strokeWidth={3 * u}
      />,
    );
    f.html.push(
      <Block key={`${key}-readout-${opts.growKey ?? ''}`} x={card.x + card.w - pad - 480 * u} y={plot.y - 6 * u} w={480 * u} align="right">
        {/* Poppins has no tabular figures, so a hidden copy at the widest usual value
            sets the width and the label stays still as the number changes. */}
        <span className={`readout-slot${opts.growKey != null ? ' fade-in' : ''}`}>
          {[fmt(4.4444, opts.readoutDp ?? 1), fmt(avg, opts.readoutDp ?? 1)].map((v, i) => (
            <span key={i} className={i === 0 ? 'readout-sizer' : undefined} aria-hidden={i === 0}>
              <span className="block-sub">{opts.readoutLabel ?? "This sample's average:"}</span>{' '}
              <span className="block-readout" style={{ color: opts.readoutColour ?? C.teal }}>
                {v} days
              </span>
            </span>
          ))}
        </span>
      </Block>,
    );
  } else if (opts.emptyText) {
    f.html.push(
      <Block key={`${key}-empty`} x={plot.x} y={plot.y + plot.h / 2 - 14 * u} w={plot.w}>
        <div className="block-sub" style={{ textAlign: 'center' }}>
          {opts.emptyText}
        </div>
      </Block>,
    );
  }
  return wp;
}

export function sampleTitle(n: number | null, fallback = 'One sample'): string {
  return n ? `One sample of ${fmtInt(n)}` : fallback;
}
