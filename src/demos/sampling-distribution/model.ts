import { makeSumGridBins, type SumGridBins } from '../../engine/bins';
import { Prng } from '../../engine/prng';
import { AverageRun, takeSample, takeSampleSums, type Sample } from '../../engine/simulate';

export const SAMPLE_SIZES = [50, 200] as const;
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
// The averages' axis and histogram bins: 2 to 8 days, 0.1-day bins. Each bin
// is a whole number of grid points 1/n wide (5 at n = 50, 20 at n = 200), with
// edges halfway between possible averages, so there are no comb artefacts.
// ---------------------------------------------------------------------------

export const AXIS = {
  min: 2,
  max: 8,
  ticks: [2, 3, 4, 5, 6, 7, 8] as number[],
  binWidth: 0.1,
} as const;

export function averageBins(n: number): SumGridBins {
  return makeSumGridBins(n, AXIS.min, AXIS.max, AXIS.binWidth, 'any');
}
