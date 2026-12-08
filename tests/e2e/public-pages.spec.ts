import { test, expect } from '@playwright/test';

// Every public content page, in every locale: it must answer 200 and render its
// own <h1>. (The error boundary renders no <h1>, so this also catches a page that
// crashed on the client.)
const PAGES = ['', '/price', '/about', '/privacy', '/refund-policy', '/terms', '/developers', '/notary', '/office', '/blog', '/help'];
// pl switched off.
const LOCALES = ['en', 'ka'];

test.describe('Public pages render in every locale', () => {
  for (const locale of LOCALES) {
    for (const path of PAGES) {
      test(`/${locale}${path}`, async ({ page }) => {
        const response = await page.goto(`/${locale}${path}`, { waitUntil: 'domcontentloaded' });
        expect(response?.status()).toBe(200);
        await expect(page.locator('h1').first()).toBeVisible({ timeout: 20_000 });
        await expect(page.locator('html')).toHaveAttribute('lang', locale);
        await expect(page.locator('body')).not.toContainText('Application error');
      });
    }
  }
});

test.describe('Public pages', () => {

  test('/en/payment/success shows success heading and action buttons', async ({ page }) => {
    await page.goto('/en/payment/success', { waitUntil: 'domcontentloaded' });
    await expect(page.getByText('Payment Successful!')).toBeVisible({ timeout: 10_000 });
    await expect(page.getByRole('button', { name: 'Start Translating' })).toBeVisible();
    await expect(page.getByRole('button', { name: 'View Profile' })).toBeVisible();
  });

  test('/en/payment/cancel shows cancel heading and action buttons', async ({ page }) => {
    await page.goto('/en/payment/cancel', { waitUntil: 'domcontentloaded' });
    await expect(page.getByText('Payment Cancelled')).toBeVisible({ timeout: 10_000 });
    await expect(page.getByRole('button', { name: 'Try Again' })).toBeVisible();
    await expect(page.getByRole('button', { name: 'Go Home' })).toBeVisible();
  });

  test('/en/thank-you renders its content', async ({ page }) => {
    const response = await page.goto('/en/thank-you', { waitUntil: 'domcontentloaded' });
    expect(response?.status()).toBe(200);
    await expect(page.getByRole('main')).toBeVisible({ timeout: 10_000 });
    await expect(page.locator('body')).not.toContainText('Application error');
  });

  test('landing page footer carries the company, its ID, address and contacts', async ({ page }) => {
    await page.goto('/en', { waitUntil: 'domcontentloaded' });
    const footer = page.locator('footer');
    await expect(footer).toContainText('445786490');
    await expect(footer).toContainText(/Suliko Solutions/);
    await expect(footer).toContainText(/Tbilisi/);
    await expect(footer).toContainText(/\+995/);
    await expect(footer).toContainText(/info@suliko\.ge/i);
    for (const path of ['/en/about', '/en/terms', '/en/privacy', '/en/refund-policy']) {
      await expect(footer.locator(`a[href="${path}"]`), path).toBeAttached();
    }
  });

});
