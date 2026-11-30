import { describe, expect, it } from 'vitest';
import { AXES, AXIS_MODES, SAMPLE_SIZES, averageBins } from './model';

describe('Demo 2 histogram bins', () => {
  for (const axis of AXIS_MODES) {
    for (const n of SAMPLE_SIZES) {
      it(`${axis} axis, n = ${n}: ${AXES[axis].binWidth(n)}-day bins, each a whole number of grid points, edges halfway`, () => {
        const bins = averageBins(n, axis);
        expect(bins.width).toBeCloseTo(AXES[axis].binWidth(n), 12);
        expect(Number.isInteger(bins.k)).toBe(true);
        for (let i = 0; i < bins.count; i++) {
          const loS = bins.lo(i) * n;
          const hiS = bins.hi(i) * n;
          expect(Math.abs(loS - Math.round(loS - 0.5) - 0.5)).toBeLessThan(1e-9);
          expect(Math.abs(hiS - Math.round(hiS - 0.5) - 0.5)).toBeLessThan(1e-9);
          let pts = 0;
          for (let s = Math.ceil(loS); s < hiS; s++) pts++;
          expect(pts).toBe(bins.k);
        }
        expect(bins.lo(0)).toBeLessThanOrEqual(AXES[axis].min + 1e-9);
        expect(bins.hi(bins.count - 1)).toBeGreaterThanOrEqual(AXES[axis].max - 1e-9);
      });
    }
  }

  it('uses equal bin widths for n = 10, 50 and 200 on the wide axis', () => {
    const widths = [10, 50, 200].map((n) => averageBins(n, 'wide').width);
    for (const w of widths) expect(w).toBeCloseTo(0.2, 12);
  });
});
