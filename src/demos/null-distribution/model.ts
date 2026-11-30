import { Prng } from '../../engine/prng';
import { drawSampleSum } from '../../engine/population';
import { DifferenceRun, takePair, type Pair } from '../../engine/simulate';

export const DEFAULT_NA = 510;
export const DEFAULT_NB = 1970;
export const MANY = 1000;
export const DEFAULT_GAP = 0.6;
export const MIN_SIZE = 2;
export const MAX_SIZE = 20_000;

/** Demo 3: two samples from the same population, again and again. */
export class NullDistributionModel {
  readonly rng: Prng;
  run: DifferenceRun;
  latest: Pair | null = null;

  constructor(
    readonly seed: number,
    nA: number,
    nB: number,
  ) {
    this.rng = new Prng(seed);
    this.run = new DifferenceRun(nA, nB);
  }

  /** One repeat. Returns the pair with its index in the run. */
  repeatOne(): { pair: Pair; index: number } {
    const pair = takePair(this.rng, this.run.nA, this.run.nB);
    this.run.push(pair.a.sum, pair.b.sum);
    this.latest = pair;
    return { pair, index: this.run.count - 1 };
  }

  /**
   * `count` repeats. Full waits are kept only for the batch positions in
   * `keep` (for the sample panel) and the last; the stream is used exactly as
   * for `count` single repeats.
   */
  repeatMany(count = MANY, keep: Set<number> = new Set()): { first: number; pairs: Map<number, Pair> } {
    const first = this.run.count;
    const pairs = new Map<number, Pair>();
    const { nA, nB } = this.run;
    for (let k = 0; k < count; k++) {
      if (keep.has(k) || k === count - 1) {
        const pair = takePair(this.rng, nA, nB);
        pairs.set(k, pair);
        this.run.push(pair.a.sum, pair.b.sum);
        this.latest = pair;
      } else {
        const sa = drawSampleSum(this.rng, nA);
        this.run.push(sa, drawSampleSum(this.rng, nB));
      }
    }
    return { first, pairs };
  }

  clear(): void {
    this.run = new DifferenceRun(this.run.nA, this.run.nB);
    this.latest = null;
  }
}
