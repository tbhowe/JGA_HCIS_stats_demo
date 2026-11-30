import { T_MS, type Animator } from './animator';

/** Big batches: only the first few dots fly, then the bars grow. */
export const BIG_BATCH = {
  /** Dots that fly. */
  flights: 60,
  /** ms between their launches. */
  gap: 30,
  /** ms for the rest of the batch to grow into the bars. */
  ramp: 1200,
} as const;

/**
 * The batch items the sample panel shows: about three a second while dots
 * fly, and the last item, shown when the batch finishes.
 */
export function panelPicks(count: number): Set<number> {
  const picks = new Set<number>();
  const every = Math.max(1, Math.ceil(T_MS.panel / BIG_BATCH.gap));
  for (let k = 0; k < Math.min(count, BIG_BATCH.flights); k += every) picks.add(k);
  if (count > 0) picks.add(count - 1);
  return picks;
}

/**
 * Play a batch of `count` new items. The first BIG_BATCH.flights fly in one
 * after another; once they have landed, the rest are revealed over
 * BIG_BATCH.ramp ms so the bars grow. Returns the time the batch finishes.
 */
export function playBatch(
  anim: Animator,
  opts: {
    count: number;
    /** Schedule item k's flight no earlier than `desired`; return its launch time. */
    launch: (k: number, desired: number) => number;
    /** Show item k in the sample panel (called for panelPicks items only). */
    showPanel: (k: number) => void;
    picks: Set<number>;
    /** Reveal the first n items of the batch without a flight. */
    revealTo: (n: number) => void;
  },
): void {
  const now = anim.now();
  const nFly = Math.min(opts.count, BIG_BATCH.flights);
  let lastLaunch = now;
  for (let k = 0; k < nFly; k++) {
    const t = opts.launch(k, now + k * BIG_BATCH.gap);
    lastLaunch = t;
    if (opts.picks.has(k)) anim.after(t - now, () => opts.showPanel(k));
  }
  if (opts.count <= nFly) return;
  const rampStart = lastLaunch + anim.flightMs + 20 - now;
  const rampMs = anim.reduced ? 0 : BIG_BATCH.ramp;
  anim.after(rampStart, () => anim.ramp(rampMs, (p) => opts.revealTo(nFly + Math.round(p * (opts.count - nFly)))));
  anim.after(rampStart + rampMs + 20, () => opts.showPanel(opts.count - 1));
}
