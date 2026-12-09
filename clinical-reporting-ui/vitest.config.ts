import { defineConfig } from 'vitest/config';

/**
 * Vitest config for the Clinical Reporting Hub UI unit tests.
 *
 * Runs pure logic in `src/utils` and `src/store` under jsdom.
 */
export default defineConfig({
  test: {
    environment: 'jsdom',
    include: ['src/**/*.{test,spec}.{ts,tsx}'],
    clearMocks: true,
  },
});
