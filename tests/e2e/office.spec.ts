import { test, expect } from '@playwright/test';

/**
 * The old Suliko Office landing addresses and the demo-request endpoint.
 *
 * /office (and /tms before it) no longer has a page: it leads to the one landing page.
 *
 * Never submits a valid demo request: that would email the sales inbox.
 */

/**
 * Suliko is one product with one landing page. The old product pages
 * (/office, /translate and /tms before them) lead to it, temporarily.
 */
test.describe('The old Suliko Office address', () => {
  for (const old of ['office', 'translate', 'tms']) {
    for (const locale of ['en', 'ka']) {
      test(`/${locale}/${old} redirects to the landing page`, async ({ page }) => {
        const response = await page.goto(`/${locale}/${old}`, { waitUntil: 'domcontentloaded' });
        expect(response?.request().redirectedFrom()?.url()).toMatch(new RegExp(`/${locale}/${old}$`));
        await expect(page).toHaveURL(new RegExp(`/${locale}$`));
        await expect(page.locator('h1').first()).toBeVisible();
        await expect(page.locator('body')).not.toContainText('Application error');
      });
    }
  }

  test('the redirect is temporary', async ({ request }) => {
    const res = await request.get('/en/office', { maxRedirects: 0 });
    expect(res.status()).toBe(307);
    expect(new URL(res.headers()['location'], 'http://x').pathname).toBe('/en');
  });

  test('the landing page no longer names Suliko Office', async ({ page }) => {
    await page.goto('/en', { waitUntil: 'domcontentloaded' });
    await expect(page.locator('body')).not.toContainText('Suliko Office');
  });
});

/**
 * The endpoint throttles to 5 requests per IP per 10 minutes. These tests send
 * three, but a retry or a second CI job from the same runner can tip it over, and
 * a throttled answer says nothing about the validation under test: skip, not fail.
 */
test.describe('/api/demo-request', () => {
  test('rejects an invalid email with 400', async ({ request }) => {
    const res = await request.post('/api/demo-request', {
      data: { name: 'Test', company: 'Test bureau', email: 'not-an-email' },
    });
    test.skip(res.status() === 429, 'throttled');
    expect(res.status()).toBe(400);
    expect(await res.json()).toEqual({ error: 'invalid_email' });
  });

  test('rejects missing required fields with 400', async ({ request }) => {
    const res = await request.post('/api/demo-request', { data: { email: 'a@b.co' } });
    test.skip(res.status() === 429, 'throttled');
    expect(res.status()).toBe(400);
  });

  test('answers a honeypot submission with a silent 200', async ({ request }) => {
    const res = await request.post('/api/demo-request', {
      data: { name: 'Bot', company: 'Bot', email: 'bot@example.com', website: 'http://spam.example' },
    });
    test.skip(res.status() === 429, 'throttled');
    expect(res.status()).toBe(200);
  });
});
