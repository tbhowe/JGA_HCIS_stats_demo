import { readFileSync } from 'node:fs';
import { expect, test, type Page } from '@playwright/test';
import { settle, siteBase, watch } from './helpers';

/**
 * Deep links: each demo's starting state comes entirely from its link, old or
 * unknown settings are ignored without errors, and every link in the README works.
 */

test.use({ viewport: { width: 1280, height: 630 } });

const TITLES: Record<string, string> = {
  '': 'Live Sampling Demos',
  '/': 'Live Sampling Demos',
  '/sampling': 'Drawing Random Samples',
  '/sampling-distribution': 'Building the Sampling Distribution',
  '/null-distribution': 'The Null Distribution of a Difference',
};

const LIVE = 'https://tbhowe.github.io/JGA_HCIS_stats_demo/';

/** Every link to the live site in the README, as the hash part (or '' for the site root). */
function readmeLinks(): string[] {
  const md = readFileSync('README.md', 'utf8');
  const found = md.match(/https:\/\/tbhowe\.github\.io\/JGA_HCIS_stats_demo\/[^\s|)`]*/g) ?? [];
  return [...new Set(found.map((u) => u.slice(LIVE.length)))];
}

function routeOf(hash: string): string {
  return hash.replace(/^#/, '').split('?')[0];
}

/** A fresh page load (going to the same hash again would not reload the page). */
async function open(page: Page, hash: string) {
  await page.goto('about:blank');
  await page.goto(hash || './');
  await settle(page);
}

/** The drawing area after one Space press, as an image: a fingerprint of the run. */
async function afterOneDraw(page: Page, hash: string): Promise<Buffer> {
  await open(page, hash);
  await page.keyboard.press('Space');
  await settle(page);
  return page.locator('.stage').screenshot();
}

test('every link in the README opens the right page, with its seed, and no errors', async ({ page, baseURL }) => {
  const links = readmeLinks();
  expect(links.length).toBeGreaterThanOrEqual(4);
  const w = await watch(page, siteBase(baseURL));
  for (const hash of links) {
    await open(page, hash);
    expect(await page.title(), hash).toBe(TITLES[routeOf(hash)]);
    const seed = new URLSearchParams(hash.split('?')[1] ?? '').get('seed');
    if (seed) await expect(page.locator('.seed'), hash).toHaveText(`Seed ${seed}`);
  }
  expect(w.errors).toEqual([]);
  expect(w.external).toEqual([]);
});

test('the same link gives the same run; another seed gives another', async ({ page }) => {
  for (const hash of ['#/sampling?n=50&seed=7', '#/sampling-distribution?n=50&seed=7', '#/null-distribution?seed=7']) {
    const a = await afterOneDraw(page, hash);
    const b = await afterOneDraw(page, hash);
    expect(a.equals(b), `${hash} twice`).toBe(true);
    const c = await afterOneDraw(page, hash.replace('seed=7', 'seed=8'));
    expect(a.equals(c), `${hash} against seed 8`).toBe(false);
  }
});

test('settings in the link are honoured', async ({ page }) => {
  const pressed = () => page.locator('[aria-pressed="true"]').allTextContents();
  await open(page, '#/sampling?n=1000&seed=7');
  expect(await pressed()).toEqual(['1,000']);
  await open(page, '#/sampling-distribution?n=200&overlay=1&seed=7');
  expect((await pressed()).map((s) => s.replace(/T$/, ''))).toEqual(['200', 'Curve']);
  await open(page, '#/null-distribution?mark=1&overlay=1&seed=7');
  expect((await pressed()).map((s) => s.replace(/[GT]$/, ''))).toEqual(['Mark our gap', 'Curve']);
  await open(page, '#/null-distribution?seed=7');
  expect(await pressed()).toEqual([]);
});

// Links with settings from earlier versions (speed, axis, extra sample sizes,
// Demo 3 presets and ghost) or nonsense values, each against the clean link it should match.
const OLD_LINKS: Array<[string, string]> = [
  ['#/sampling?n=50&seed=7&speed=fast&run=1', '#/sampling?n=50&seed=7'],
  ['#/sampling?n=10&seed=7', '#/sampling?n=50&seed=7'],
  ['#/sampling?n=200&speed=slow&seed=7', '#/sampling?n=50&seed=7'],
  ['#/sampling-distribution?n=10&axis=wide&zoom=1&speed=slow&seed=7', '#/sampling-distribution?n=50&seed=7'],
  ['#/sampling-distribution?n=2&axis=zoom&bands=68&seed=7', '#/sampling-distribution?n=50&seed=7'],
  ['#/sampling-distribution?n=1000&overlay=maybe&seed=7', '#/sampling-distribution?n=50&seed=7'],
  ['#/null-distribution?preset=x4&na=510&nb=1970&obs=0.6&ghost=1&run=1&speed=fast&seed=7', '#/null-distribution?seed=7'],
  ['#/null-distribution?na=abc&nb=-5&obs=9&seed=7', '#/null-distribution?seed=7'],
];

for (const [old, clean] of OLD_LINKS) {
  test(`ignores old or unknown settings: ${old}`, async ({ page, baseURL }) => {
    const w = await watch(page, siteBase(baseURL));
    const a = await afterOneDraw(page, old);
    expect(await page.title()).toBe(TITLES[routeOf(old)]);
    const b = await afterOneDraw(page, clean);
    expect(a.equals(b)).toBe(true);
    expect(w.errors).toEqual([]);
  });
}

test('a seed that is not a number gives a fresh random seed, without errors', async ({ page, baseURL }) => {
  const w = await watch(page, siteBase(baseURL));
  await open(page, '#/sampling?seed=abc');
  await expect(page.locator('.seed')).toHaveText(/^Seed \d+$/);
  expect(w.errors).toEqual([]);
});

test('pasting a new link into the same tab starts that demo afresh', async ({ page }) => {
  const fresh = await (async () => {
    await open(page, '#/sampling?n=50&seed=8');
    return page.locator('.stage').screenshot();
  })();
  await open(page, '#/sampling?n=50&seed=7');
  await page.keyboard.press('Space');
  await settle(page);
  await page.evaluate(() => {
    location.hash = '#/sampling?n=50&seed=8';
  });
  await settle(page);
  await expect(page.locator('.seed')).toHaveText('Seed 8');
  expect((await page.locator('.stage').screenshot()).equals(fresh)).toBe(true);
});

test('the landing page has one card per demo, each opening its demo', async ({ page }) => {
  await open(page, '');
  const cards = page.locator('.card');
  await expect(cards).toHaveCount(3);
  for (const [i, route] of ['/sampling', '/sampling-distribution', '/null-distribution'].entries()) {
    await open(page, '');
    await expect(cards.nth(i).locator('h2')).toHaveText(TITLES[route]);
    await cards.nth(i).click();
    await settle(page);
    expect(await page.title()).toBe(TITLES[route]);
    await expect(page.locator('h1')).toHaveText(TITLES[route]);
  }
});
