/**
 * Histogram bins.
 *
 * Averages of n whole-day waits can only take values on the grid s/n, where s
 * is the integer sum. Bins whose edges ignore that grid catch different
 * numbers of grid points and show comb or stripe artefacts. SumGridBins put
 * every edge halfway between two grid points and give every bin exactly k
 * grid points, and index by the integer sum so floating point never decides
 * which bin a value lands in.
 */

export interface Bins {
  readonly count: number;
  lo(i: number): number;
  hi(i: number): number;
}

export interface SumGridBins extends Bins {
  readonly n: number;
  /** Grid points per bin. */
  readonly k: number;
  readonly width: number;
  /** Bin index for an integer sum: -1 below the first bin, `count` above the last. */
  indexOfSum(sum: number): number;
}

/** Nearest whole number of grid points to the target, optionally forced odd. */
export function pointsPerBin(n: number, targetWidth: number, parity: 'odd' | 'any'): number {
  const ideal = targetWidth * n;
  if (parity === 'any') return Math.max(1, Math.round(ideal));
  // Nearest odd integer, ties going up.
  return Math.max(1, 2 * Math.floor((ideal - 1) / 2 + 0.5) + 1);
}

/**
 * Bins for averages of n whole numbers, covering [axisMin, axisMax].
 * With k odd, `centre` (default the true average, 5) is the middle of a bin.
 * With k even, `centre` sits in the bin just left of that bin's middle.
 */
export function makeSumGridBins(
  n: number,
  axisMin: number,
  axisMax: number,
  targetWidth: number,
  parity: 'odd' | 'any' = 'odd',
  centre = 5,
): SumGridBins {
  const k = pointsPerBin(n, targetWidth, parity);
  const c = Math.round(centre * n);
  const s0 = c - Math.floor((k - 1) / 2); // first sum in bin j = 0
  // Bins that overlap the axis at all.
  const jMin = Math.floor((axisMin * n + 0.5 - s0 - k) / k) + 1;
  const jMax = Math.ceil((axisMax * n + 0.5 - s0) / k) - 1;
  const count = jMax - jMin + 1;
  const firstSum = s0 + jMin * k;
  return {
    n,
    k,
    count,
    width: k / n,
    lo: (i) => (firstSum + i * k - 0.5) / n,
    hi: (i) => (firstSum + (i + 1) * k - 0.5) / n,
    indexOfSum: (sum) => {
      const i = Math.floor((sum - firstSum) / k);
      return i < 0 ? -1 : i >= count ? count : i;
    },
  };
}

export interface FixedBins extends Bins {
  readonly width: number;
  /** Bin index for a value: -1 below the first bin, `count` above the last. Bins are [lo, hi). */
  indexOf(value: number): number;
}

/** Equal-width bins with edges at min + i × width. */
export function makeFixedBins(min: number, max: number, width: number): FixedBins {
  const count = Math.round((max - min) / width);
  return {
    count,
    width,
    lo: (i) => min + i * width,
    hi: (i) => min + (i + 1) * width,
    indexOf: (v) => {
      const i = Math.floor((v - min) / width + 1e-9);
      return i < 0 ? -1 : i >= count ? count : i;
    },
  };
}

/**
 * The parts of the interval [lo, hi] that lie in the two tails, x <= -gap and
 * x >= gap. Used to shade a bar red only where it is beyond our gap, so a bar
 * that straddles the line is split exactly at the line.
 */
export function tailSegments(lo: number, hi: number, gap: number): Array<[number, number]> {
  const out: Array<[number, number]> = [];
  const g = Math.abs(gap);
  if (lo < -g) out.push([lo, Math.min(hi, -g)]);
  if (hi > g) out.push([Math.max(lo, g), hi]);
  return out.filter(([a, b]) => b > a);
}
