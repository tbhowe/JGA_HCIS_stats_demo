import { expect, test } from '@playwright/test';
import { settle, siteBase, watch } from './helpers';

/**
 * Review screenshots that follow the presenter's sequence for each demo, one
 * screenshot per step, seed 7. State carries over from step to step, as it
 * does live. Saves screenshots/<viewport>/<demo>-step<N>.png, or
 * screenshots/<browser>/<viewport>/... when BROWSER is set.
 *
 * Every step also checks: no console errors, no layout shifts, the tab title,
 * and no requests outside the site.
 *
 * Run: npx playwright test screenshots
 * Live site in Chrome: SITE_URL=https://tbhowe.github.io/JGA_HCIS_stats_demo/ BROWSER=chrome npx playwright test screenshots
 */

const OUT = process.env.BROWSER ? `screenshots/${process.env.BROWSER}` : 'screenshots';

const VIEWPORTS = [
  { name: '1280x630', width: 1280, height: 630 },
  { name: '1920x1080', width: 1920, height: 1080 },
];

type Action = string | { wait: number };

interface Sequence {
  name: string;
  url: string;
  tabTitle: string;
  /** One screenshot per step; a step is its keys, or { name, keys } to name the frame. */
  steps: Array<Action[] | { name: string; keys: Action[] }>;
}

const SEQUENCES: Sequence[] = [
  {
    name: 'demo1',
    url: '#/sampling?n=50&seed=7',
    tabTitle: 'Drawing Random Samples',
    steps: [
      [], // 1. the population
      ['Space'], // 2. one sample of 50
      ['Space', 'Space'], // 3. two more
      ['m'], // 4. draw 40
      ['2', 'Space'], // 5. samples of 1,000, one sample
      ['m'], // 6. draw 40
      [], // 7. question
    ],
  },
  {
    name: 'demo2',
    url: '#/sampling-distribution?n=50&seed=7',
    tabTitle: 'Building the Sampling Distribution',
    steps: [
      ['Space'], // 1. one sample
      ['Space', 'Space', 'Space', 'r', { wait: 10_000 }, 'r'], // 2. a few more, then run for 10 s
      ['m'], // 3. add 1,000
      { name: 'step4a-after-switch', keys: ['2'] }, // 4a. straight after the switch to n = 200
      { name: 'step4', keys: ['m'] }, // 4. n = 200 against the n = 50 ghost
      { name: 'step5', keys: ['t'] }, // 5. normal curve and 95% band
      { name: 'step6', keys: [] }, // 6. question
    ],
  },
  {
    name: 'demo3',
    url: '#/null-distribution?seed=7',
    tabTitle: 'The Null Distribution of a Difference',
    steps: [
      [], // 1. the population
      ['Space'], // 2. one repeat
      ['Space', 'Space'], // 3. two more
      ['m', 'm'], // 4. about 2,000 repeats
      ['g'], // 5. mark our gap
      ['t'], // 6. normal curve
      [], // 7. question
    ],
  },
];

for (const vp of VIEWPORTS) {
  test.describe(vp.name, () => {
    test.use({ viewport: { width: vp.width, height: vp.height } });

    test('landing', async ({ page, baseURL }) => {
      const w = await watch(page, siteBase(baseURL));
      await page.goto('#/');
      await settle(page);
      await page.screenshot({ path: `${OUT}/${vp.name}/landing.png` });
      expect(await page.title()).toBe('Live Sampling Demos');
      expect(await page.locator('.card').count()).toBe(3);
      expect(await w.shifts()).toEqual([]);
      expect(w.errors).toEqual([]);
      expect(w.external).toEqual([]);
    });

    for (const seq of SEQUENCES) {
      test(seq.name, async ({ page, baseURL }) => {
        test.setTimeout(120_000);
        const w = await watch(page, siteBase(baseURL));
        await page.goto(seq.url);
        await settle(page);
        expect(await page.title()).toBe(seq.tabTitle);
        expect(await w.layoutShifts(), 'layout shifts on load').toEqual([]);
        for (const [i, raw] of seq.steps.entries()) {
          const step = Array.isArray(raw) ? { name: `step${i + 1}`, keys: raw } : raw;
          for (const a of step.keys) {
            if (typeof a === 'string') {
              await page.keyboard.press(a);
              await page.waitForTimeout(60);
            } else await page.waitForTimeout(a.wait);
          }
          await settle(page);
          await page.screenshot({ path: `${OUT}/${vp.name}/${seq.name}-${step.name}.png` });
          expect(await w.layoutShifts(), `layout shifts in ${step.name}`).toEqual([]);
          expect(await page.title()).toBe(seq.tabTitle);
        }
        expect(w.errors).toEqual([]);
        expect(w.external).toEqual([]);
      });
    }
  });
}
