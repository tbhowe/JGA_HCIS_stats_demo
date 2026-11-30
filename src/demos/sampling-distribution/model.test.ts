import { describe, expect, it } from 'vitest';
import { AXIS, SAMPLE_SIZES, averageBins } from './model';

describe('Demo 2 histogram bins', () => {
  for (const n of SAMPLE_SIZES) {
    it(`n = ${n}: 0.1-day bins on 2 to 8 days, each a whole number of grid points, edges halfway`, () => {
      const bins = averageBins(n);
      expect(bins.width).toBeCloseTo(0.1, 12);
      expect(bins.k).toBe(Math.round(0.1 * n));
      for (let i = 0; i < bins.count; i++) {
        const loS = bins.lo(i) * n;
        const hiS = bins.hi(i) * n;
        expect(Math.abs(loS - Math.round(loS - 0.5) - 0.5)).toBeLessThan(1e-9);
        expect(Math.abs(hiS - Math.round(hiS - 0.5) - 0.5)).toBeLessThan(1e-9);
        let pts = 0;
        for (let s = Math.ceil(loS); s < hiS; s++) pts++;
        expect(pts).toBe(bins.k);
      }
      expect(bins.lo(0)).toBeLessThanOrEqual(AXIS.min + 1e-9);
      expect(bins.hi(bins.count - 1)).toBeGreaterThanOrEqual(AXIS.max - 1e-9);
    });
  }
});
