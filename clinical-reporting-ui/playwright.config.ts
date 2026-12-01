import { defineConfig, devices } from '@playwright/test';

/**
 * Playwright E2E config for the Clinical Reporting Hub UI.
 *
 * Tests run against the Vite dev server nd mock every `/api/v1/*` call with `page.route`
 */
const PORT = 5173;

export default defineConfig({
  testDir: './e2e',
  fullyParallel: true,
  forbidOnly: !!process.env.CI,
  retries: process.env.CI ? 1 : 0,
  reporter: process.env.CI ? 'line' : [['list'], ['html', { open: 'never' }]],
  use: {
    baseURL: `http://localhost:${PORT}`,
    trace: 'on-first-retry',
  },
  projects: [
    {
      name: 'chromium',
      // Tall viewport so the filter bar + table (which sit below the charts and
      // stat cards) and their antd dropdowns render on-screen; otherwise options
      // open below the fold and can't be scrolled into view for clicking.
      use: { ...devices['Desktop Chrome'], viewport: { width: 1440, height: 1600 } },
    },
  ],
  webServer: {
    command: `npm run dev -- --port ${PORT} --strictPort`,
    url: `http://localhost:${PORT}`,
    reuseExistingServer: !process.env.CI,
    timeout: 120_000,
  },
});
