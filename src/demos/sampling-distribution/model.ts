import { makeSumGridBins, type SumGridBins } from '../../engine/bins';
import { Prng } from '../../engine/prng';
import { AverageRun, takeSample, takeSampleSums, type Sample } from '../../engine/simulate';

export const SAMPLE_SIZES = [2, 10, 50, 200] as const;
export const DEFAULT_N = 50;
export const MANY = 1000;

/**
 * Demo 2: averages of repeated samples piling up. Changing the sample size
 * keeps the previous run as a ghost, so the narrowing stays visible.
 */
export class SamplingDistributionModel {
  readonly rng: Prng;
  run: AverageRun;
  ghost: AverageRun | null = null;
  latest: Sample | null = null;

  constructor(
    readonly seed: number,
    n: number,
  ) {
    this.rng = new Prng(seed);
    this.run = new AverageRun(n);
  }

  get n(): number {
    return this.run.n;
  }

  setN(n: number): void {
    if (n === this.run.n) return;
    if (this.run.count > 0) this.ghost = this.run;
    this.run = new AverageRun(n);
    this.latest = null;
  }

  drawOne(): void {
    const s = takeSample(this.rng, this.run.n);
    this.run.push(s.sum);
    this.latest = s;
  }

  drawMany(count = MANY): void {
    const { sums, last } = takeSampleSums(this.rng, this.run.n, count);
    for (const s of sums) this.run.push(s);
    this.latest = last;
  }

  clear(): void {
    this.run = new AverageRun(this.run.n);
    this.ghost = null;
    this.latest = null;
  }
}

// ---------------------------------------------------------------------------
// Axes and histogram bins. Every bin is a whole number of grid points 1/n wide
// with edges halfway between grid points, so there are no comb artefacts, and
// bins have the same width across sample sizes on each axis (n = 2 excepted:
// its averages only fall on half days).
// ---------------------------------------------------------------------------

export type AxisMode = 'wide' | 'zoom';
export const AXIS_MODES: readonly AxisMode[] = ['wide', 'zoom'];

export interface AxisSpec {
  min: number;
  max: number;
  ticks: number[];
  label: string;
  binWidth: (n: number) => number;
}

export const AXES: Record<AxisMode, AxisSpec> = {
  wide: {
    min: -0.6,
    max: 30.6,
    ticks: [0, 5, 10, 15, 20, 25, 30],
    label: '0–30',
    binWidth: (n) => (n === 2 ? 0.5 : 0.2),
  },
  zoom: {
    min: -0.5,
    max: 15.5,
    ticks: Array.from({ length: 16 }, (_, i) => i),
    label: '0–15',
    binWidth: (n) => (n === 2 ? 0.5 : n === 10 ? 0.2 : 0.1),
  },
};

export function averageBins(n: number, axis: AxisMode): SumGridBins {
  const a = AXES[axis];
  return makeSumGridBins(n, a.min, a.max, a.binWidth(n), 'any');
}
