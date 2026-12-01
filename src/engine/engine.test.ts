import { describe, expect, it } from 'vitest';
import { makeFixedBins, makeSumGridBins, pointsPerBin, tailSegments } from './bins';
import { fmt, fmtInt, fmtSigned, fmtTick } from './format';
import {
  TRUE_AVERAGE,
  TRUE_SD,
  cdf,
  drawSample,
  drawSampleSum,
  drawWait,
  pmf,
  quantileWait,
} from './population';
import { Prng, parseSeed } from './prng';
import { AverageRun, DifferenceRun, addRepeats, takeSampleSums } from './simulate';
import { mean, quantileSorted, sd, seOfAverage, seOfDifference, twoSidedNormalP } from './stats';

describe('PRNG', () => {
  it('gives the same stream for the same seed', () => {
    const a = new Prng(12345);
    const b = new Prng(12345);
    for (let i = 0; i < 10_000; i++) expect(a.next()).toBe(b.next());
  });

  it('gives different streams for different seeds', () => {
    const a = new Prng(1);
    const b = new Prng(2);
    let same = 0;
    for (let i = 0; i < 1000; i++) if (a.next() === b.next()) same++;
    expect(same).toBeLessThan(5);
  });

  it('stays in [0, 1)', () => {
    const r = new Prng(99);
    for (let i = 0; i < 100_000; i++) {
      const u = r.next();
      expect(u >= 0 && u < 1).toBe(true);
    }
  });

  it('can be copied mid-stream by its state', () => {
    const a = new Prng(7);
    for (let i = 0; i < 100; i++) a.next();
    const b = new Prng(0);
    b.state = a.state;
    for (let i = 0; i < 100; i++) expect(b.next()).toBe(a.next());
  });

  it('parses seeds from the URL', () => {
    expect(parseSeed('7')).toBe(7);
    expect(parseSeed('482913')).toBe(482913);
    expect(parseSeed(null)).toBeNull();
    expect(parseSeed('abc')).toBeNull();
    expect(parseSeed('-3')).toBeNull();
  });

  it('gives the same samples for the same seed', () => {
    const a = drawSample(new Prng(42), 500);
    const b = drawSample(new Prng(42), 500);
    expect(Array.from(a)).toEqual(Array.from(b));
  });
});

describe('Population: exact properties the deck relies on', () => {
  it('has a true average of exactly 5.0 days', () => {
    expect(TRUE_AVERAGE).toBeCloseTo(5, 12);
    let m = 0;
    for (let k = 0; k < 2000; k++) m += k * pmf(k);
    expect(m).toBeCloseTo(5, 9);
  });

  it('has a true SD of 7.497 days', () => {
    expect(TRUE_SD).toBeCloseTo(7.497, 3);
    let v = 0;
    for (let k = 0; k < 2000; k++) v += (k - 5) ** 2 * pmf(k);
    expect(Math.sqrt(v)).toBeCloseTo(TRUE_SD, 9);
  });

  it('has a median of 2 days', () => {
    expect(quantileWait(0.5)).toBe(2);
  });

  it('has 42% same-day waits', () => {
    expect(pmf(0)).toBe(0.42);
  });

  it('has 10.3% waiting over 14 days', () => {
    expect(1 - cdf(14)).toBeCloseTo(0.103, 3);
  });

  it('has a 99.9th percentile of 52 days', () => {
    expect(quantileWait(0.999)).toBe(52);
  });

  it('has about 0.4% of waits above 40 days (rare enough to clip at the axis edge)', () => {
    // 0.58 × 0.884^40. The brief says "about 0.6%"; the defined population gives 0.42%.
    expect(1 - cdf(40)).toBeCloseTo(0.0042, 4);
  });

  it('has shares that add to 1', () => {
    let s = 0;
    for (let k = 0; k < 2000; k++) s += pmf(k);
    expect(s).toBeCloseTo(1, 12);
  });
});

