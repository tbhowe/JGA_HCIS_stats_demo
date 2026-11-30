import { scaleLinear } from 'd3-scale';
import { useMemo, useReducer, useState } from 'react';
import { Button } from '../../components/Controls';
import { PageShell } from '../../components/PageShell';
import { Stage, type StageContent } from '../../components/Stage';
import {
  Block,
  CardBg,
  Label,
  OverflowMarker,
  PileBars,
  RefLine,
  SampleBars,
  XAxis,
  normalPath,
  pileGeometry,
  sampleShares,
  type Rect,
} from '../../components/chart';
import { fragments, populationCard } from '../../components/panels';
import { makeFixedBins, type FixedBins } from '../../engine/bins';
import { fmt, fmtInt, fmtPct, fmtSigned } from '../../engine/format';
import { newSeed } from '../../engine/prng';
import type { DifferenceRun } from '../../engine/simulate';
import { seOfDifference, twoSidedNormalP } from '../../engine/stats';
import { useQuery } from '../../hooks/useQuery';
import { useU } from '../../hooks/useUi';
import { C, T } from '../../theme';
import { DEFAULT_GAP, DEFAULT_NA, DEFAULT_NB, MANY, MAX_SIZE, MIN_SIZE, NullDistributionModel } from './model';

const DIFF_MIN = -1.5;
const DIFF_MAX = 1.5;
const BIN_WIDTH = 0.05; // edges at multiples of 0.05, so the default gap of 0.6 sits on an edge

export default function NullDistributionPage() {
  const q = useQuery();
  const u = useU();
  const [seed, setSeed] = useState(() => q.seed ?? newSeed());
  // Sizes and our gap are fixed for the session; a link can set them.
  const [sizes] = useState(() => ({
    nA: q.int('na', undefined, MIN_SIZE, MAX_SIZE) ?? DEFAULT_NA,
    nB: q.int('nb', undefined, MIN_SIZE, MAX_SIZE) ?? DEFAULT_NB,
  }));
  const [gap] = useState<number>(() => q.num('obs', 0, 1.5) ?? DEFAULT_GAP);
  const [marked, setMarked] = useState<boolean>(() => q.bool('mark') ?? false);
  const [overlay, setOverlay] = useState<boolean>(() => q.bool('overlay') ?? false);
  const model = useMemo(() => new NullDistributionModel(seed, sizes.nA, sizes.nB), [seed, sizes]);
  const [, bump] = useReducer((x: number) => x + 1, 0);

  const repeatOne = () => {
    model.repeatOne();
    bump();
  };
  const repeatMany = () => {
    model.repeatMany();
    bump();
  };
  const clear = () => {
    model.clear();
    bump();
  };

  const shortcuts = {
    Space: repeatOne,
    m: repeatMany,
    c: clear,
    t: () => setOverlay((v) => !v),
    g: () => setMarked((v) => !v),
  };

  return (
    <PageShell
      title="The Null Distribution of a Difference"
      caption="Two random samples, repeated: the difference between their averages."
      seed={seed}
      onNewSeed={() => setSeed(newSeed())}
      shortcuts={shortcuts}
      help={[
        { keys: 'Space', action: 'Take one pair of samples' },
        { keys: 'M', action: `Add ${fmtInt(MANY)} repeats at once` },
        { keys: 'C', action: 'Clear' },
        { keys: 'G', action: 'Mark our gap, or hide it' },
        { keys: 'T', action: 'Show or hide the normal curve and its p-value' },
      ]}
      controls={
        <>
          <Button primary kbd="Space" onClick={repeatOne}>
            Repeat
          </Button>
          <Button kbd="M" onClick={repeatMany}>
            Add {fmtInt(MANY)}
          </Button>
          <Button kbd="C" onClick={clear}>
            Clear
          </Button>
          <span className="spacer" />
          <Button reveal active={marked} kbd="G" onClick={() => setMarked((v) => !v)}>
            Mark our gap
          </Button>
          <Button kbd="T" onClick={() => setOverlay((v) => !v)} active={overlay}>
            Curve
          </Button>
        </>
      }
    >
      <Stage render={(w, h) => renderNull(model, { gap, marked, overlay }, w, h, u)} />
    </PageShell>
  );
}

function binIndices(run: DifferenceRun, bins: FixedBins): number[] {
  return run.nums.map((num) => bins.indexOf(num / run.denom));
}

