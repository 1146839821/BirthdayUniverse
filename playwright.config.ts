import { defineConfig } from '@playwright/test';

const chromium = { channel: process.env.PW_CHANNEL, launchOptions: { args: ['--enable-unsafe-swiftshader'] } };

export default defineConfig({
  testDir: 'tests/e2e',
  testIgnore: process.env.PW_PERF === '1' ? [] : /performance\.spec\.ts/,
  outputDir: process.env.PW_PERF === '1' ? 'artifacts/performance/playwright' : 'test-results',
  fullyParallel: true,
  workers: 1,
  timeout: 60_000,
  use: {
    baseURL: 'http://127.0.0.1:4173',
    trace: process.env.PW_TRACE === '1' ? 'retain-on-failure' : 'off',
    video: process.env.PW_RECORD === '1' ? 'on' : 'off',
  },
  projects: [
    { name: 'desktop', use: { ...chromium, viewport: { width: 1440, height: 900 } } },
    { name: 'mobile', use: { ...chromium, viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true, deviceScaleFactor: 2 } },
    ...(process.env.PW_WEBKIT === '1' ? [{
      name: 'webkit', testMatch: /resilience\.spec\.ts/,
      use: { browserName: 'webkit' as const, viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true },
    }] : []),
  ],
  webServer: {
    command: 'VITE_E2E=1 npm run build && npm run preview -- --host 127.0.0.1 --port 4173 --strictPort',
    url: 'http://127.0.0.1:4173',
    timeout: 60_000,
  },
});
