import { test, expect } from '@playwright/test';

/**
 * Suliko is one product with one landing page: suliko.ge in Georgian, suliko.ai
 * in English. The old Office and Translate addresses lead to it; Polish is
 * retired and goes to English, keeping the query string so campaign tags survive.
 */

test.describe('One Suliko landing', () => {
  test('the bare address goes to the landing page of the default language', async ({ request }) => {
    const res = await request.get('/', { maxRedirects: 0 });
    expect([302, 307]).toContain(res.status());
    expect(new URL(res.headers()['location'], 'http://x').pathname).toMatch(/^\/(ka|en)$/);
  });

  test('the Georgian and English roots are the landing page', async ({ page }) => {
    for (const locale of ['ka', 'en']) {
      const response = await page.goto(`/${locale}`, { waitUntil: 'domcontentloaded' });
      expect(response?.status(), locale).toBe(200);
      await expect(page, locale).toHaveURL(new RegExp(`/${locale}$`));
      await expect(page.locator('h1').first(), locale).toBeVisible();
      await expect(page.locator('#pricing'), locale).toBeAttached();
    }
    await page.goto('/ka', { waitUntil: 'domcontentloaded' });
    await expect(page.locator('h1').first()).toHaveText('აქ მთარგმნელები საქმეს აკეთებენ.');
  });

  test('the retired Polish root redirects to English, temporarily', async ({ request }) => {
    const res = await request.get('/pl', { maxRedirects: 0 });
    expect(res.status()).toBe(307);
    expect(new URL(res.headers()['location'], 'http://x').pathname).toBe('/en');
  });

  test('the redirect keeps UTM tags and ad click ids', async ({ request }) => {
    const res = await request.get('/pl?utm_source=meta&utm_campaign=spring&fbclid=abc123', { maxRedirects: 0 });
    const location = new URL(res.headers()['location'], 'http://x');
    expect(location.pathname).toBe('/en');
    expect(location.searchParams.get('utm_source')).toBe('meta');
    expect(location.searchParams.get('utm_campaign')).toBe('spring');
    expect(location.searchParams.get('fbclid')).toBe('abc123');
  });

  test('the old product addresses lead to the one landing page, temporarily', async ({ request }) => {
    for (const path of ['/en/office', '/en/translate', '/en/tms', '/ka/office']) {
      const res = await request.get(path, { maxRedirects: 0 });
      expect(res.status(), path).toBe(307);
      expect(new URL(res.headers()['location'], 'http://x').pathname, path).toMatch(/^\/(en|ka)$/);
    }
  });

  test('the landing page has one tier table: the gift pages and four plans', async ({ page }) => {
    await page.goto('/en', { waitUntil: 'domcontentloaded' });
    const pricing = page.locator('#pricing');
    await expect(pricing).toBeAttached();
    for (const plan of [/pages are our gift/, /Starter/, /Professional/, /Freelancer/, /Bureau/]) {
      await expect(pricing, String(plan)).toContainText(plan);
    }
  });

  test('the landing page is the only one in the sitemap', async ({ request }) => {
    const res = await request.get('/sitemap.xml');
    const xml = await res.text();
    expect(xml).toContain('<loc>https://suliko.ge</loc>');
    expect(xml).not.toMatch(/<loc>[^<]*\/(office|translate|tms)<\/loc>/);
  });
});
