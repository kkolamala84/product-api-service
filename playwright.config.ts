import { defineConfig } from '@playwright/test';

/**
 * API-only Playwright project: no browsers to download, tests use
 * APIRequestContext. BASE_URL points at the ephemeral PR service, a local
 * service, or a deployed environment (adhoc workflow).
 */
export default defineConfig({
  testDir: './tests',
  timeout: 30_000,
  expect: { timeout: 5_000 },
  fullyParallel: true,
  workers: process.env.CI ? 2 : undefined,
  retries: process.env.CI ? 1 : 0,
  reporter: [
    ['list'],
    ['html', { outputFolder: 'playwright-report', open: 'never' }],
    ['json', { outputFile: 'test-results/results.json' }],
    ['junit', { outputFile: 'test-results/junit.xml' }],
  ],
  use: {
    baseURL: process.env.BASE_URL || 'http://127.0.0.1:3000',
    extraHTTPHeaders: { Accept: 'application/json' },
  },
});
