import { scaleLinear } from 'd3-scale';
import { useEffect, useMemo, useReducer, useState } from 'react';
import { Button, Segmented, SpeedControl, SPEEDS, type Speed } from '../../components/Controls';
import { PageShell } from '../../components/PageShell';
import { Stage, type StageContent } from '../../components/Stage';
import { Block, Bracket, CardBg, Label, OverflowMarker, PileBars, RefLine, XAxis, normalPath, pileGeometry, textWidth, type Rect } from '../../components/chart';
import { fragments, populationCard, sampleCard, sampleTitle } from '../../components/panels';
import { makeSumGridBins, type SumGridBins } from '../../engine/bins';
import { fmt, fmtInt } from '../../engine/format';
import { TRUE_SD_DISPLAY } from '../../engine/population';
import { newSeed } from '../../engine/prng';
import type { AverageRun } from '../../engine/simulate';
import { seOfAverage } from '../../engine/stats';
import { useQuery } from '../../hooks/useQuery';
import { useU } from '../../hooks/useUi';
import { C, T } from '../../theme';
import { DEFAULT_N, MANY, SAMPLE_SIZES, SamplingDistributionModel } from './model';

type AxisMode = 'wide' | 'zoom';
const AXIS_MODES: readonly AxisMode[] = ['wide', 'zoom'];
const AXIS: Record<AxisMode, { min: number; max: number; ticks: number[]; target: number; label: string }> = {
  wide: { min: -0.6, max: 30.6, ticks: [0, 5, 10, 15, 20, 25, 30], target: 0.5, label: '0 to 30 days' },
  zoom: { min: 2, max: 8, ticks: [2, 3, 4, 5, 6, 7, 8], target: 0.1, label: '2 to 8 days' },
};
const RUN_INTERVAL: Record<Speed, number> = { slow: 900, normal: 450, fast: 150 };

export default function SamplingDistributionPage() {
  const q = useQuery();
  const u = useU();
  const [seed, setSeed] = useState(() => q.seed ?? newSeed());
  const [n, setN] = useState<number>(() => q.int('n', SAMPLE_SIZES) ?? DEFAULT_N);
  const [axis, setAxis] = useState<AxisMode>(() => q.oneOf('axis', AXIS_MODES) ?? 'wide');
  const [overlays, setOverlays] = useState<boolean>(() => q.bool('overlay') ?? false);
  const [speed, setSpeed] = useState<Speed>(() => q.oneOf('speed', SPEEDS) ?? 'normal');
  const [running, setRunning] = useState(false);
  const model = useMemo(() => new SamplingDistributionModel(seed, n), [seed]);
  const [, bump] = useReducer((x: number) => x + 1, 0);

  const changeN = (v: number) => {
    model.setN(v);
    setN(v);
  };
  const drawOne = () => {
    model.drawOne();
    bump();
  };
  const drawMany = () => {
    model.drawMany();
    bump();
  };
  const clear = () => {
    setRunning(false);
    model.clear();
    bump();
  };

  useEffect(() => {
    if (!running) return;
    const id = window.setInterval(() => {
      model.drawOne();
      bump();
    }, RUN_INTERVAL[speed]);
    return () => window.clearInterval(id);
  }, [running, speed, model]);

  const shortcuts = {
    Space: drawOne,
    m: drawMany,
    r: () => setRunning((v) => !v),
    c: clear,
    t: () => setOverlays((v) => !v),
    a: () => setAxis((v) => (v === 'wide' ? 'zoom' : 'wide')),
    ...Object.fromEntries(SAMPLE_SIZES.map((s, i) => [String(i + 1), () => changeN(s)])),
  };

  return (
    <PageShell
      title="Building the Sampling Distribution"
      caption="Top: the population and one sample. Bottom: the averages of many samples, piling up into the sampling distribution."
      headerControls={<SpeedControl value={speed} onChange={setSpeed} />}
      seed={seed}
      onNewSeed={() => {
        setRunning(false);
        setSeed(newSeed());
      }}
      shortcuts={shortcuts}
      help={[
        { keys: 'Space', action: 'Take one sample' },
        { keys: 'R', action: 'Run or pause continuous sampling' },
        { keys: 'M', action: `Add ${fmtInt(MANY)} samples at once` },
        { keys: 'C', action: 'Clear, including the earlier run' },
        { keys: '1 to 4', action: 'Sample size: 2, 10, 50 or 200 (keeps the earlier run as a faded ghost)' },
        { keys: 'T', action: 'Show or hide the normal curve and the 68% and 95% bands' },
        { keys: 'A', action: 'Axis: 0 to 30 days, or zoomed to 2 to 8 days' },
      ]}
      controls={
        <>
          <Segmented label="Sample size" kbdHint="1–4" options={SAMPLE_SIZES} value={n} onChange={changeN} format={fmtInt} />
          <Button primary kbd="Space" onClick={drawOne}>
            Take a sample
          </Button>
          <Button kbd="R" onClick={() => setRunning((v) => !v)} active={running}>
            {running ? 'Pause' : 'Run'}
          </Button>
          <Button kbd="M" onClick={drawMany}>
            Add {fmtInt(MANY)}
          </Button>
          <Button kbd="C" onClick={clear}>
            Clear
          </Button>
          <span className="spacer" />
          <Segmented label="Axis" kbdHint="A" options={AXIS_MODES} value={axis} onChange={setAxis} format={(m) => (m === 'wide' ? '0–30' : '2–8')} />
          <Button kbd="T" onClick={() => setOverlays((v) => !v)} active={overlays}>
            Curve
          </Button>
        </>
      }
    >
      <Stage render={(w, h) => renderSamplingDistribution(model, axis, overlays, w, h, u)} />
    </PageShell>
  );
}

