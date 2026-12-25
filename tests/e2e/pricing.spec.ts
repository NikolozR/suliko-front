import { test, expect } from '@playwright/test';

test.describe('Pricing page', () => {

  test.beforeEach(async ({ page }) => {
    await page.goto('/en/price');
    await page.locator('h1').first().waitFor({ state: 'visible', timeout: 30_000 });
  });

  test('heading, plans and the recommended plan can be bought', async ({ page }) => {
    await expect(page.locator('h1').first()).toHaveText('Pricing Packages');
    for (const plan of ['Starter', 'Professional', 'Freelancer', 'Pay by the page']) {
      await expect(page.getByRole('heading', { name: plan }), plan).toBeVisible({ timeout: 8_000 });
    }
    await expect(page.getByRole('button', { name: 'Buy 300 pages' })).toBeEnabled();
  });

  test('the page fits the screen without scrolling', async ({ page, isMobile }) => {
    test.skip(isMobile, 'phones differ in height; the layout is checked by hand there');
    await page.setViewportSize({ width: 1366, height: 650 });
    await expect
      .poll(() => page.evaluate(() => document.documentElement.scrollHeight - window.innerHeight))
      .toBeLessThanOrEqual(0);
  });

});
