import type { Prng } from './prng';

/**
 * The simulated GP practice: "every appointment the practice gives".
 *
 * Each wait W (whole days):
 *   - with probability 0.42 the appointment is the same day, W = 0;
 *   - otherwise W = G, G geometric on {1, 2, 3, ...} with p = 0.116.
 *
 * G is drawn by inversion: G = ceil(ln(U) / ln(1 - p)), U uniform on (0, 1].
 */
export const P_SAME_DAY = 0.42;
export const P_GEOM = 0.116;

const Q = 1 - P_GEOM;
const LN_Q = Math.log(Q);

/** Exact true average: (1 - 0.42) / 0.116 = 5 days. */
export const TRUE_AVERAGE = (1 - P_SAME_DAY) / P_GEOM;

/** Exact true SD: sqrt(0.58 * (2 - p) / p^2 - 5^2) = 7.497 days. */
export const TRUE_SD = Math.sqrt(
  ((1 - P_SAME_DAY) * (2 - P_GEOM)) / (P_GEOM * P_GEOM) - TRUE_AVERAGE * TRUE_AVERAGE,
);

/** The SD as the deck writes it in formulas ("7.5 ÷ √n"). */
export const TRUE_SD_DISPLAY = '7.5';

export function drawWait(rng: Prng): number {
  if (rng.next() < P_SAME_DAY) return 0;
  const u = 1 - rng.next(); // (0, 1]
  const g = Math.ceil(Math.log(u) / LN_Q);
  // u = 1 exactly would give 0; G lives on {1, 2, ...}.
  return g < 1 ? 1 : g;
}

/** Draw a sample of n waits. Consumes the stream exactly as n calls to drawWait. */
export function drawSample(rng: Prng, n: number): Int32Array {
  const out = new Int32Array(n);
  for (let i = 0; i < n; i++) out[i] = drawWait(rng);
  return out;
}

/** Sum of a sample of n waits, without keeping the waits. Same stream use as drawSample. */
export function drawSampleSum(rng: Prng, n: number): number {
  let s = 0;
  for (let i = 0; i < n; i++) s += drawWait(rng);
  return s;
}

/** Exact share of appointments with a wait of exactly k days. */
export function pmf(k: number): number {
  if (k < 0 || !Number.isInteger(k)) return 0;
  if (k === 0) return P_SAME_DAY;
  return (1 - P_SAME_DAY) * P_GEOM * Math.pow(Q, k - 1);
}

/** Exact share of appointments with a wait of k days or fewer. */
export function cdf(k: number): number {
  if (k < 0) return 0;
  const kk = Math.floor(k);
  return P_SAME_DAY + (1 - P_SAME_DAY) * (1 - Math.pow(Q, kk));
}

/** Smallest whole-day wait w with cdf(w) >= prob. */
export function quantileWait(prob: number): number {
  let k = 0;
  while (cdf(k) < prob - 1e-15) k++;
  return k;
}
