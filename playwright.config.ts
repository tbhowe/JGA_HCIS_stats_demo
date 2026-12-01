import { defineConfig } from '@playwright/test';

/**
 * By default the tests run against a local dev server in Playwright's own Chromium.
 *   SITE_URL=https://tbhowe.github.io/JGA_HCIS_stats_demo/  runs them against the live site.
 *   BROWSER=chrome or BROWSER=msedge                         uses the installed Chrome or Edge.
 */
const site = process.env.SITE_URL;
const channel = process.env.BROWSER;
const local = 'http://localhost:5199/JGA_HCIS_stats_demo/';

export default defineConfig({
  testDir: 'tests/e2e',
  timeout: 120_000,
  fullyParallel: false,
  workers: 1,
  reporter: 'list',
  use: {
    baseURL: site ?? local,
    deviceScaleFactor: 1,
    ...(channel ? { channel } : {}),
  },
  webServer: site
    ? undefined
    : {
        command: 'npx vite --port 5199 --strictPort',
        url: local,
        reuseExistingServer: true,
        timeout: 60_000,
      },
});
