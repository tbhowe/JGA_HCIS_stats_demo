import { defineConfig } from '@playwright/test';

export default defineConfig({
  testDir: 'tests/e2e',
  timeout: 120_000,
  fullyParallel: false,
  workers: 1,
  reporter: 'list',
  use: {
    baseURL: 'http://localhost:5199/JGA_HCIS_stats_demo/',
    deviceScaleFactor: 1,
  },
  webServer: {
    command: 'npx vite --port 5199 --strictPort',
    url: 'http://localhost:5199/JGA_HCIS_stats_demo/',
    reuseExistingServer: true,
    timeout: 60_000,
  },
});
