import { defineConfig } from 'vitest/config';

export default defineConfig({
  // Relative asset paths, so the built site also works when served from a
  // sub-path such as a GitHub Pages project site.
  base: './',

  test: {
    // Vitest runs the unit tests only; tests/e2e belongs to Playwright.
    include: ['tests/unit/**/*.test.ts'],
  },
});
