import { defineConfig } from '@playwright/test';

process.env.GALLERY_SECURITY_E2E = '1';

const frontendUrl =
  process.env.PLAYWRIGHT_FRONTEND_URL ?? 'http://localhost:4200';
const useLocalServer = !process.env.PLAYWRIGHT_FRONTEND_URL;

export default defineConfig({
  testDir: './tests/playwright',
  testMatch: '**/*.spec.ts',
  grep: /Test ervaring/,
  fullyParallel: false,
  workers: 1,
  retries: 0,
  timeout: 300_000,
  expect: {
    timeout: 10_000,
  },
  reporter: 'list',
  use: {
    baseURL: frontendUrl,
    browserName: 'chromium',
    trace: 'retain-on-failure',
    screenshot: 'only-on-failure',
    video: 'off',
  },
  webServer: useLocalServer
    ? {
        command: 'npm start',
        url: frontendUrl,
        reuseExistingServer: true,
        timeout: 180_000,
      }
    : undefined,
});
