import { scaleLinear } from 'd3-scale';
import { useEffect, useMemo, useReducer, useRef, useState } from 'react';
import { T_MS, useAnimator, type Point } from '../../anim/animator';
import { panelPicks, playBatch } from '../../anim/batch';
import { Button, Segmented, Swap } from '../../components/Controls';
import { PageShell } from '../../components/PageShell';
import { Stage, type StageContent } from '../../components/Stage';
import { GHOST_LINE_W, Block, Bracket, CardBg, Label, OverflowMarker, PileBars, RefLine, XAxis, normalPath, pileGeometry, textWidth, type Rect } from '../../components/chart';
import { AVG_DOT_R, fragments, populationCard, sampleCard, sampleTitle } from '../../components/panels';
import { makeSumGridBins, type SumGridBins } from '../../engine/bins';
import { fmt, fmtInt } from '../../engine/format';
import { TRUE_SD_DISPLAY } from '../../engine/population';
import { newSeed } from '../../engine/prng';
import type { AverageRun, Sample } from '../../engine/simulate';
import { seOfAverage } from '../../engine/stats';
import { useQuery } from '../../hooks/useQuery';
import { DEMOS } from '../meta';
import { useRun } from '../../hooks/useRun';
import { usePrefersReducedMotion, useU } from '../../hooks/useUi';
import { C, T } from '../../theme';
import { AXIS, DEFAULT_N, MANY, SAMPLE_SIZES, SamplingDistributionModel, averageBins } from './model';

interface View {
  /** How many of the run's averages have landed. */
  visible: number;
  sample: Sample | null;
  growKey: number | null;
  avgShown: boolean;
  /** When the sample panel last changed, for the three-a-second limit. */
  lastPanel: number;
}

interface Layout {
  from: (avg: number) => Point | null;
  slot: (i: number) => Point | null;
}

const freshView = (): View => ({ visible: 0, sample: null, growKey: null, avgShown: false, lastPanel: -Infinity });

