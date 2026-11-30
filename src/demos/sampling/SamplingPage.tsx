import { scaleLinear } from 'd3-scale';
import { useEffect, useMemo, useReducer, useRef, useState } from 'react';
import { Button, Segmented } from '../../components/Controls';
import { PageShell } from '../../components/PageShell';
import { Stage, type Dot, type StageContent } from '../../components/Stage';
import { Block, CardBg, Label, OverflowMarker, PileBars, RefLine, XAxis, pileGeometry, type PileGeom, type Rect } from '../../components/chart';
import { T_MS, useAnimator, type Point } from '../../anim/animator';
import { AVG_DOT_R, fragments, populationCard, sampleCard, sampleTitle } from '../../components/panels';
import { makeSumGridBins } from '../../engine/bins';
import { fmt, fmtInt } from '../../engine/format';
import { newSeed } from '../../engine/prng';
import { quantileSorted } from '../../engine/stats';
import { useQuery } from '../../hooks/useQuery';
import { usePrefersReducedMotion, useU } from '../../hooks/useUi';
import { C, T } from '../../theme';
import type { Sample } from '../../engine/simulate';
import { DEFAULT_N, MANY, SAMPLE_SIZES, SamplingModel, type Drawn } from './model';

interface View {
  /** How many dots have landed in each row. */
  landed: Map<number, number>;
  /** The row a dot last landed in. */
  lastRow: number | null;
  /** The sample shown in the sample panel. */
  sample: Sample | null;
  /** Set for a single draw so the bars grow in; null for batch updates. */
  growKey: number | null;
  avgShown: boolean;
}

interface Layout {
  /** The sample's average marker on the sample axis: where a drop starts. */
  from: (avg: number) => Point | null;
  /** Where item i of row n lands. */
  slot: (n: number, i: number) => Point | null;
}

const freshView = (): View => ({ landed: new Map(), lastRow: null, sample: null, growKey: null, avgShown: false });

export default function SamplingPage() {
  const q = useQuery();
  const u = useU();
  const reduced = usePrefersReducedMotion();
  const [seed, setSeed] = useState(() => q.seed ?? newSeed());
  const [n, setN] = useState<number>(() => q.int('n', SAMPLE_SIZES) ?? DEFAULT_N);
  const model = useMemo(() => new SamplingModel(seed), [seed]);
  const [, bump] = useReducer((x: number) => x + 1, 0);
  const anim = useAnimator(u, reduced);
  const view = useRef<View>(freshView());
  const layout = useRef<Layout>({ from: () => null, slot: () => null });
  const growCounter = useRef(0);

  // A new seed starts afresh.
  useEffect(() => {
    anim.clear();
    view.current = freshView();
    bump();
  }, [model, anim]);

  /** Queue one drop. Returns its launch time. */
  const launch = (row: number, d: Drawn, desired: number): number => {
    const t = anim.reserveLaunch(desired);
    const avg = d.sample.sum / d.sample.n;
    anim.fly({
      delay: t - anim.now(),
      colour: C.teal,
      from: () => layout.current.from(avg),
      to: () => layout.current.slot(row, d.index),
      onLand: () => {
        const v = view.current;
        v.landed.set(row, Math.max(v.landed.get(row) ?? 0, d.index + 1));
        v.lastRow = row;
        bump();
      },
    });
    return t;
  };

  const drawOne = () => {
    const d = model.drawOne(n);
    const now = anim.now();
    const v = view.current;
    v.sample = d.sample;
    v.growKey = ++growCounter.current;
    if (reduced) {
      v.avgShown = true;
      launch(n, d, now);
    } else {
      // The waits grow in, then the average appears, then it drops.
      v.avgShown = false;
      anim.after(T_MS.waits, () => {
        if (view.current.sample === d.sample) {
          view.current.avgShown = true;
          bump();
        }
      });
      launch(n, d, now + T_MS.waits + T_MS.avgHold);
    }
    bump();
  };

  const drawMany = () => {
    const drawn = model.drawMany(n);
    const now = anim.now();
    let panelAt = -Infinity;
    drawn.forEach((d, k) => {
      const t = launch(n, d, now + k * T_MS.batchGap);
      // The sample panel follows along about three times a second.
      if (t - panelAt >= T_MS.panel || k === drawn.length - 1) {
        panelAt = t;
        anim.after(t - now, () => {
          const v = view.current;
          v.sample = d.sample;
          v.growKey = null;
          v.avgShown = true;
          bump();
        });
      }
    });
  };

  const clear = () => {
    anim.clear();
    model.clear();
    view.current = freshView();
    bump();
  };

  const shortcuts = {
    Space: drawOne,
    m: drawMany,
    c: clear,
    ...Object.fromEntries(SAMPLE_SIZES.map((s, i) => [String(i + 1), () => setN(s)])),
  };

  return (
    <PageShell
      title="Drawing Random Samples"
      caption="Random samples of appointment waits, and the average of each."
      seed={seed}
      onNewSeed={() => setSeed(newSeed())}
      shortcuts={shortcuts}
      help={[
        { keys: 'Space', action: 'Draw one sample' },
        { keys: 'M', action: `Draw ${MANY} samples at once` },
        { keys: 'C', action: 'Clear' },
        { keys: '1 or 2', action: 'Sample size: 50 or 1,000' },
      ]}
      controls={
        <>
          <Segmented label="Sample size" kbdHint="1–2" options={SAMPLE_SIZES} value={n} onChange={setN} format={fmtInt} />
          <Button primary kbd="Space" onClick={drawOne}>
            Draw a sample
          </Button>
          <Button kbd="M" onClick={drawMany}>
            Draw {MANY}
          </Button>
          <Button kbd="C" onClick={clear}>
            Clear
          </Button>
        </>
      }
    >
      <Stage
        render={(w, h) => renderSampling(model, n, view.current, layout.current, w, h, u)}
        flightCanvas={(el) => {
          anim.canvas = el;
        }}
      />
    </PageShell>
  );
}

