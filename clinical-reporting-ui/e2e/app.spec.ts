import { test, expect } from '@playwright/test';
import { mockApi } from './mock-api';

test.describe('Clinical Reporting Hub', () => {
  test('loads the app shell', async ({ page }) => {
    await mockApi(page);
    await page.goto('/');
    await expect(page).toHaveTitle(/Clinical Reporting Hub/);
    // Core table columns render once the (mocked) data loads.
    await expect(page.getByRole('columnheader', { name: 'Project' })).toBeVisible();
    await expect(page.getByRole('columnheader', { name: 'Current Stage' })).toBeVisible();
  });

  test('renders bundle rows from the API', async ({ page }) => {
    await mockApi(page);
    await page.goto('/');
    // `.first()` guards against antd fixed-column DOM duplicating the cell text.
    await expect(page.getByText('ADSL Dataset').first()).toBeVisible();
    await expect(page.getByText('Demographics Table').first()).toBeVisible();
    await expect(page.getByText('Alpha Study').first()).toBeVisible();
    // Policy column is hidden by default; assert the Current Stage cell instead.
    await expect(page.getByText('Self QC').first()).toBeVisible();
  });

  test('search filters the table', async ({ page }) => {
    await mockApi(page);
    await page.goto('/');
    await expect(page.getByText('ADSL Dataset').first()).toBeVisible();

    await page.getByPlaceholder('Search bundles...').fill('ADSL');

    await expect(page.getByText('ADSL Dataset').first()).toBeVisible();
    await expect(page.getByText('Demographics Table')).toHaveCount(0);
  });

  test('shows an empty state when there are no bundles', async ({ page }) => {
    await mockApi(page, { bundles: [] });
    await page.goto('/');
    await expect(page.getByText('ADSL Dataset')).toHaveCount(0);
    await expect(page.getByText('No data').first()).toBeVisible();
  });
});