describe('Population sampler', () => {
  const N = 1_000_000;
  const rng = new Prng(20261130);
  const draws = new Float64Array(N);
  let zeros = 0;
  for (let i = 0; i < N; i++) {
    const w = drawWait(rng);
    draws[i] = w;
    if (w === 0) zeros++;
  }

  it('over a million draws, the mean is within 0.02 of 5.0', () => {
    expect(Math.abs(mean(draws) - 5)).toBeLessThan(0.02);
  });

  it('over a million draws, the SD is within 0.05 of 7.497', () => {
    expect(Math.abs(sd(draws) - 7.497)).toBeLessThan(0.05);
  });

  it('over a million draws, the share of zeros is within 0.005 of 0.42', () => {
    expect(Math.abs(zeros / N - 0.42)).toBeLessThan(0.005);
  });

  it('only gives whole days of 0 or more', () => {
    for (let i = 0; i < 10_000; i++) {
      expect(Number.isInteger(draws[i]) && draws[i] >= 0).toBe(true);
    }
  });

  it('gives the same sum whether or not the waits are kept', () => {
    const a = drawSample(new Prng(5), 777).reduce((s, w) => s + w, 0);
    const b = drawSampleSum(new Prng(5), 777);
    expect(a).toBe(b);
  });
});

describe('Reference values: SE of the average', () => {
  const table: Array<[number, number, number]> = [
    [2, 5.3, 2],
    [10, 2.37, 2],
    [20, 1.68, 2],
    [50, 1.06, 2],
    [200, 0.53, 2],
    [1000, 0.237, 3],
  ];
  for (const [n, value, dp] of table) {
    it(`7.497 ÷ √${n} rounds to ${value}`, () => {
      expect(Number(seOfAverage(n).toFixed(dp))).toBe(value);
    });
  }

  for (const n of [2, 10, 20, 50, 200, 1000]) {
    it(`the SD of many averages of ${n} matches 7.497 ÷ √${n} within 3%`, () => {
      const reps = 20_000;
      const { sums } = takeSampleSums(new Prng(1000 + n), n, reps);
      const avgs = Array.from(sums, (s) => s / n);
      const rel = sd(avgs) / seOfAverage(n) - 1;
      expect(Math.abs(rel)).toBeLessThan(0.03);
      expect(Math.abs(mean(avgs) - 5)).toBeLessThan(4 * seOfAverage(n) / Math.sqrt(reps));
    });
  }
});

describe('Reference values: the null distribution of a difference', () => {
  it('has SE 0.3725 days for samples of 510 and 1,970', () => {
    expect(seOfDifference(510, 1970)).toBeCloseTo(0.3725, 4);
  });

  it('gives normal-curve p-values of about 0.107, 0.023 and 0.001 for the three presets', () => {
    expect(twoSidedNormalP(0.6, seOfDifference(510, 1970))).toBeCloseTo(0.107, 3);
    expect(twoSidedNormalP(0.6, seOfDifference(1020, 3940))).toBeCloseTo(0.023, 3);
    expect(twoSidedNormalP(0.6, seOfDifference(2040, 7880))).toBeCloseTo(0.001, 3);
  });

  it('simulates differences with SD near 0.3725 and about 10.7% at least 0.6 from zero', () => {
    const run = new DifferenceRun(510, 1970);
    addRepeats(new Prng(31), run, 10_000);
    expect(run.count).toBe(10_000);
    expect(Math.abs(run.stats.sd / 0.3725 - 1)).toBeLessThan(0.03);
    expect(Math.abs(run.stats.mean)).toBeLessThan(0.015);
    expect(Math.abs(run.shareAtLeast(0.6) - 0.107)).toBeLessThan(0.01);
  });

  it('simulates about 2.3% at least 0.6 from zero for sizes 1,020 and 3,940', () => {
    const run = new DifferenceRun(1020, 3940);
    addRepeats(new Prng(32), run, 5_000);
    expect(Math.abs(run.shareAtLeast(0.6) - 0.023)).toBeLessThan(0.007);
  });

  it('counts the p-value from exact differences, not rounded ones', () => {
    const run = new DifferenceRun(10, 10);
    run.push(56, 50); // difference exactly 0.6
    run.push(50, 56); // exactly −0.6
    run.push(55, 50); // 0.5
    expect(run.countAtLeast(0.6)).toBe(2);
    expect(run.shareAtLeast(0.6)).toBeCloseTo(2 / 3, 12);
  });

  it('keeps the shown pair consistent with the run', () => {
    const run = new DifferenceRun(51, 197);
    const pair = addRepeats(new Prng(3), run, 25)!;
    expect(run.difference(24)).toBeCloseTo(pair.a.sum / 51 - pair.b.sum / 197, 12);
  });
});

