import { test, expect } from '@playwright/test';
import { mockApi } from './mock-api';

test.describe('Stage reassignment', () => {
  test('assigns a stage owner and confirms verification', async ({ page }) => {
    const patches: string[] = [];
    await mockApi(page);
    // Record the PATCH so we can assert the reassignment call fired.
    page.on('request', (req) => {
      if (req.method() === 'PATCH' && req.url().includes('/stages/')) patches.push(req.url());
    });

    await page.goto('/');
    await page.waitForLoadState('networkidle');
    await expect(page.getByText('ADSL Dataset').first()).toBeVisible();

    // The Assignee column renders an antd Select (placeholder "Assign...") once
    // collaborators are loaded. Open the first row's select and pick the member.
    await page.locator('.ant-select:has-text("Assign...") .ant-select-selector').first().click();
    // Select via keyboard: clicking the portal option forces a scroll, which antd
    // treats as a blur and closes the dropdown. Typing filters, Enter selects.
    await page.keyboard.type('reviewer');
    await page.keyboard.press('Enter');

    // Success toast (read-back verified) + the PATCH was issued.
    await expect(page.getByText(/Assignee updated/)).toBeVisible();
    expect(patches.length).toBeGreaterThan(0);
    expect(patches[0]).toContain('/bundles/b1/stages/s1');
  });

  test('surfaces a warning when Domino does not persist the change', async ({ page }) => {
    await mockApi(page, {
      reassignResponse: { verified: false, actualAssignee: { id: 'someone', name: 'Someone Else' } },
    });
    await page.goto('/');
    await page.waitForLoadState('networkidle');
    await expect(page.getByText('ADSL Dataset').first()).toBeVisible();

    await page.locator('.ant-select:has-text("Assign...") .ant-select-selector').first().click();
    // Select via keyboard: clicking the portal option forces a scroll, which antd
    // treats as a blur and closes the dropdown. Typing filters, Enter selects.
    await page.keyboard.type('reviewer');
    await page.keyboard.press('Enter');

    await expect(page.getByText('Assignment did not save in Domino')).toBeVisible();
  });
});
