import { Prng } from '../../engine/prng';
import { AverageRun, takeSample, type Sample } from '../../engine/simulate';

export const SAMPLE_SIZES = [50, 1000] as const;
export const DEFAULT_N = 50;
export const MANY = 40;

export interface Drawn {
  sample: Sample;
  /** Position in its row, in the order drawn. */
  index: number;
}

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

  /** Draw one sample. Returns it with its index in its row. */
  drawOne(n: number): Drawn {
    const s = takeSample(this.rng, n);
    const r = this.run(n);
    r.push(s.sum);
    this.latest = s;
    return { sample: s, index: r.count - 1 };
  }

  /** Draw `count` samples, keeping each one's waits so the sample panel can show them. */
  drawMany(n: number, count = MANY): Drawn[] {
    const out: Drawn[] = [];
    for (let i = 0; i < count; i++) out.push(this.drawOne(n));
    return out;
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
