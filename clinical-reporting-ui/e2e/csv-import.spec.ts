import { test, expect } from '@playwright/test';
import { mockApi } from './mock-api';

test.describe('CSV import', () => {
  test('opens the import drawer', async ({ page }) => {
    await mockApi(page);
    await page.goto('/');
    await expect(page.getByText('ADSL Dataset').first()).toBeVisible();

    await page.getByRole('button', { name: 'Import CSV' }).click();

    await expect(page.getByText('Import Bundles from CSV')).toBeVisible();
    await expect(page.getByText('Upload', { exact: true }).first()).toBeVisible();
  });

  test('parses an uploaded CSV into the mapping step', async ({ page }) => {
    await mockApi(page);
    await page.goto('/');
    await page.getByRole('button', { name: 'Import CSV' }).click();
    await expect(page.getByText('Import Bundles from CSV')).toBeVisible();

    const csv = 'name,policyName,projectName\nADAE Dataset,SDTM Level 1,Alpha Study\n';
    await page.locator('input[type="file"]').setInputFiles({
      name: 'deliverables.csv',
      mimeType: 'text/csv',
      buffer: Buffer.from(csv),
    });

    // After parsing, the mapping step exposes its "Next: Preview" action.
    await expect(page.getByRole('button', { name: 'Next: Preview' })).toBeVisible();
  });
});