export default function SamplingDistributionPage() {
  const q = useQuery();
  const u = useU();
  const reduced = usePrefersReducedMotion();
  const [seed, setSeed] = useState(() => q.seed ?? newSeed());
  const [n, setN] = useState<number>(() => q.int('n', SAMPLE_SIZES) ?? DEFAULT_N);
  const [overlays, setOverlays] = useState<boolean>(() => q.bool('overlay') ?? false);
  const [running, setRunning] = useState(false);
  const model = useMemo(() => new SamplingDistributionModel(seed, n), [seed]);
  const [, bump] = useReducer((x: number) => x + 1, 0);
  const anim = useAnimator(u, reduced);
  const view = useRef<View>(freshView());
  const layout = useRef<Layout>({ from: () => null, slot: () => null });
  const growCounter = useRef(0);

  useEffect(() => {
    anim.clear();
    view.current = freshView();
    bump();
  }, [model, anim]);

  const reveal = (count: number) => {
    const v = view.current;
    if (count > v.visible) {
      v.visible = Math.min(count, model.run.count);
      bump();
    }
  };

  const showPanel = (sample: Sample, grow: boolean) => {
    const v = view.current;
    v.sample = sample;
    v.growKey = grow ? ++growCounter.current : null;
    v.avgShown = !grow || reduced;
    v.lastPanel = anim.now();
    bump();
  };

  /** Queue one drop of the average of `sample` into slot `index`. Returns its launch time. */
  const launch = (sample: Sample, index: number, desired: number): number => {
    const t = anim.reserveLaunch(desired);
    const avg = sample.sum / sample.n;
    const run = model.run;
    anim.fly({
      delay: t - anim.now(),
      colour: C.teal,
      from: () => layout.current.from(avg),
      to: () => (model.run === run ? layout.current.slot(index) : null),
      onLand: () => {
        if (model.run === run) reveal(index + 1);
      },
    });
    return t;
  };

  const drawOne = () => {
    const { sample, index } = model.drawOne();
    const now = anim.now();
    showPanel(sample, true);
    if (reduced) {
      launch(sample, index, now);
      return;
    }
    // The waits grow in, then the average appears, then it drops.
    anim.after(T_MS.waits, () => {
      if (view.current.sample === sample) {
        view.current.avgShown = true;
        bump();
      }
    });
    launch(sample, index, now + T_MS.waits + T_MS.avgHold);
  };

  const drawMany = () => {
    const picks = panelPicks(MANY);
    const { first, samples } = model.drawMany(MANY, picks);
    playBatch(anim, {
      count: MANY,
      picks,
      launch: (k, desired) => {
        // Batch samples without kept waits still drop from their own average.
        const s = samples.get(k);
        const sum = model.run.sums[first + k];
        return launch(s ?? { n: model.run.n, sum, waits: new Int32Array(0) }, first + k, desired);
      },
      showPanel: (k) => showPanel(samples.get(k)!, false),
      revealTo: (m) => reveal(first + m),
    });
  };

  const stop = () => {
    setRunning(false);
    anim.clear();
    // Anything still in the air lands at once.
    view.current.visible = model.run.count;
  };

  const changeN = (v: number) => {
    if (v === model.run.n) return;
    stop();
    model.setN(v);
    view.current = { ...freshView() };
    setN(v);
    bump();
  };

  const clear = () => {
    stop();
    model.clear();
    view.current = freshView();
    bump();
  };

  // Continuous run: each sample drops straight away; the sample panel follows about three times a second.
  useRun(running, () => {
    const { sample, index } = model.drawOne();
    const now = anim.now();
    launch(sample, index, now);
    if (now - view.current.lastPanel >= T_MS.panel) showPanel(sample, false);
  });

  const shortcuts = {
    Space: drawOne,
    m: drawMany,
    r: () => setRunning((v) => !v),
    c: clear,
    t: () => setOverlays((v) => !v),
    ...Object.fromEntries(SAMPLE_SIZES.map((s, i) => [String(i + 1), () => changeN(s)])),
  };

  return (
    <PageShell
      demo={DEMOS.samplingDistribution}
      seed={seed}
      onNewSeed={() => {
        stop();
        setSeed(newSeed());
      }}
      shortcuts={shortcuts}
      help={[
        { keys: 'Space', action: 'Take one sample' },
        { keys: 'R', action: 'Run or pause continuous sampling (it speeds up as it runs)' },
        { keys: 'M', action: `Add ${fmtInt(MANY)} samples at once` },
        { keys: 'C', action: 'Clear, including the earlier run' },
        { keys: '1 or 2', action: 'Sample size: 50 or 200 (keeps the earlier run as a faded ghost)' },
        { keys: 'T', action: 'Show or hide the normal curve and the 95% band' },
      ]}
      controls={
        <>
          <Segmented label="Sample size" kbdHint="1–2" options={SAMPLE_SIZES} value={n} onChange={changeN} format={fmtInt} />
          <Button primary kbd="Space" onClick={drawOne}>
            Take a sample
          </Button>
          <Button kbd="R" onClick={() => setRunning((v) => !v)} active={running}>
            <Swap show={running ? 'Pause' : 'Run'} options={['Run', 'Pause']} />
          </Button>
          <Button kbd="M" onClick={drawMany}>
            Add {fmtInt(MANY)}
          </Button>
          <Button kbd="C" onClick={clear}>
            Clear
          </Button>
          <span className="spacer" />
          <Button kbd="T" onClick={() => setOverlays((v) => !v)} active={overlays}>
            Curve
          </Button>
        </>
      }
    >
      <Stage
        render={(w, h) => renderSamplingDistribution(model, view.current, layout.current, overlays, w, h, u)}
        flightCanvas={(el) => {
          anim.canvas = el;
        }}
      />
    </PageShell>
  );
}

function countsOf(run: AverageRun, bins: SumGridBins): number[] {
  const c = new Array(bins.count).fill(0);
  for (const s of run.sums) {
    const i = bins.indexOfSum(s);
    if (i >= 0 && i < bins.count) c[i]++;
  }
  return c;
}

