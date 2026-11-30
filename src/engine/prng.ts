/**
 * Seedable PRNG (mulberry32). Small, fast and good enough for teaching
 * simulations. Its whole state is one 32-bit integer, so it can be copied
 * into a Web Worker and back without losing its place in the stream.
 */
export class Prng {
  private a: number;

  constructor(seed: number) {
    this.a = seed >>> 0;
  }

  /** Uniform on [0, 1). */
  next(): number {
    this.a = (this.a + 0x6d2b79f5) >>> 0;
    let t = this.a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  }

  get state(): number {
    return this.a;
  }

  set state(value: number) {
    this.a = value >>> 0;
  }
}

/** A fresh six-digit seed: short enough to read off the screen and type back in. */
export function newSeed(): number {
  const buf = new Uint32Array(1);
  crypto.getRandomValues(buf);
  return 100000 + (buf[0] % 900000);
}

/** Parse a seed from the URL. Returns null when missing or not a whole number. */
export function parseSeed(raw: string | null): number | null {
  if (raw == null || !/^\d{1,10}$/.test(raw.trim())) return null;
  const v = Number(raw);
  return v >= 0 && v <= 0xffffffff ? v : null;
}
