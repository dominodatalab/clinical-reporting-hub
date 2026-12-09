import { test, expect } from '@playwright/test';
import { mockApi } from './mock-api';

test.describe('Status report', () => {
  test('requests and downloads a PDF', async ({ page }) => {
    const reportPosts: string[] = [];
    await mockApi(page);
    page.on('request', (req) => {
      if (req.method() === 'POST' && req.url().includes('/bundles/report')) reportPosts.push(req.url());
    });

    await page.goto('/');
    await expect(page.getByText('ADSL Dataset').first()).toBeVisible();

    const [download] = await Promise.all([
      page.waitForEvent('download'),
      page.getByRole('button', { name: 'Status Report' }).first().click(),
    ]);

    expect(reportPosts.length).toBeGreaterThan(0);
    expect(download.suggestedFilename()).toContain('QC_Status_Report');
    expect(download.suggestedFilename()).toMatch(/\.pdf$/);
  });
});