function renderNull(
  model: NullDistributionModel,
  opts: { gap: number; marked: boolean; overlay: boolean },
  W: number,
  H: number,
  u: number,
): StageContent {
  const gap = 14 * u;
  const pad = 14 * u;
  const topH = Math.round(H * 0.42);
  const popW = Math.round((W - gap) * 0.44);
  const popCard: Rect = { x: 0, y: 0, w: popW, h: topH };
  const smpCard: Rect = { x: popW + gap, y: 0, w: W - popW - gap, h: topH };
  const diffCard: Rect = { x: 0, y: topH + gap, w: W, h: H - topH - gap };
  const maxDay = 40;
  const run = model.run;
  const latest = model.latest;

  const f = fragments();
  const { under, over, html } = f;
  populationCard(f, {
    card: popCard,
    u,
    maxDay,
    title: 'The population',
  });

  // ---- The two samples, A above B, on one shared axis, with their averages and the difference ----
  {
    const tickH = 28 * u;
    const unitW = 46 * u;
    const rowGap = 12 * u;
    const readW = 250 * u;
    const px0 = smpCard.x + pad + 8 * u;
    const px1 = smpCard.x + smpCard.w - pad - readW - unitW - 30 * u;
    const rowsTop = smpCard.y + pad + 4 * u;
    const rowH = (smpCard.y + smpCard.h - pad - tickH - rowsTop - rowGap) / 2;
    const x = scaleLinear().domain([-0.7, maxDay + 0.7]).range([px0, px1]);
    under.push(<CardBg key="smp-card" r={smpCard} u={u} />);
    const rows = [
      { key: 'A', n: run.nA, colour: C.teal, sample: latest?.a ?? null },
      { key: 'B', n: run.nB, colour: C.blue, sample: latest?.b ?? null },
    ];
    const avgs: Array<number | null> = [];
    rows.forEach((r, i) => {
      const top = rowsTop + i * (rowH + rowGap);
      const base = top + rowH;
      const y = scaleLinear()
        .domain([0, Math.max(0.45, ...(r.sample ? sampleShares(r.sample.waits, maxDay).shares.map((s) => s * 1.05) : []))])
        .range([base, top]);
      under.push(
        <g key={`row-${r.key}`}>
          <line x1={px0} x2={px1} y1={base} y2={base} stroke={C.axis} strokeWidth={2 * u} />
          {r.sample && <SampleBars waits={r.sample.waits} x={x} y={y} maxDay={maxDay} u={u} fill={r.colour} />}
        </g>,
      );
      const avg = r.sample ? r.sample.sum / r.n : null;
      avgs.push(avg);
      if (avg != null) {
        over.push(<circle key={`avg-${r.key}`} cx={x(Math.min(avg, maxDay))} cy={base} r={10 * u} fill={r.colour} stroke={C.white} strokeWidth={3 * u} />);
      }
      html.push(
        <Block key={`lab-${r.key}`} x={px1 + unitW - 420 * u} y={top - 4 * u} w={420 * u} align="right">
          <span className="block-sub" style={{ color: C.ink, fontWeight: 600 }}>
            <span className="swatch" style={{ background: r.colour }} />
            Sample {r.key}: {fmtInt(r.n)} appointments
          </span>
        </Block>,
      );
    });
    under.push(
      <g key="smp-axis">
        <XAxis x={x} y={rowsTop + 2 * rowH + rowGap} ticks={[0, 10, 20, 30, 40]} u={u} />
        <text x={x(maxDay) + 16 * u} y={rowsTop + 2 * rowH + rowGap + 22 * u} fontSize={T.tick * u} fill={C.muted}>
          days
        </text>
      </g>,
    );
    const [aAvg, bAvg] = avgs;
    const diffNow = aAvg != null && bAvg != null ? aAvg - bAvg : null;
    const rx = smpCard.x + smpCard.w - pad - readW;
    under.push(<line key="smp-divider" x1={rx - 14 * u} x2={rx - 14 * u} y1={smpCard.y + pad} y2={smpCard.y + smpCard.h - pad} stroke={C.grid} strokeWidth={2 * u} />);
    html.push(
      <Block key="smp-readouts" x={rx} y={smpCard.y + pad - 4 * u} w={readW}>
        <div className="block-sub">Average of A</div>
        <div className="block-readout small ink">
          <span className="swatch" style={{ background: C.teal }} />
          {aAvg != null ? `${fmt(aAvg, 2)} days` : '–'}
        </div>
        <div className="block-sub">Average of B</div>
        <div className="block-readout small ink">
          <span className="swatch" style={{ background: C.blue }} />
          {bAvg != null ? `${fmt(bAvg, 2)} days` : '–'}
        </div>
        <div className="block-sub" style={{ color: C.ink, fontWeight: 600 }}>
          Difference, A minus B
        </div>
        <div className="block-readout ink">{diffNow != null ? `${fmtSigned(diffNow, 2)} days` : '–'}</div>
      </Block>,
    );
  }

  // ---- The differences ----
  const labelW = 300 * u;
  const x0 = diffCard.x + pad + labelW + 18 * u;
  const x1 = diffCard.x + diffCard.w - 64 * u;
  const x = scaleLinear().domain([DIFF_MIN, DIFF_MAX]).range([x0, x1]);
  const axisY = diffCard.y + diffCard.h - pad - 30 * u;
  const plotTop = diffCard.y + pad + 40 * u;
  const plot: Rect = { x: x0, y: plotTop, w: x1 - x0, h: axisY - plotTop };
  const bins = makeFixedBins(DIFF_MIN, DIFF_MAX, BIN_WIDTH);
  const se = seOfDifference(run.nA, run.nB);
  const threshold = Math.abs(opts.gap) * run.denom - 1e-6;
  const geom = pileGeometry({
    plot,
    x,
    bins,
    itemBins: binIndices(run, bins),
    colour: C.teal,
    itemColour: opts.marked ? (i) => (Math.abs(run.nums[i]) >= threshold ? C.red : C.teal) : undefined,
    dotMax: 16 * u,
    dotMin: 8 * u,
    gap: 2 * u,
    extraPeak: opts.overlay && run.count ? run.count / (se * Math.sqrt(2 * Math.PI)) : 0,
    maxDots: 300,
    highlightLast: true,
    u,
  });

  under.push(
    <g key="diff">
      <CardBg r={diffCard} u={u} />
      <PileBars geom={geom} x={x} u={u} colour={C.teal} plot={plot} tailGap={opts.marked ? opts.gap : null} />
      <XAxis x={x} y={axisY} ticks={[-1.5, -1, -0.5, 0, 0.5, 1, 1.5]} u={u} />
      <text x={x(DIFF_MAX) + 14 * u} y={axisY + 22 * u} fontSize={T.tick * u} fill={C.muted}>
        days
      </text>
    </g>,
  );
  if (geom.under) over.push(<OverflowMarker key="d-under" x={x0 - 2 * u} y={axisY - 10 * u} u={u} side="left" />);
  if (geom.over) over.push(<OverflowMarker key="d-over" x={x1 + 2 * u} y={axisY - 10 * u} u={u} side="right" />);

  over.push(
    <g key="zero">
      <RefLine x={x(0)} y0={plotTop - 8 * u} y1={axisY} u={u} />
      <Label x={x(0)} y={plotTop - 14 * u} u={u} anchor="middle">
        No difference
      </Label>
    </g>,
  );

  if (opts.overlay && run.count) {
    over.push(<path key="normal" d={normalPath(x, geom, run.count, 0, se, DIFF_MIN, DIFF_MAX)} fill="none" stroke={C.ink} strokeWidth={3 * u} strokeLinejoin="round" />);
  }

  if (opts.marked) {
    const g = opts.gap;
    over.push(
      <g key="gap">
        <RefLine x={x(g)} y0={plotTop - 8 * u} y1={axisY} u={u} colour={C.red} />
        <RefLine x={x(-g)} y0={plotTop - 8 * u} y1={axisY} u={u} colour={C.red} />
        <Label x={x(g) + 10 * u} y={plotTop + plot.h * 0.42} u={u} fill={C.red} size={T.inPlot}>
          Our gap: {fmt(g, g * 10 === Math.round(g * 10) ? 1 : 2)} days
        </Label>
      </g>,
    );
  }

  if (opts.overlay) {
    html.push(
      <Block key="keys" x={x1 + 50 * u - 300 * u} y={diffCard.y + pad - 4 * u} w={300 * u} align="right">
        <div className="block-sub">
          <span className="swatch" style={{ background: C.ink, height: '0.25em', verticalAlign: '0.25em' }} />
          Normal curve
        </div>
      </Block>,
    );
  }

  // Readouts.
  const count = run.count;
  const atLeast = run.countAtLeast(opts.gap);
  const share = count ? atLeast / count : NaN;
  const g = fmt(opts.gap, opts.gap * 10 === Math.round(opts.gap * 10) ? 1 : 2);
  html.push(
    <Block key="diff-title" x={diffCard.x + pad} y={diffCard.y + pad - 4 * u} w={x(0) - diffCard.x - 110 * u}>
      <div className="block-title">Differences, A minus B</div>
    </Block>,
    <Block key="diff-readouts" x={diffCard.x + pad} y={plotTop - 6 * u} w={labelW}>
      <div className="block-readout small ink">
        {fmtInt(count)} repeat{count === 1 ? '' : 's'}
      </div>
      {opts.marked && count > 0 && (
        <>
          <div className="block-gap" />
          <div className="block-sub">Differences at least {g} from zero:</div>
          {share < 0.01 ? (
            <div>
              <span className="block-readout small red">
                {fmtInt(atLeast)} of {fmtInt(count)}
              </span>{' '}
              <span className="block-sub">({fmtPct(share, 2)}),</span>
            </div>
          ) : (
            <div>
              <span className="block-readout small red">{fmtPct(share)}</span>{' '}
              <span className="block-sub">of {fmtInt(count)} repeats,</span>
            </div>
          )}
          <div className="block-readout red">{share === 0 ? `so p ${formatP(share, count)}` : `so p ≈ ${formatP(share, count)}`}</div>
        </>
      )}
      {opts.overlay && (
        <div className="block-sub">
          Normal curve: <strong style={{ color: C.ink }}>p ≈ {formatP(twoSidedNormalP(opts.gap, se), Infinity)}</strong>
        </div>
      )}
    </Block>,
  );

  return { under, dots: geom.dots, over, html };
}

function formatP(share: number, count: number): string {
  if (!Number.isFinite(share)) return '–';
  if (share === 0) return count >= 1000 ? '< 0.001' : '0';
  if (share < 0.01) return share.toFixed(3);
  return share.toFixed(2);
}
