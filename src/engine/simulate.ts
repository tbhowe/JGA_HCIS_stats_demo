import { drawSample, drawSampleSum } from './population';
import type { Prng } from './prng';
import { RunningStats } from './stats';

/** One sample: its waits (kept only for the sample on screen) and their sum. */
export interface Sample {
  n: number;
  waits: Int32Array;
  sum: number;
}

export function takeSample(rng: Prng, n: number): Sample {
  const waits = drawSample(rng, n);
  let sum = 0;
  for (let i = 0; i < n; i++) sum += waits[i];
  return { n, waits, sum };
}

/**
 * `count` samples of size n. Returns every sum, and the full waits of the
 * last sample only. Stream use is identical to calling takeSample `count` times.
 */
export function takeSampleSums(rng: Prng, n: number, count: number): { sums: Int32Array; last: Sample | null } {
  const sums = new Int32Array(count);
  for (let i = 0; i < count - 1; i++) sums[i] = drawSampleSum(rng, n);
  let last: Sample | null = null;
  if (count > 0) {
    last = takeSample(rng, n);
    sums[count - 1] = last.sum;
  }
  return { sums, last };
}

/**
 * A run of averages of samples of size n: the raw sums in order, and running
 * statistics of the averages.
 */
export class AverageRun {
  readonly sums: number[] = [];
  readonly stats = new RunningStats();
  constructor(readonly n: number) {}

  push(sum: number): void {
    this.sums.push(sum);
    this.stats.push(sum / this.n);
  }

  get count(): number {
    return this.sums.length;
  }

  average(i: number): number {
    return this.sums[i] / this.n;
  }
}

/** A pair of samples from the same population, A and B. */
export interface Pair {
  a: Sample;
  b: Sample;
}

/**
 * A run of differences between two sample averages, A minus B.
 *
 * Each difference is kept exactly as the integer numerator
 *   num = sumA × nB − sumB × nA,  difference = num / (nA × nB),
 * so the p-value compares whole numbers and never depends on rounding or on
 * histogram bins.
 */
export class DifferenceRun {
  readonly nums: number[] = [];
  readonly stats = new RunningStats();
  readonly denom: number;
  constructor(
    readonly nA: number,
    readonly nB: number,
  ) {
    this.denom = nA * nB;
  }

  push(sumA: number, sumB: number): void {
    const num = sumA * this.nB - sumB * this.nA;
    this.nums.push(num);
    this.stats.push(num / this.denom);
  }

  get count(): number {
    return this.nums.length;
  }

  difference(i: number): number {
    return this.nums[i] / this.denom;
  }

  /** Is difference i at least `gap` from zero, in either direction? Exact, on whole numbers. */
  isAtLeast(i: number, gap: number): boolean {
    return Math.abs(this.nums[i]) >= Math.abs(gap) * this.denom - 1e-6;
  }

  /** How many of the first `upto` differences (default all) are at least `gap` from zero: |d| >= gap. */
  countAtLeast(gap: number, upto = this.nums.length): number {
    const threshold = Math.abs(gap) * this.denom - 1e-6;
    let c = 0;
    for (let i = 0; i < upto; i++) if (Math.abs(this.nums[i]) >= threshold) c++;
    return c;
  }

  /** Share of differences at least `gap` from zero: the simulated p-value. */
  shareAtLeast(gap: number): number {
    return this.count ? this.countAtLeast(gap) / this.count : NaN;
  }
}

/** One repeat: two samples from the same population, full waits for both. */
export function takePair(rng: Prng, nA: number, nB: number): Pair {
  return { a: takeSample(rng, nA), b: takeSample(rng, nB) };
}

/**
 * `count` repeats into a DifferenceRun. Returns the last pair with full waits.
 * Stream use is identical to calling takePair `count` times.
 */
export function addRepeats(rng: Prng, run: DifferenceRun, count: number): Pair | null {
  for (let i = 0; i < count - 1; i++) {
    const sa = drawSampleSum(rng, run.nA);
    const sb = drawSampleSum(rng, run.nB);
    run.push(sa, sb);
  }
  if (count <= 0) return null;
  const pair = takePair(rng, run.nA, run.nB);
  run.push(pair.a.sum, pair.b.sum);
  return pair;
}