describe('Bins for averages of whole-day waits (no comb artefacts)', () => {
  const cases: Array<[number, number, number, number]> = [];
  // The bins the demos draw: Demo 1's rows (50, 1,000), Demo 2's pile (50, 200)
  // and Demo 2's ghost (0.2-day bins), all on the 2 to 8 day axis.
  for (const n of [50, 200, 1000]) cases.push([n, 2, 8, 0.1]);
  for (const n of [50, 200]) cases.push([n, 2, 8, 0.2]);

  for (const [n, min, max, target] of cases) {
    it(`n = ${n}, ${target}-day bins: every bin holds the same number of grid points, edges halfway`, () => {
      const bins = makeSumGridBins(n, min, max, target);
      expect(bins.width).toBeCloseTo(target, 12);
      for (let i = 0; i < bins.count; i++) {
        const loS = bins.lo(i) * n;
        const hiS = bins.hi(i) * n;
        // Edges sit exactly halfway between grid points s/n.
        expect(Math.abs(loS - Math.round(loS - 0.5) - 0.5)).toBeLessThan(1e-9);
        expect(Math.abs(hiS - Math.round(hiS - 0.5) - 0.5)).toBeLessThan(1e-9);
        // Each bin holds exactly k grid points.
        let pts = 0;
        for (let s = Math.ceil(loS); s < hiS; s++) pts++;
        expect(pts).toBe(bins.k);
        // Adjacent bins share edges.
        if (i > 0) expect(bins.lo(i)).toBeCloseTo(bins.hi(i - 1), 12);
      }
      // The first and last bins reach the axis ends.
      expect(bins.lo(0)).toBeLessThanOrEqual(min + 1e-9);
      expect(bins.hi(bins.count - 1)).toBeGreaterThanOrEqual(max - 1e-9);
    });

    it(`n = ${n}, ${target}-day bins: indexing by sum agrees with the edges`, () => {
      const bins = makeSumGridBins(n, min, max, target);
      const sMin = Math.ceil(bins.lo(0) * n);
      const sMax = Math.floor(bins.hi(bins.count - 1) * n);
      for (let s = sMin; s <= sMax; s++) {
        const i = bins.indexOfSum(s);
        expect(i).toBeGreaterThanOrEqual(0);
        expect(i).toBeLessThan(bins.count);
        expect(s / n).toBeGreaterThan(bins.lo(i));
        expect(s / n).toBeLessThan(bins.hi(i));
      }
      expect(bins.indexOfSum(sMin - 1)).toBe(-1);
      expect(bins.indexOfSum(sMax + 1)).toBe(bins.count);
    });
  }

  it('centres a bin on the true average when k is odd (n = 50, k = 5)', () => {
    const bins = makeSumGridBins(50, 2, 8, 0.1);
    const i = bins.indexOfSum(250);
    expect((bins.lo(i) + bins.hi(i)) / 2).toBeCloseTo(5, 12);
  });

  it('gives a histogram of simulated averages with no empty bins inside the bulk', () => {
    const n = 50;
    const bins = makeSumGridBins(n, 2, 8, 0.1);
    const counts = new Array(bins.count).fill(0);
    const { sums } = takeSampleSums(new Prng(77), n, 20_000);
    for (const s of sums) {
      const i = bins.indexOfSum(s);
      if (i >= 0 && i < bins.count) counts[i]++;
    }
    // Between 3.5 and 6.5 days every bin is well filled, and no bin is a
    // spike or a gap against its neighbours' average.
    for (let i = 1; i < bins.count - 1; i++) {
      if (bins.lo(i) < 3.5 || bins.hi(i) > 6.5) continue;
      const neighbours = (counts[i - 1] + counts[i + 1]) / 2;
      expect(counts[i]).toBeGreaterThan(0.6 * neighbours);
      expect(counts[i]).toBeLessThan(1.6 * neighbours);
    }
  });

  it('allows even k, so 0.1-day bins hold 20 grid points at n = 200', () => {
    expect(pointsPerBin(200, 0.1)).toBe(20);
    expect(pointsPerBin(1000, 0.1)).toBe(100);
    const bins = makeSumGridBins(200, 2, 8, 0.1);
    expect(bins.width).toBeCloseTo(0.1, 12);
  });
});

