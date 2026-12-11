import { test, expect } from '@playwright/test';
import { mockApi } from './mock-api';

test.describe('Detail drawer', () => {
  test('opens from a bundle name and shows the tab set', async ({ page }) => {
    await mockApi(page);
    await page.goto('/');
    await page.getByText('ADSL Dataset').first().click();

    // The drawer header repeats the bundle's name, state and project.
    await expect(page.getByText('Alpha Study').first()).toBeVisible();
    // antd Tabs render with role="tab".
    await expect(page.getByRole('tab', { name: 'Evidence' })).toBeVisible();
    await expect(page.getByRole('tab', { name: 'Bundle Overview' })).toBeVisible();
    await expect(page.getByRole('tab', { name: /Approvals/ })).toBeVisible();
    await expect(page.getByRole('tab', { name: /Gates/ })).toBeVisible();
  });

  test('shows approvals from the enriched bundle', async ({ page }) => {
    await mockApi(page, {
      approvals: [{ id: 'ap1', name: 'Study Lead Approval', status: 'pending' }],
    });
    await page.goto('/');
    await page.waitForLoadState('networkidle');
    await page.getByText('ADSL Dataset').first().click();

    await page.getByRole('tab', { name: 'Approvals (1)' }).click();
    await expect(page.getByText('Study Lead Approval')).toBeVisible();
  });

  test('empty approvals show the empty state', async ({ page }) => {
    await mockApi(page, { approvals: [] });
    await page.goto('/');
    await page.waitForLoadState('networkidle');
    await page.getByText('ADSL Dataset').first().click();
    await page.getByRole('tab', { name: /^Approvals/ }).click();
    await expect(page.getByText('No approvals configured.')).toBeVisible();
  });
});
