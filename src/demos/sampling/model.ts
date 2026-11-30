import { Prng } from '../../engine/prng';
import { AverageRun, takeSample, takeSampleSums, type Sample } from '../../engine/simulate';

export const SAMPLE_SIZES = [20, 50, 200, 1000] as const;
export const DEFAULT_N = 50;
export const MANY = 40;

/** Demo 1: samples of different sizes, one row of averages per size. */
export class SamplingModel {
  readonly rng: Prng;
  readonly runs = new Map<number, AverageRun>();
  latest: Sample | null = null;

  constructor(readonly seed: number) {
    this.rng = new Prng(seed);
  }

  private run(n: number): AverageRun {
    let r = this.runs.get(n);
    if (!r) {
      r = new AverageRun(n);
      this.runs.set(n, r);
    }
    return r;
  }

  drawOne(n: number): void {
    const s = takeSample(this.rng, n);
    this.run(n).push(s.sum);
    this.latest = s;
  }

  drawMany(n: number, count = MANY): void {
    const { sums, last } = takeSampleSums(this.rng, n, count);
    const r = this.run(n);
    for (const s of sums) r.push(s);
    this.latest = last;
  }

  clear(): void {
    this.runs.clear();
    this.latest = null;
  }

  /** Sizes with a row on screen: any size drawn so far, plus the current size. */
  rowSizes(current: number): number[] {
    const set = new Set<number>([...this.runs.keys()].filter((n) => this.runs.get(n)!.count > 0));
    set.add(current);
    return [...set].sort((a, b) => a - b);
  }

  get total(): number {
    let t = 0;
    for (const r of this.runs.values()) t += r.count;
    return t;
  }
}