function binsFor(n: number, axis: AxisMode): SumGridBins {
  const a = AXIS[axis];
  return makeSumGridBins(n, a.min, a.max, a.target, 'odd');
}

function countsOf(run: AverageRun, bins: SumGridBins): number[] {
  const c = new Array(bins.count).fill(0);
  for (const s of run.sums) {
    const i = bins.indexOfSum(s);
    if (i >= 0 && i < bins.count) c[i]++;
  }
  return c;
}

function renderSamplingDistribution(model: SamplingDistributionModel, axis: AxisMode, overlays: boolean, W: number, H: number, u: number): StageContent {
  const gap = 14 * u;
  const pad = 14 * u;
  const topH = Math.round(H * 0.38);
  const cardW = (W - gap) / 2;
  const popCard: Rect = { x: 0, y: 0, w: cardW, h: topH };
  const smpCard: Rect = { x: cardW + gap, y: 0, w: cardW, h: topH };
  const distCard: Rect = { x: 0, y: topH + gap, w: W, h: H - topH - gap };
  const maxDay = 30;
  const run = model.run;
  const n = run.n;
  const se = seOfAverage(n);

  const f = fragments();
  const { under, over, html } = f;
  populationCard(f, { card: popCard, u, maxDay, title: 'The population: every appointment' });
  sampleCard(f, {
    key: 'smp',
    card: smpCard,
    u,
    maxDay,
    title: sampleTitle(model.latest?.n ?? null),
    waits: model.latest?.waits ?? null,
    emptyText: `Press Space to take a sample of ${fmtInt(n)}`,
  });

  // ---- The sampling distribution ----
  const a = AXIS[axis];
  const labelW = 280 * u;
  const x0 = distCard.x + pad + labelW + 18 * u;
  const x1 = distCard.x + distCard.w - 60 * u;
  const x = scaleLinear().domain([a.min, a.max]).range([x0, x1]);
  const bandsH = overlays ? 74 * u : 0;
  const axisY = distCard.y + distCard.h - pad - 30 * u - bandsH;
  const plotTop = distCard.y + pad + 40 * u;
  const plot: Rect = { x: x0, y: plotTop, w: x1 - x0, h: axisY - plotTop };

  const bins = binsFor(n, axis);
  const itemBins = run.sums.map((s) => bins.indexOfSum(s));
  const ghost = model.ghost;
  const ghostBins = ghost ? binsFor(ghost.n, axis) : null;
  const geom = pileGeometry({
    plot,
    x,
    bins,
    itemBins,
    colour: C.teal,
    ghost: ghost && ghostBins ? { bins: ghostBins, counts: countsOf(ghost, ghostBins) } : null,
    dotMax: 16 * u,
    dotMin: 8 * u,
    gap: 2 * u,
    extraPeak: overlays && run.count ? run.count / (se * Math.sqrt(2 * Math.PI)) : 0,
    maxDots: 300,
    highlightLast: true,
    u,
  });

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
  if (geom.under) over.push(<OverflowMarker key="dist-under" x={x0 - 2 * u} y={axisY - 10 * u} u={u} side="left" text={`${fmtInt(geom.under)} below ${a.ticks[0]}`} />);
  if (geom.over) over.push(<OverflowMarker key="dist-over" x={x1 + 2 * u} y={axisY - 10 * u} u={u} side="right" text={`${fmtInt(geom.over)} above ${a.ticks[a.ticks.length - 1]}`} />);

  // True average.
  over.push(
    <g key="dist-true">
      <RefLine x={x(5)} y0={plotTop - 8 * u} y1={axisY} u={u} />
      <Label x={x(5)} y={plotTop - 14 * u} u={u} anchor="middle">
        True average: 5.0 days
      </Label>
    </g>,
  );

  // Overlays: the normal curve with SD = SE, and the 68% and 95% bands.
  if (overlays) {
    if (run.count) {
      over.push(<path key="normal" d={normalPath(x, geom, run.count, 5, se, a.min, a.max)} fill="none" stroke={C.red} strokeWidth={3 * u} strokeLinejoin="round" />);
    }
    const bands = [
      { k: 1, y: axisY + 50 * u, text: '68% of averages: within 1 SE', bold: false },
      { k: 1.96, y: axisY + 82 * u, text: '95% of averages: within 1.96 SEs', bold: true },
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
      <Block key="normal-key" x={x1 - 420 * u} y={distCard.y + pad - 4 * u} w={420 * u + 46 * u} align="right">
        <div className="block-sub">
          <span className="swatch" style={{ background: C.red, height: '0.25em', verticalAlign: '0.25em' }} />
          <strong style={{ color: C.red }}>Red line:</strong> a normal curve, SD = SE
        </div>
      </Block>,
    );
  }

  // Ghost key.
  if (ghost) {
    html.push(
      <Block key="ghost-key" x={x1 - 360 * u} y={plotTop + (overlays ? 22 * u : 0)} w={360 * u + 46 * u} align="right">
        <div className="block-sub">
          <span className="swatch" style={{ background: C.teal }} />
          Samples of {fmtInt(n)}: now
        </div>
        <div className="block-sub">
          <span className="swatch" style={{ background: C.ghostFill, outline: `2px solid ${C.ghostLine}`, outlineOffset: '-2px' }} />
          Samples of {fmtInt(ghost.n)}: earlier
        </div>
      </Block>,
    );
  }

  // Readouts.
  const count = run.count;
  html.push(
    <Block key="dist-title" x={distCard.x + pad} y={distCard.y + pad - 4 * u} w={x(5) - distCard.x - 150 * u}>
      <div className="block-title">The sampling distribution</div>
    </Block>,
    <Block key="dist-readouts" x={distCard.x + pad} y={plotTop - 6 * u} w={labelW}>
      <div className="block-sub">
        {count ? (
          <>
            <strong style={{ color: C.ink }}>{fmtInt(count)}</strong> sample{count === 1 ? '' : 's'} of {fmtInt(n)}.
          </>
        ) : (
          <>No samples of {fmtInt(n)} yet.</>
        )}{' '}
        {geom.mode === 'dots' ? "Each dot is one sample's average." : 'Each bar counts averages.'}
      </div>
      <div className="block-gap" />
      <div className="block-sub">Average of the averages</div>
      <div className="block-readout small">{count ? `${fmt(run.stats.mean, 2)} days` : '–'}</div>
      <div className="block-sub">SD of the averages so far</div>
      <div className="block-readout small">{count > 1 ? `${fmt(run.stats.sd, 2)} days` : '–'}</div>
      <div className="block-sub">
        SE from the formula:
        <br />
        {TRUE_SD_DISPLAY} ÷ √{n} = <strong style={{ color: C.ink }}>{fmt(se, 2)} days</strong>
      </div>
    </Block>,
  );

  return { under, dots: geom.dots, over, html };
}
