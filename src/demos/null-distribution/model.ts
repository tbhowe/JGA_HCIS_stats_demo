import { Prng } from '../../engine/prng';
import { DifferenceRun, addRepeats, type Pair } from '../../engine/simulate';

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

  repeatOne(): void {
    this.latest = addRepeats(this.rng, this.run, 1);
  }

  repeatMany(count = MANY): void {
    this.latest = addRepeats(this.rng, this.run, count);
  }

  clear(): void {
    this.run = new DifferenceRun(this.run.nA, this.run.nB);
    this.latest = null;
  }
}
