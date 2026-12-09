import { test, expect } from '@playwright/test';
import { mockApi } from './mock-api';

test.describe('Whitelabel terminology', () => {
  test('renders the server-provided Bundle term across the page', async ({ page }) => {
    await mockApi(page, { terminology: { bundle: 'Study', policy: 'Protocol' } });
    await page.goto('/');
    await page.waitForLoadState('networkidle');

    // The chart panel titles and the table header are built from terms.bundle.
    await expect(page.getByText('Study Status Distribution')).toBeVisible();
    await expect(page.getByText(/Showing \d+ Study/)).toBeVisible();
    await expect(page.getByPlaceholder('Search studys...')).toBeVisible();
  });
});

test.describe('Bulk selection', () => {
  test('selecting rows reveals the bulk action bar and clears it', async ({ page }) => {
    await mockApi(page);
    await page.goto('/');
    await page.waitForLoadState('networkidle');
    await expect(page.getByText('ADSL Dataset').first()).toBeVisible();

    // The bar is hidden until at least one row is selected.
    await expect(page.locator('.bulk-action-bar')).toHaveCount(0);

    // Select-all checkbox in the table header selects both mock bundles.
    await page.locator('.ant-table-thead input.ant-checkbox-input').first().check({ force: true });

    await expect(page.locator('.bulk-action-count')).toHaveText('2 bundles selected');

    await page.getByRole('button', { name: 'Clear' }).click();
    await expect(page.locator('.bulk-action-bar')).toHaveCount(0);
  });
});

test.describe('API error handling', () => {
  test('a 503 from the backend shows the not-connected state, not an empty table', async ({ page }) => {
    await mockApi(page, { bundlesStatus: 503 });
    await page.goto('/');

    // The query layer retries with backoff before surfacing the error; once it
    // settles, the app shows an explicit not-connected state with a Retry action
    // (no ErrorBoundary crash, and no silent empty table).
    await expect(page.getByText('Not connected to Domino')).toBeVisible({ timeout: 20000 });
    await expect(page.getByRole('button', { name: 'Retry' })).toBeVisible();
    await expect(page.getByText('ADSL Dataset')).toHaveCount(0);
  });

  test('a non-503 failure surfaces the error message with a retry', async ({ page }) => {
    await mockApi(page, { bundlesStatus: 500 });
    await page.goto('/');

    await expect(page.getByText("Couldn't load data")).toBeVisible({ timeout: 20000 });
    await expect(page.getByRole('button', { name: 'Retry' })).toBeVisible();
    await expect(page.getByText('ADSL Dataset')).toHaveCount(0);
  });
});
