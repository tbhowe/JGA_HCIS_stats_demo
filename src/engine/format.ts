/** Number formatting for on-screen text: UK style, true minus signs. */

const MINUS = '−';

/** Fixed decimals, with a true minus sign and no "−0.0". */
export function fmt(x: number, dp = 1): string {
  if (!Number.isFinite(x)) return '–';
  const s = Math.abs(x).toFixed(dp);
  const isZero = Number(s) === 0;
  return (x < 0 && !isZero ? MINUS : '') + s;
}

/** Signed: "+0.21", "−0.21", "0.00". */
export function fmtSigned(x: number, dp = 2): string {
  if (!Number.isFinite(x)) return '–';
  const s = Math.abs(x).toFixed(dp);
  if (Number(s) === 0) return s;
  return (x < 0 ? MINUS : '+') + s;
}

/** Whole numbers with thousands separators: 1,970. */
export function fmtInt(n: number): string {
  return Math.round(n).toLocaleString('en-GB');
}

/** Percentage: 0.107 -> "10.7%". */
export function fmtPct(x: number, dp = 1): string {
  return `${(x * 100).toFixed(dp)}%`;
}

/** Axis tick label with a true minus sign and no trailing zeros: −1.5, −1, 0, 0.5. */
export function fmtTick(x: number): string {
  const r = Math.round(x * 1000) / 1000;
  if (r === 0) return '0';
  return (r < 0 ? MINUS : '') + String(Math.abs(r));
}
