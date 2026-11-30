import { Prng } from '../../engine/prng';
import { DifferenceRun, addRepeats, type Pair } from '../../engine/simulate';

export interface SizePreset {
  key: string;
  label: string;
  nA: number;
  nB: number;
}

export const PRESETS: readonly SizePreset[] = [
  { key: 'x1', label: '×1', nA: 510, nB: 1970 },
  { key: 'x2', label: '×2', nA: 1020, nB: 3940 },
  { key: 'x4', label: '×4', nA: 2040, nB: 7880 },
];

export const MANY = 1000;
export const DEFAULT_GAP = 0.6;
export const MIN_SIZE = 2;
export const MAX_SIZE = 20_000;

/**
 * Demo 3: two samples from the same population, again and again. Changing the
 * sizes keeps the previous run as a ghost, so the narrowing stays visible.
 */
export class NullDistributionModel {
  readonly rng: Prng;
  run: DifferenceRun;
  ghost: DifferenceRun | null = null;
  latest: Pair | null = null;

  constructor(
    readonly seed: number,
    nA: number,
    nB: number,
  ) {
    this.rng = new Prng(seed);
    this.run = new DifferenceRun(nA, nB);
  }

  setSizes(nA: number, nB: number): void {
    if (nA === this.run.nA && nB === this.run.nB) return;
    if (this.run.count > 0) this.ghost = this.run;
    this.run = new DifferenceRun(nA, nB);
    this.latest = null;
  }

  repeatOne(): void {
    this.latest = addRepeats(this.rng, this.run, 1);
  }

  repeatMany(count = MANY): void {
    this.latest = addRepeats(this.rng, this.run, count);
  }

  clear(): void {
    this.run = new DifferenceRun(this.run.nA, this.run.nB);
    this.ghost = null;
    this.latest = null;
  }
}

export function presetFor(nA: number, nB: number): SizePreset | null {
  return PRESETS.find((p) => p.nA === nA && p.nB === nB) ?? null;
}