function renderSampling(model: SamplingModel, n: number, view: View, layout: Layout, W: number, H: number, u: number): StageContent {
  const gap = 14 * u;
  const pad = 14 * u;
  const topH = Math.round(H * 0.4);
  const cardW = (W - gap) / 2;
  const popCard: Rect = { x: 0, y: 0, w: cardW, h: topH };
  const sampleCard_: Rect = { x: cardW + gap, y: 0, w: cardW, h: topH };
  const estCard: Rect = { x: 0, y: topH + gap, w: W, h: H - topH - gap };

  const f = fragments();
  const { under, over, html } = f;
  const maxDay = 40;
  const latest = view.sample;
  populationCard(f, { card: popCard, u, maxDay, title: 'The population' });
  const smp = sampleCard(f, {
    key: 'smp',
    card: sampleCard_,
    u,
    maxDay,
    title: sampleTitle(latest?.n ?? null),
    waits: latest?.waits ?? null,
    growKey: view.growKey,
    showAverage: view.avgShown,
  });
  layout.from = (avg) => ({ x: smp.x(Math.min(avg, maxDay)), y: smp.plot.y + smp.plot.h, r: AVG_DOT_R * u });
  const slotsByRow = new Map<number, PileGeom['slots']>();
  layout.slot = (row, i) => slotsByRow.get(row)?.[i] ?? null;

  // ---- Bottom card: the estimates, one row per sample size ----
  const labelW = 236 * u;
  const estX0 = estCard.x + pad + labelW + 18 * u;
  const estX1 = estCard.x + estCard.w - 60 * u;
  const estX = scaleLinear().domain([2, 8]).range([estX0, estX1]);
  const rowsTop = estCard.y + pad + 36 * u;
  const axisY = estCard.y + estCard.h - pad - 30 * u;
  const sizes = model.rowSizes(n);
  const rowGap = 10 * u;
  const rowH = (axisY - rowsTop - rowGap * (sizes.length - 1)) / sizes.length;
  const dotGap = 2 * u;

  under.push(<CardBg key="est-card" r={estCard} u={u} />);

  // One dot size and one stack step across rows, so rows compare at a glance.
  // Tall stacks overlap like coins rather than turning into bars.
  const binsFor = (size: number) => makeSumGridBins(size, 2, 8, 0.1, 'any');
  const dotMax = 16 * u;
  let stackPitch = dotMax + dotGap;
  for (const size of sizes) {
    const run = model.runs.get(size);
    if (!run) continue;
    const b = binsFor(size);
    const counts = new Map<number, number>();
    let peak = 0;
    for (const s of run.sums) {
      const i = b.indexOfSum(s);
      if (i < 0 || i >= b.count) continue;
      const c = (counts.get(i) ?? 0) + 1;
      counts.set(i, c);
      peak = Math.max(peak, c);
    }
    if (peak) stackPitch = Math.min(stackPitch, (rowH - 4 * u) / peak);
  }

  const dots: Dot[] = [];
  sizes.forEach((size, r) => {
    const top = rowsTop + r * (rowH + rowGap);
    const plot: Rect = { x: estX0, y: top, w: estX1 - estX0, h: rowH };
    const run = model.runs.get(size);
    const bins = binsFor(size);
    const itemBins = run ? run.sums.map((s) => bins.indexOfSum(s)) : [];
    const visible = view.landed.get(size) ?? 0;
    const geom = pileGeometry({
      plot,
      x: estX,
      bins,
      itemBins,
      visible,
      colour: C.teal,
      dotMax,
      stackPitch,
      minStackRatio: 0.5,
      dotMin: 8 * u,
      gap: dotGap,
      highlightLast: view.lastRow === size,
      u,
    });
    dots.push(...geom.dots);
    const baseY = top + rowH;
    under.push(
      <g key={`row-${size}`}>
        {r < sizes.length - 1 && <line x1={estX0} x2={estX1} y1={baseY} y2={baseY} stroke={C.axis} strokeWidth={2 * u} />}
        <PileBars geom={geom} x={estX} u={u} colour={C.teal} plot={plot} />
      </g>,
    );
    if (geom.under) over.push(<OverflowMarker key={`u-${size}`} x={estX0 - 2 * u} y={baseY - 10 * u} u={u} side="left" />);
    if (geom.over) over.push(<OverflowMarker key={`o-${size}`} x={estX1 + 2 * u} y={baseY - 10 * u} u={u} side="right" />);

    slotsByRow.set(size, geom.slots);
    const count = visible;
    const title = count ? `${fmtInt(count)} sample${count === 1 ? '' : 's'} of ${fmtInt(size)}` : `Samples of ${fmtInt(size)}`;
    let range: string | null = null;
    if (count >= 10) {
      const sorted = run!.sums.slice(0, visible).map((s) => s / size).sort((a, b) => a - b);
      range = `${fmt(quantileSorted(sorted, 0.025), 1)} to ${fmt(quantileSorted(sorted, 0.975), 1)} days`;
    }
    // The label block never spills out of its row: it drops lines to fit.
    // Line heights: title 20 × 1.25, label 18 × 1.3, range 26 × 1.2 (px at u = 1).
    const full = 81 * u;
    const compact = 57 * u;
    html.push(
      <Block key={`lab-${size}`} x={estCard.x + pad} y={top - 2 * u} w={labelW}>
        <div style={{ height: rowH, overflow: 'hidden' }}>
          <div className="block-title">{title}</div>
          {range && rowH >= full && <div className="block-sub">Middle 95% of averages:</div>}
          {range && rowH >= compact && <div className="block-readout small">{range}</div>}
        </div>
      </Block>,
    );
  });

  over.push(
    <g key="est-true">
      <RefLine x={estX(5)} y0={rowsTop - 6 * u} y1={axisY} u={u} />
      <Label x={estX(5)} y={rowsTop - 12 * u} u={u} anchor="middle">
        True average: 5.0 days
      </Label>
    </g>,
  );
  under.push(
    <g key="est-axis">
      <XAxis x={estX} y={axisY} ticks={[2, 3, 4, 5, 6, 7, 8]} u={u} />
      <text x={estX(8) + 14 * u} y={axisY + 22 * u} fontSize={T.tick * u} fill={C.muted}>
        days
      </text>
    </g>,
  );
  html.push(
    <Block key="est-title" x={estCard.x + pad} y={estCard.y + pad - 4 * u} w={estX(5) - estCard.x - 140 * u}>
      <div className="block-title">Sample averages</div>
    </Block>,
  );

  return { under, dots, over, html };
}
