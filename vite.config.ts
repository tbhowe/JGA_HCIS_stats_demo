/// <reference types="vitest/config" />
import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

export default defineConfig({
  base: '/JGA_HCIS_stats_demo/',
  plugins: [react()],
  test: {
    include: ['src/**/*.test.ts'],
    testTimeout: 60_000,
  },
});
