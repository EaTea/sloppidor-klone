import { defineConfig, devices } from '@playwright/test';

/** Port the built site is served on while the end-to-end tests run. */
const PREVIEW_PORT = 4173;
const PREVIEW_URL = `http://localhost:${PREVIEW_PORT}/`;

export default defineConfig({
  testDir: 'tests/e2e',
  // Every test has its own page, so they can all run side by side.
  fullyParallel: true,

  use: {
    baseURL: PREVIEW_URL,
  },

  // Serves whatever is in dist/ (the `test:e2e` script builds it first), so the
  // tests exercise the same files that get published.
  webServer: {
    command: `npx vite preview --port ${PREVIEW_PORT} --strictPort`,
    url: PREVIEW_URL,
    // Never test against a server that was already running: it could be
    // serving an older build.
    reuseExistingServer: false,
  },

  projects: [
    {
      name: 'desktop',
      use: { ...devices['Desktop Chrome'] },
    },
    {
      name: 'phone',
      use: {
        browserName: 'chromium',
        viewport: { width: 390, height: 780 },
        // Above the cap of 2 that the canvas applies, like many real phones.
        deviceScaleFactor: 3,
        hasTouch: true,
        isMobile: true,
      },
    },
  ],
});
