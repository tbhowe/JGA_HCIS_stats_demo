import { TRUE_SD } from './population';

export function mean(xs: ArrayLike<number>): number {
  let s = 0;
  for (let i = 0; i < xs.length; i++) s += xs[i];
  return xs.length ? s / xs.length : NaN;
}

/** Sample SD (n - 1 divisor). */
export function sd(xs: ArrayLike<number>): number {
  const n = xs.length;
  if (n < 2) return NaN;
  const m = mean(xs);
  let ss = 0;
  for (let i = 0; i < n; i++) ss += (xs[i] - m) ** 2;
  return Math.sqrt(ss / (n - 1));
}

/** Quantile of sorted values, linear interpolation between order statistics (R type 7). */
export function quantileSorted(sorted: ArrayLike<number>, p: number): number {
  const n = sorted.length;
  if (!n) return NaN;
  const h = (n - 1) * p;
  const lo = Math.floor(h);
  const hi = Math.min(n - 1, lo + 1);
  return sorted[lo] + (h - lo) * (sorted[hi] - sorted[lo]);
}

/** Welford running mean and SD, so readouts update in O(1) per new value. */
export class RunningStats {
  n = 0;
  private m = 0;
  private m2 = 0;

  push(x: number): void {
    this.n++;
    const d = x - this.m;
    this.m += d / this.n;
    this.m2 += d * (x - this.m);
  }

  get mean(): number {
    return this.n ? this.m : NaN;
  }

  get sd(): number {
    return this.n > 1 ? Math.sqrt(this.m2 / (this.n - 1)) : NaN;
  }
}

/** Complementary error function. Fractional error below 1.2e-7 (Numerical Recipes). */
export function erfc(x: number): number {
  const z = Math.abs(x);
  const t = 1 / (1 + 0.5 * z);
  const r =
    t *
    Math.exp(
      -z * z -
        1.26551223 +
        t *
          (1.00002368 +
            t *
              (0.37409196 +
                t *
                  (0.09678418 +
                    t *
                      (-0.18628806 +
                        t *
                          (0.27886807 +
                            t * (-1.13520398 + t * (1.48851587 + t * (-0.82215223 + t * 0.17087277)))))))),
    );
  return x >= 0 ? r : 2 - r;
}

export function normalPdf(x: number, mu: number, sigma: number): number {
  const z = (x - mu) / sigma;
  return Math.exp(-0.5 * z * z) / (sigma * Math.sqrt(2 * Math.PI));
}

export function normalCdf(x: number, mu: number, sigma: number): number {
  return 0.5 * erfc(-(x - mu) / (sigma * Math.SQRT2));
}

/** Two-sided tail share of a normal centred on 0: P(|X| >= gap). */
export function twoSidedNormalP(gap: number, sigma: number): number {
  return erfc(Math.abs(gap) / (sigma * Math.SQRT2));
}

/** SE of the average of n waits: 7.497 ÷ √n. */
export function seOfAverage(n: number): number {
  return TRUE_SD / Math.sqrt(n);
}

/** SE of the difference between two independent averages: 7.497 × √(1/nA + 1/nB). */
export function seOfDifference(nA: number, nB: number): number {
  return TRUE_SD * Math.sqrt(1 / nA + 1 / nB);
}
