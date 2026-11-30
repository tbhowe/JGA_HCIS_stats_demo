import { test } from '@playwright/test';

/**
 * A screen recording of a demo's presenter sequence at 1280 × 630, with pauses
 * where the presenter would talk. Run: npx playwright test record
 * The video lands in screenshots/recordings/.
 */
const SEQUENCES: Record<string, { url: string; steps: Array<[string[], number]> }> = {
  demo1: {
    url: '#/sampling?n=50&seed=7',
    steps: [
      [[], 2500],
      [['Space'], 3000],
      [['Space'], 2200],
      [['Space'], 2800],
      [['m'], 5000],
      [['2', 'Space'], 3200],
      [['m'], 5500],
    ],
  },
};

for (const [name, seq] of Object.entries(SEQUENCES)) {
  test(`record ${name}`, async ({ browser }) => {
    test.setTimeout(120_000);
    const ctx = await browser.newContext({
      viewport: { width: 1280, height: 630 },
      recordVideo: { dir: 'screenshots/recordings/raw', size: { width: 1280, height: 630 } },
    });
    const page = await ctx.newPage();
    await page.goto(seq.url);
    await page.evaluate(() => document.fonts.ready);
    for (const [keys, pause] of seq.steps) {
      for (const k of keys) await page.keyboard.press(k);
      await page.waitForTimeout(pause);
    }
    const video = page.video();
    await ctx.close();
    if (video) await video.saveAs(`screenshots/recordings/${name}.webm`);
  });
}
