import { test, expect } from '@playwright/test';

/**
 * Suliko is two products under one domain: Suliko Office (/office) and Suliko
 * Translate (/translate). The bare address belongs to neither: in Georgian,
 * English and Armenian it is the landing page in front of both, in Polish it
 * sends visitors to Office, keeping the query string so campaign tags survive.
 */

test.describe('Suliko Office / Suliko Translate split', () => {
  test('the bare address goes to the landing page of the default language', async ({ request }) => {
    const res = await request.get('/', { maxRedirects: 0 });
    expect([302, 307]).toContain(res.status());
    expect(new URL(res.headers()['location'], 'http://x').pathname).toMatch(/^\/(ka|en)$/);
  });

  test('the Georgian, English and Armenian roots are the landing page', async ({ page }) => {
    for (const locale of ['ka', 'en', 'hy']) {
      const response = await page.goto(`/${locale}`, { waitUntil: 'domcontentloaded' });
      expect(response?.status(), locale).toBe(200);
      await expect(page, locale).toHaveURL(new RegExp(`/${locale}$`));
      await expect(page.locator('h1').first(), locale).toBeVisible();
      await expect(page.locator('#pricing'), locale).toBeAttached();
    }
    await page.goto('/ka', { waitUntil: 'domcontentloaded' });
    await expect(page.locator('h1').first()).toHaveText('თარგმანი ლოდინის გარეშე.');
  });

  test('the Polish root redirects to the Office page, temporarily', async ({ request }) => {
    const res = await request.get('/pl', { maxRedirects: 0 });
    expect(res.status()).toBe(307);
    expect(new URL(res.headers()['location'], 'http://x').pathname).toBe('/pl/office');
  });

  test('the redirect keeps UTM tags and ad click ids', async ({ request }) => {
    const res = await request.get('/pl?utm_source=meta&utm_campaign=spring&fbclid=abc123', { maxRedirects: 0 });
    const location = new URL(res.headers()['location'], 'http://x');
    expect(location.pathname).toBe('/pl/office');
    expect(location.searchParams.get('utm_source')).toBe('meta');
    expect(location.searchParams.get('utm_campaign')).toBe('spring');
    expect(location.searchParams.get('fbclid')).toBe('abc123');
  });

  test('a hand-typed /Translate is sent to the lower-case address', async ({ request }) => {
    const res = await request.get('/en/Translate', { maxRedirects: 0 });
    expect([307, 308]).toContain(res.status());
    expect(new URL(res.headers()['location'], 'http://x').pathname).toBe('/en/translate');
  });

  test('/en/translate is the Translate landing page, not a redirect', async ({ page }) => {
    const response = await page.goto('/en/translate', { waitUntil: 'domcontentloaded' });
    expect(response?.status()).toBe(200);
    await expect(page).toHaveURL(/\/en\/translate$/);
    await expect(page.locator('h1').first()).toHaveText('Translate documents in minutes, not hours.');
    await expect(page.locator('#pricing')).toBeAttached();
  });

  test('Translate has its own title and canonical', async ({ page }) => {
    await page.goto('/en/translate', { waitUntil: 'domcontentloaded' });
    await expect(page).toHaveTitle(/^Suliko Translate:/);
    const canonical = await page.locator('link[rel="canonical"]').getAttribute('href');
    expect(canonical).toBe('https://www.suliko.ai/en/translate');
  });

  test('Office links across to Translate in the header and near the end of the page', async ({ page }) => {
    await page.goto('/en/office', { waitUntil: 'domcontentloaded' });
    await expect(page.locator('header a[href="/en/translate"]').first()).toBeAttached();
    await expect(page.locator('main a[href="/en/translate"]')).toBeAttached();
  });

  test('Translate links across to Office, and its logo stays on Translate', async ({ page }) => {
    await page.goto('/en/translate', { waitUntil: 'domcontentloaded' });
    await expect(page.locator('header a[href="/en/office"]').first()).toBeAttached();
    await expect(page.locator('header a[href="/en/translate"]').first()).toBeAttached();
  });

  test('the landing pages are all in the sitemap', async ({ request }) => {
    const res = await request.get('/sitemap.xml');
    const xml = await res.text();
    expect(xml).toContain('<loc>https://www.suliko.ge/ka/office</loc>');
    expect(xml).toContain('<loc>https://www.suliko.ge/ka/translate</loc>');
    expect(xml).toContain('<loc>https://www.suliko.ge/ka</loc>');
  });
});