describe('Bins for differences and the shaded tails', () => {
  const bins = makeFixedBins(-1.5, 1.5, 0.05);

  it('has 60 bins of 0.05 days', () => {
    expect(bins.count).toBe(60);
  });

  it('puts the default gap of 0.6 on a bin edge', () => {
    const edges = Array.from({ length: bins.count + 1 }, (_, i) => (i < bins.count ? bins.lo(i) : bins.hi(i - 1)));
    expect(edges.some((e) => Math.abs(e - 0.6) < 1e-12)).toBe(true);
    expect(edges.some((e) => Math.abs(e + 0.6) < 1e-12)).toBe(true);
  });

  it('shades whole bars beyond the gap and nothing inside it', () => {
    expect(tailSegments(0.6, 0.65, 0.6)).toEqual([[0.6, 0.65]]);
    expect(tailSegments(0.55, 0.6, 0.6)).toEqual([]);
    expect(tailSegments(-0.65, -0.6, 0.6)).toEqual([[-0.65, -0.6]]);
    expect(tailSegments(-0.6, -0.55, 0.6)).toEqual([]);
  });

  it('clips a bar that straddles the gap exactly at the line', () => {
    const [seg] = tailSegments(0.6, 0.65, 0.62);
    expect(seg[0]).toBe(0.62);
    expect(seg[1]).toBe(0.65);
    const [neg] = tailSegments(-0.65, -0.6, 0.62);
    expect(neg[0]).toBe(-0.65);
    expect(neg[1]).toBe(-0.62);
  });

  it('indexes values on edges into the bin above', () => {
    expect(bins.indexOf(0.6)).toBe(42);
    expect(bins.indexOf(0)).toBe(30);
    expect(bins.indexOf(-1.6)).toBe(-1);
    expect(bins.indexOf(1.5)).toBe(60);
  });
});

describe('Running statistics and quantiles', () => {
  it('match the batch versions', () => {
    const run = new AverageRun(50);
    const { sums } = takeSampleSums(new Prng(9), 50, 500);
    for (const s of sums) run.push(s);
    const avgs = Array.from(sums, (s) => s / 50);
    expect(run.stats.mean).toBeCloseTo(mean(avgs), 10);
    expect(run.stats.sd).toBeCloseTo(sd(avgs), 10);
  });

  it('interpolate quantiles', () => {
    expect(quantileSorted([1, 2, 3, 4, 5], 0.5)).toBe(3);
    expect(quantileSorted([1, 2, 3, 4], 0.5)).toBe(2.5);
  });
});

describe('Formatting', () => {
  it('uses true minus signs and UK thousands separators', () => {
    expect(fmtSigned(0.214)).toBe('+0.21');
    expect(fmtSigned(-0.214)).toBe('−0.21');
    expect(fmtSigned(-0.001)).toBe('0.00');
    expect(fmt(-0.04, 1)).toBe('0.0');
    expect(fmtInt(1970)).toBe('1,970');
    expect(fmtTick(-1.5)).toBe('−1.5');
    expect(fmtTick(0)).toBe('0');
  });
});

describe('Batch draws with kept waits use the stream like single draws', () => {
  it('Demo 3: repeatMany with kept pairs gives the same differences as repeated repeatOne', async () => {
    const { NullDistributionModel } = await import('../demos/null-distribution/model');
    const a = new NullDistributionModel(11, 510, 1970);
    const b = new NullDistributionModel(11, 510, 1970);
    a.repeatMany(300, new Set([0, 12, 24]));
    for (let i = 0; i < 300; i++) b.repeatOne();
    expect(a.run.nums).toEqual(b.run.nums);
  });

  it('Demo 2: drawMany with kept samples gives the same averages as repeated drawOne', async () => {
    const { SamplingDistributionModel } = await import('../demos/sampling-distribution/model');
    const a = new SamplingDistributionModel(12, 50);
    const b = new SamplingDistributionModel(12, 50);
    a.drawMany(300, new Set([0, 12, 24]));
    for (let i = 0; i < 300; i++) b.drawOne();
    expect(a.run.sums).toEqual(b.run.sums);
  });
});
