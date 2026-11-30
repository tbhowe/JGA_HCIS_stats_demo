import { scaleLinear } from 'd3-scale';
import { describe, expect, it } from 'vitest';
import { averageBins } from '../demos/sampling-distribution/model';
import { makeSumGridBins } from '../engine/bins';
import { Prng } from '../engine/prng';
import { takeSampleSums } from '../engine/simulate';
import { pileGeometry } from './chart';

/**
 * Demo 2's ghost after a switch from n = 50 to n = 200, at the plot size of a
 * 1280 × 630 screen (about 860 × 170 px).
 */
describe('Demo 2 ghost stays clearly visible after a size switch', () => {
  const plot = { x: 0, y: 0, w: 860, h: 170 };
  const x = scaleLinear().domain([2, 8]).range([0, 860]);
  const ghostSums = Array.from(takeSampleSums(new Prng(1), 50, 2000).sums);
  const ghostBins = makeSumGridBins(50, 2, 8, 0.2, 'any');
  const ghostCounts = new Array(ghostBins.count).fill(0);
  for (const s of ghostSums) {
    const i = ghostBins.indexOfSum(s);
    if (i >= 0 && i < ghostBins.count) ghostCounts[i]++;
  }
  const ghost = { bins: ghostBins, counts: ghostCounts, total: ghostSums.length };
  const newSums = Array.from(takeSampleSums(new Prng(2), 200, 1000).sums);
  const bins = averageBins(200);

  for (const count of [0, 1, 50, 200, 1000]) {
    it(`with ${count} averages in the new pile`, () => {
      const items = newSums.slice(0, count).map((s) => bins.indexOfSum(s));
      const geom = pileGeometry({ plot, x, bins, itemBins: items, colour: '#000', ghost, dotMax: 16, dotMin: 8, gap: 2, maxDots: 300, u: 1 });
      expect(geom.ghostPath).not.toBeNull();
      // Clearly visible: its peak reaches at least 30% of the plot height, and it fits.
      expect(geom.ghostPeak).toBeGreaterThan(0.3 * plot.h);
      expect(geom.ghostPeak).toBeLessThanOrEqual(plot.h + 0.5);
      // It holds max(count, 200) averages: its peak share per day times that count, on the pile's scale.
      let shareMax = 0;
      for (let i = 0; i < ghostBins.count; i++) shareMax = Math.max(shareMax, ghostCounts[i] / ghost.total / ghostBins.width);
      expect(geom.ghostPeak).toBeCloseTo(shareMax * Math.max(count, 200) * geom.k, 6);
      // The current pile fits too.
      for (const b of geom.bars) expect(geom.baseline - b.y).toBeLessThanOrEqual(plot.h + 0.5);
    });
  }
});