function renderSamplingDistribution(
  model: SamplingDistributionModel,
  view: View,
  layout: Layout,
  overlays: boolean,
  W: number,
  H: number,
  u: number,
): StageContent {
  const gap = 14 * u;
  const pad = 14 * u;
  const topH = Math.round(H * 0.38);
  const cardW = (W - gap) / 2;
  const popCard: Rect = { x: 0, y: 0, w: cardW, h: topH };
  const smpCard: Rect = { x: cardW + gap, y: 0, w: cardW, h: topH };
  const distCard: Rect = { x: 0, y: topH + gap, w: W, h: H - topH - gap };
  const maxDay = 30; // the sample panel stays on 0 to 30 days
  const run = model.run;
  const n = run.n;
  const se = seOfAverage(n);

  const f = fragments();
  const { under, over, html } = f;
  populationCard(f, { card: popCard, u, maxDay, title: 'The population' });
  const smp = sampleCard(f, {
    key: 'smp',
    card: smpCard,
    u,
    maxDay,
    title: sampleTitle(view.sample?.n ?? null),
    waits: view.sample?.waits ?? null,
    growKey: view.growKey,
    showAverage: view.avgShown,
  });
  layout.from = (avg) => ({ x: smp.x(Math.min(avg, maxDay)), y: smp.plot.y + smp.plot.h, r: AVG_DOT_R * u });
  const visible = Math.min(view.visible, run.count);

  // ---- The sampling distribution ----
  const a = AXIS;
  const labelW = 280 * u;
  const x0 = distCard.x + pad + labelW + 18 * u;
  const x1 = distCard.x + distCard.w - 60 * u;
  const x = scaleLinear().domain([a.min, a.max]).range([x0, x1]);
  const bandsH = overlays ? 44 * u : 0;
  const axisY = distCard.y + distCard.h - pad - 30 * u - bandsH;
  const plotTop = distCard.y + pad + 40 * u;
  const plot: Rect = { x: x0, y: plotTop, w: x1 - x0, h: axisY - plotTop };

  const bins = averageBins(n);
  const itemBins = run.sums.map((s) => bins.indexOfSum(s));
  const ghost = model.ghost;
  // The ghost uses 0.2-day bins (on its own 1/n grid) for a smoother outline.
  const ghostBins = ghost ? makeSumGridBins(ghost.n, a.min, a.max, 0.2) : null;
  const geom = pileGeometry({
    plot,
    x,
    bins,
    itemBins,
    visible,
    colour: C.teal,
    ghost: ghost && ghostBins ? { bins: ghostBins, counts: countsOf(ghost, ghostBins), total: ghost.count } : null,
    dotMax: 16 * u,
    dotMin: 8 * u,
    gap: 2 * u,
    extraPeak: overlays && run.count ? run.count / (se * Math.sqrt(2 * Math.PI)) : 0,
    maxDots: 300,
    highlightLast: true,
    u,
  });
  layout.slot = (i) => geom.slots[i] ?? null;

  under.push(
    <g key="dist">
      <CardBg r={distCard} u={u} />
      <PileBars geom={geom} x={x} u={u} colour={C.teal} plot={plot} />
      <XAxis x={x} y={axisY} ticks={a.ticks} u={u} />
      <text x={x(a.max) + 14 * u} y={axisY + 22 * u} fontSize={T.tick * u} fill={C.muted}>
        days
      </text>
    </g>,
  );
  if (geom.under) over.push(<OverflowMarker key="dist-under" x={x0 - 2 * u} y={axisY - 10 * u} u={u} side="left" />);
  if (geom.over) over.push(<OverflowMarker key="dist-over" x={x1 + 2 * u} y={axisY - 10 * u} u={u} side="right" />);

  // True average.
  over.push(
    <g key="dist-true">
      <RefLine x={x(5)} y0={plotTop - 8 * u} y1={axisY} u={u} />
      <Label x={x(5)} y={plotTop - 14 * u} u={u} anchor="middle">
        True average: 5.0 days
      </Label>
    </g>,
  );

  // Overlays: the normal curve with SD = SE, and the 95% band.
  if (overlays) {
    if (visible) {
      over.push(<path key="normal" d={normalPath(x, geom, visible, 5, se, a.min, a.max)} fill="none" stroke={C.red} strokeWidth={3 * u} strokeLinejoin="round" />);
    }
    const bands = [
      { k: 1.96, y: axisY + 52 * u, text: '95% of averages: within 1.96 SEs', bold: true },
    ];
    for (const b of bands) {
      const xa = x(Math.max(a.min, 5 - b.k * se));
      const xb = x(Math.min(a.max, 5 + b.k * se));
      const tw = textWidth(b.text, T.label * u, b.bold);
      const leftFits = xa - 12 * u - tw >= x0 - 10 * u;
      over.push(
        <g key={`band-${b.k}`}>
          <Bracket xa={xa} xb={xb} y={b.y - 6 * u} u={u} />
          <Label
            x={leftFits ? xa - 12 * u : xb + 12 * u}
            y={b.y}
            u={u}
            size={T.label}
            weight={b.bold ? 700 : 400}
            anchor={leftFits ? 'end' : 'start'}
            halo={false}
          >
            {b.text}
          </Label>
        </g>,
      );
    }
    html.push(
      <Block key="normal-key" x={x1 - 300 * u} y={distCard.y + pad - 4 * u} w={300 * u + 46 * u} align="right">
        <div className="block-sub">
          <span className="swatch" style={{ background: C.red, height: '0.25em', verticalAlign: '0.25em' }} />
          Normal curve
        </div>
      </Block>,
    );
  }

  // Ghost key. It always sits low enough to clear the normal curve's key, so it never moves when T is pressed.
  if (ghost && geom.ghostPath) {
    html.push(
      <Block key="ghost-key" x={x1 - 360 * u} y={plotTop + 22 * u} w={360 * u + 46 * u} align="right">
        <div className="block-sub">
          <span className="swatch" style={{ background: C.teal }} />
          Samples of {fmtInt(n)}
        </div>
        <div className="block-sub">
          <span
            className="swatch"
            style={{
              background: geom.ghostFilled ? C.ghostFill : 'transparent',
              outline: `${GHOST_LINE_W * u}px solid ${C.ghostLine}`,
              outlineOffset: `${-GHOST_LINE_W * u}px`,
            }}
          />
          Earlier: samples of {fmtInt(ghost.n)}
        </div>
      </Block>,
    );
  }

  // Readouts.
  const count = visible;
  let mean = NaN;
  let sd = NaN;
  if (count) {
    let m = 0;
    for (let i = 0; i < count; i++) m += run.sums[i] / n;
    mean = m / count;
    if (count > 1) {
      let ss = 0;
      for (let i = 0; i < count; i++) ss += (run.sums[i] / n - mean) ** 2;
      sd = Math.sqrt(ss / (count - 1));
    }
  }
  html.push(
    <Block key="dist-title" x={distCard.x + pad} y={distCard.y + pad - 4 * u} w={labelW}>
      <div className="block-title">Sampling distribution</div>
    </Block>,
    <Block key="dist-readouts" x={distCard.x + pad} y={plotTop - 6 * u} w={labelW}>
      <div className="block-readout small ink">
        {fmtInt(count)} sample{count === 1 ? '' : 's'}
      </div>
      <div className="block-gap" />
      <div className="block-sub">Average of the averages</div>
      <div className="block-readout small">{count ? `${fmt(mean, 2)} days` : '–'}</div>
      <div className="block-sub">SD of the averages</div>
      <div className="block-readout small">{count > 1 ? `${fmt(sd, 2)} days` : '–'}</div>
      <div className="block-sub">
        SE from the formula: {TRUE_SD_DISPLAY} ÷ √{n}
      </div>
      <div className="block-readout small ink">{fmt(se, 2)} days</div>
    </Block>,
  );

  return { under, dots: geom.dots, over, html };
}
