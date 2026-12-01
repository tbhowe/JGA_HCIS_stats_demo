import type { Page } from '@playwright/test';

/** Wait for fonts, then for every drop to land. */
export async function settle(page: Page) {
  await page.evaluate(() => document.fonts.ready);
  await page.waitForTimeout(100);
  await page.waitForFunction(() => document.documentElement.dataset.animating !== 'true', null, { timeout: 30_000 });
  await page.waitForTimeout(300);
}

export interface Shift {
  value: number;
  /** What moved, and whether it is a readout's own number or unit (text inside .block-readout). */
  sources: Array<{ what: string; readout: boolean }>;
}

/**
 * Watches a page for console errors and warnings, uncaught errors, layout
 * shifts and requests that leave the site. Call before the first goto.
 *
 * Layout shifts come from the browser's Layout Instability API. A readout's
 * own text changing width (a count going from 99 to 100, say) shows there as a
 * shift of that text; that is the number changing, not the layout. `shifts()`
 * returns every report; `layoutShifts()` only those where anything else moved.
 */
export async function watch(page: Page, siteBase: string) {
  const errors: string[] = [];
  const external: string[] = [];
  page.on('console', (m) => {
    if (m.type() === 'error' || m.type() === 'warning') errors.push(m.text());
  });
  page.on('pageerror', (e) => errors.push(e.message));
  page.on('request', (r) => {
    const url = r.url();
    if (!url.startsWith(siteBase) && !url.startsWith('data:') && !url.startsWith('blob:')) external.push(url);
  });
  await page.addInitScript(() => {
    const w = window as unknown as { __shifts: Shift[] };
    w.__shifts = [];
    try {
      new PerformanceObserver((list) => {
        type Src = { node?: Node; previousRect: DOMRectReadOnly; currentRect: DOMRectReadOnly };
        const name = (n: Node | null | undefined): string => {
          if (!n) return '?';
          if (n.nodeType === Node.TEXT_NODE) return `"${(n.textContent ?? '').trim().slice(0, 40)}" in ${name(n.parentNode)}`;
          const el = n as Element;
          const cls = el.getAttribute?.('class');
          return `${el.nodeName.toLowerCase()}${cls ? '.' + cls.split(' ').join('.') : ''}`;
        };
        const r = (b: DOMRectReadOnly) => `${b.x.toFixed(2)},${b.y.toFixed(2)} ${b.width.toFixed(2)}x${b.height.toFixed(2)}`;
        for (const e of list.getEntries() as unknown as Array<{ value: number; sources?: Src[] }>) {
          w.__shifts.push({
            value: e.value,
            sources: (e.sources ?? []).map((s) => {
              const el = s.node && (s.node.nodeType === Node.TEXT_NODE ? s.node.parentElement : (s.node as Element));
              return { what: `${name(s.node)}: ${r(s.previousRect)} -> ${r(s.currentRect)}`, readout: !!el?.closest?.('.block-readout') };
            }),
          });
        }
      }).observe({ type: 'layout-shift', buffered: true });
    } catch {
      // Layout Instability API not available.
    }
  });
  return {
    errors,
    external,
    /** Layout shifts since the page loaded (or since the last call). */
    async shifts(): Promise<Shift[]> {
      return page.evaluate(() => {
        const w = window as unknown as { __shifts: Shift[] };
        const s = w.__shifts ?? [];
        w.__shifts = [];
        return s;
      });
    },
    /** Layout shifts in which anything other than a readout's own text moved. */
    async layoutShifts(): Promise<Shift[]> {
      return (await this.shifts()).filter((sh) => sh.sources.length === 0 || sh.sources.some((src) => !src.readout));
    },
  };
}

/** The site root the tests run against, for telling the site's own requests from outside ones. */
export function siteBase(baseURL: string | undefined): string {
  const u = new URL(baseURL ?? 'http://localhost:5199/JGA_HCIS_stats_demo/');
  return u.origin + u.pathname;
}
