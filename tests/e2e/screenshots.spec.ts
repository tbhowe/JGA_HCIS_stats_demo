import { expect, test, type Page } from '@playwright/test';

/**
 * Layout screenshots for review. Each frame loads a deep link, presses the
 * presenter's keys, and saves a PNG to screenshots/<viewport>/<name>.png.
 * Run: npx playwright test screenshots
 */

const VIEWPORTS = [
  { name: '1280x630', width: 1280, height: 630 },
  { name: '1920x1080', width: 1920, height: 1080 },
];

interface Frame {
  name: string;
  url: string;
  keys: string[];
}

const FRAMES: Frame[] = [
  { name: 'landing', url: '#/', keys: [] },
  { name: 'demo1-d-presenter-mode', url: '#/sampling?seed=7', keys: ['m', '4', 'm', 'p'] },
  { name: 'demo1-a-start', url: '#/sampling?seed=7', keys: [] },
  { name: 'demo1-b-one-sample', url: '#/sampling?seed=7', keys: ['Space'] },
  { name: 'demo1-c-end-50-vs-1000', url: '#/sampling?seed=7', keys: ['m', '4', 'm'] },
  { name: 'demo2-a-one-sample', url: '#/sampling-distribution?seed=7', keys: ['Space'] },
  { name: 'demo2-b-1000-at-50', url: '#/sampling-distribution?seed=7', keys: ['m'] },
  { name: 'demo2-c-200-ghost-overlays-zoom', url: '#/sampling-distribution?seed=7', keys: ['m', '4', 'm', 't', 'a'] },
  { name: 'demo2-d-200-ghost-overlays-wide', url: '#/sampling-distribution?seed=7', keys: ['m', '4', 'm', 't'] },
  { name: 'demo3-a-one-repeat', url: '#/null-distribution?seed=7', keys: ['Space'] },
  { name: 'demo3-b-2000-gap-marked', url: '#/null-distribution?seed=7', keys: ['m', 'm', 'g'] },
  { name: 'demo3-c-x4-with-x1-ghost', url: '#/null-distribution?seed=7', keys: ['m', 'm', 'g', '3', 'm', 'm'] },
];

async function settle(page: Page) {
  await page.evaluate(() => document.fonts.ready);
  await page.waitForTimeout(250);
}

for (const vp of VIEWPORTS) {
  test.describe(vp.name, () => {
    test.use({ viewport: { width: vp.width, height: vp.height } });
    for (const f of FRAMES) {
      test(f.name, async ({ page }) => {
        const errors: string[] = [];
        page.on('console', (m) => {
          if (m.type() === 'error' || m.type() === 'warning') errors.push(m.text());
        });
        page.on('pageerror', (e) => errors.push(e.message));
        await page.goto(f.url);
        await settle(page);
        for (const k of f.keys) {
          await page.keyboard.press(k === 'Space' ? 'Space' : k);
          await page.waitForTimeout(60);
        }
        await settle(page);
        await page.screenshot({ path: `screenshots/${vp.name}/${f.name}.png` });
        expect(errors).toEqual([]);
      });
    }
  });
}
