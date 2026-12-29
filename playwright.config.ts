import { defineConfig } from '@playwright/test';

const phone = {
  viewport: { width: 390, height: 844 },
  hasTouch: true,
  isMobile: true,
  baseURL: 'http://localhost:4173',
};

export default defineConfig({
  testDir: 'tests/e2e',
  outputDir: 'test-results',
  fullyParallel: true,
  forbidOnly: Boolean(process.env.CI),
  retries: 0,
  timeout: 90_000,
  reporter: [['list']],
  // Only the test of the offline game keeps files, the others would download everything again.
  use: { ...phone, trace: 'retain-on-failure', serviceWorkers: 'block' },
  projects: [
    { name: 'chromium', use: { browserName: 'chromium' } },
    // iOS runs JavaScriptCore, so CI repeats the determinism check in WebKit.
    ...(process.env.PW_WEBKIT
      ? [
          {
            name: 'webkit',
            use: { browserName: 'webkit' as const },
            testMatch: 'determinism.spec.ts',
          },
        ]
      : []),
  ],
  webServer: {
    command:
      'npx vite build --mode lab --outDir artifacts/e2e-site && npx vite preview --outDir artifacts/e2e-site',
    url: 'http://localhost:4173',
    reuseExistingServer: false,
  },
});
