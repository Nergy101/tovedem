import { defineConfig } from '@playwright/test';

export default defineConfig({
  testDir: './tests/playwright',
  testMatch: '**/*.spec.ts',
  grepInvert: /Test ervaring/,
  fullyParallel: false,
  workers: 1,
  retries: 0,
  timeout: 300_000,
  expect: {
    timeout: 10_000,
  },
  reporter: 'list',
  use: {
    baseURL:
      process.env.PLAYWRIGHT_FRONTEND_URL ?? 'https://tovedem.nergy.space',
    trace: 'off',
    screenshot: 'off',
    video: 'off',
  },
});
