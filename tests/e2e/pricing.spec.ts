import { test, expect } from '@playwright/test';

test.describe('Pricing page', () => {

  test.beforeEach(async ({ page }) => {
    await page.goto('/en/price');
    await page.locator('h1').first().waitFor({ state: 'visible', timeout: 30_000 });
  });

  test('page heading renders', async ({ page }) => {
    await expect(page.locator('h1').first()).toHaveText('Pricing Packages');
  });

  test('the plans are listed', async ({ page }) => {
    for (const plan of ['Starter', 'Professional', 'Freelancer', 'Pay by the page']) {
      await expect(page.getByRole('heading', { name: plan }), plan).toBeVisible({ timeout: 8_000 });
    }
  });

  // A wide screen has a button on each card; a phone has one, for the picked plan.
  test('the plan the page recommends can be bought', async ({ page }) => {
    await expect(page.getByRole('button', { name: 'Buy 500 pages' })).toBeEnabled();
  });

  test('the page fits the screen without scrolling', async ({ page, isMobile }) => {
    test.skip(isMobile, 'phones differ in height; the layout is checked by hand there');
    await page.setViewportSize({ width: 1366, height: 650 });
    await expect
      .poll(() => page.evaluate(() => document.documentElement.scrollHeight - window.innerHeight))
      .toBeLessThanOrEqual(0);
  });

});
