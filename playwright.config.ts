import { defineConfig } from '@playwright/test';

/**
 * End-to-end tests load the *built* extension (`dist/`) into a real Chromium
 * profile. Run with `npm run test:e2e` (which builds first).
 *
 * A persistent context with a loaded extension can't be shared safely across
 * parallel workers, so e2e runs single-worker.
 */
export default defineConfig({
  testDir: './e2e',
  fullyParallel: false,
  workers: 1,
  forbidOnly: !!process.env.CI,
  retries: process.env.CI ? 1 : 0,
  reporter: process.env.CI ? [['list'], ['html', { open: 'never' }]] : [['list']],
  timeout: 30_000,
  expect: { timeout: 7_000 },
});
