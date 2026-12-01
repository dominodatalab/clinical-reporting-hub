import { test, expect } from '@playwright/test';
import { mockApi } from './mock-api';

test.describe('Scope filters & saved views', () => {
  test('filters by project', async ({ page }) => {
    await mockApi(page);
    await page.goto('/');
    await page.waitForLoadState('networkidle');
    await expect(page.getByText('ADSL Dataset').first()).toBeVisible();
    await expect(page.getByText('Demographics Table').first()).toBeVisible();

    await page.locator('.ant-select:has-text("Filter by project") .ant-select-selector').click();
    await page.keyboard.type('Alpha');
    await page.keyboard.press('Enter');
    await page.keyboard.press('Escape');

    await expect(page.getByText('ADSL Dataset').first()).toBeVisible();
    await expect(page.getByText('Demographics Table')).toHaveCount(0);
  });

  test('filters by state', async ({ page }) => {
    await mockApi(page);
    await page.goto('/');
    await page.waitForLoadState('networkidle');
    await expect(page.getByText('Demographics Table').first()).toBeVisible();

    await page.locator('.ant-select:has-text("Filter by state") .ant-select-selector').click();
    await page.keyboard.type('Active');
    await page.keyboard.press('Enter');
    await page.keyboard.press('Escape');

    // ADSL is Active; Demographics is Complete and should drop out.
    await expect(page.getByText('ADSL Dataset').first()).toBeVisible();
    await expect(page.getByText('Demographics Table')).toHaveCount(0);
  });

  test('applies a saved view (preset) from localStorage', async ({ page }) => {
    // Seed a persisted preset before the store initializes.
    await page.addInitScript(() => {
      localStorage.setItem(
        'sce_scope_presets',
        JSON.stringify([{ name: 'Active Only', projects: [], tags: [], states: ['Active'] }]),
      );
    });
    await mockApi(page);
    await page.goto('/');
    await page.waitForLoadState('networkidle');
    await expect(page.getByText('Demographics Table').first()).toBeVisible();

    await page.locator('.ant-select:has-text("Select a view...") .ant-select-selector').click();
    // Single select without search: highlight the first option and select via keyboard.
    await page.keyboard.press('ArrowDown');
    await page.keyboard.press('Enter');

    await expect(page.getByText('ADSL Dataset').first()).toBeVisible();
    await expect(page.getByText('Demographics Table')).toHaveCount(0);
  });
});
