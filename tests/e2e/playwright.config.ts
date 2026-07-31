import { defineConfig, devices } from '@playwright/test';

const runE2e = process.env.RUN_E2E === '1';

export default defineConfig({
  testDir: './tests',
  reporter: 'list',
  timeout: 30_000,
  use: {
    baseURL: process.env.PLAYWRIGHT_BASE_URL ?? 'http://127.0.0.1:3000',
    trace: 'on-first-retry',
  },
  webServer: runE2e
    ? {
        command: 'pnpm --filter @hui-xu/web dev --hostname 127.0.0.1',
        url: 'http://127.0.0.1:3000/health',
        reuseExistingServer: !process.env.CI,
        timeout: 120_000,
      }
    : undefined,
  projects: [
    {
      name: 'chromium',
      use: { ...devices['Desktop Chrome'] },
    },
  ],
});
