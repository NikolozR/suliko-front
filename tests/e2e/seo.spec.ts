import { test, expect } from '@playwright/test';

test.describe('robots.txt and sitemap', () => {
  test('robots.txt keeps crawlers out of the API and the admin panel', async ({ request }) => {
    const res = await request.get('/robots.txt');
    expect(res.status()).toBe(200);
    const body = await res.text();
    expect(body).toMatch(/^User-Agent: \*/im);
    expect(body).toMatch(/^Disallow: \/api\//im);
    expect(body).toMatch(/^Disallow: \/admin\//im);
    expect(body).toMatch(/^Sitemap: https?:\/\/\S+\/sitemap\.xml/im);
  });

  test('sitemap.xml lists the public pages and none of the private ones', async ({ request }) => {
    const res = await request.get('/sitemap.xml');
    expect(res.status()).toBe(200);
    expect(res.headers()['content-type']).toMatch(/xml/);
    const body = await res.text();
    expect(body).toContain('<urlset');
    const locs = [...body.matchAll(/<loc>([^<]+)<\/loc>/g)].map((m) => m[1]);
    expect(locs.length).toBeGreaterThan(10);
    for (const needle of ['/about', '/privacy', '/refund-policy', '/terms', '/office', '/blog']) {
      expect(locs.some((l) => l.includes(needle)), needle).toBe(true);
    }
    for (const loc of locs) {
      expect(loc, 'must be absolute').toMatch(/^https:\/\//);
      expect(loc, 'private page in sitemap').not.toMatch(/\/(admin|api|sign-in|profile|payment)(\/|$)/);
    }
  });
});

test('sitemap lists the price page in every language', async ({ request }) => {
  const body = await (await request.get('/sitemap.xml')).text();
  for (const loc of ['https://www.suliko.ge/ka/price', 'https://www.suliko.ai/en/price', 'https://www.suliko.ge/pl/price', 'https://www.suliko.ge/hy/price']) {
    expect(body).toContain(`<loc>${loc}</loc>`);
  }
});

test('sitemap addresses answer by themselves: www host and a locale prefix, never a redirect', async ({ request }) => {
  const body = await (await request.get('/sitemap.xml')).text();
  const urls = [...body.matchAll(/(?:<loc>|href=")(https:[^<"]+)/g)].map((m) => m[1]);
  for (const url of urls) {
    expect(url).toMatch(/^https:\/\/www\.suliko\.(ge|ai)\/(ka|en|pl|hy)(\/|$)/);
  }
});

// Found by this audit: the sitemap leaves out /notary and /developers, which are
// public pages a visitor can reach from the footer. `fixme` keeps them in the report.
test.describe('Sitemap gaps', () => {
  for (const path of ['/notary', '/developers']) {
    test.fixme(`sitemap lists ${path}`, async ({ request }) => {
      const body = await (await request.get('/sitemap.xml')).text();
      expect(body).toMatch(new RegExp(`<loc>[^<]*${path}</loc>`));
    });
  }
});

// Pages that write their own metadata. Each needs a title naming the page and a
// canonical address that points at the page itself.
const WITH_OWN_METADATA: { path: string; title: RegExp }[] = [
  { path: '/en/about', title: /About Suliko/ },
  { path: '/en/privacy', title: /Privacy Policy/ },
  { path: '/en/refund-policy', title: /Refund Policy/ },
  { path: '/en/terms', title: /Terms/ },
  { path: '/en/blog', title: /Blog/ },
  { path: '/en/office', title: /Suliko Office/ },
  { path: '/en/price', title: /Pricing/ },
];

test.describe('Page metadata', () => {
  for (const { path, title } of WITH_OWN_METADATA) {
    test(`${path} has its own title, description and canonical`, async ({ page }) => {
      await page.goto(path, { waitUntil: 'domcontentloaded' });
      await expect(page).toHaveTitle(title);
      expect(await page.locator('meta[name="description"]').getAttribute('content')).toMatch(/.{30,}/);
      const canonical = await page.locator('link[rel="canonical"]').getAttribute('href');
      expect(canonical, 'canonical').toMatch(/^https:\/\//);
      expect(canonical, 'canonical points at the page itself').toBe(`https://www.suliko.ai${path}`);
    });
  }

  // These pages used to inherit the layout's canonical (the home page), which told
  // search engines they were copies of it. Now they set none (each is its own
  // canonical) or one that points at the page itself.
  for (const path of ['/en/developers', '/en/notary', '/en/help', '/ka/price']) {
    test(`${path} does not claim to be a copy of the home page`, async ({ page }) => {
      await page.goto(path, { waitUntil: 'domcontentloaded' });
      // getAttribute would wait for a tag that may rightly be absent: read them all at once.
      const canonicals = await page.locator('link[rel="canonical"]').evaluateAll((els) =>
        els.map((e) => e.getAttribute('href') ?? ''),
      );
      for (const href of canonicals) expect(new URL(href).pathname).toBe(path);
    });
  }

  test('the Armenian Office page is its own canonical, not the English one', async ({ page }) => {
    await page.goto('/hy/office', { waitUntil: 'domcontentloaded' });
    expect(await page.locator('link[rel="canonical"]').getAttribute('href')).toBe('https://www.suliko.ge/hy/office');
  });

  test('a Georgian blog post is its own canonical and lists its translations', async ({ page }) => {
    await page.goto('/ka/blog/sertifitsirebuli-targmani-saqartveloshi', { waitUntil: 'domcontentloaded' });
    expect(await page.locator('link[rel="canonical"]').getAttribute('href'))
      .toBe('https://www.suliko.ge/ka/blog/sertifitsirebuli-targmani-saqartveloshi');
    const langs = await page.locator('link[rel="alternate"][hreflang]').evaluateAll((els) =>
      els.map((e) => e.getAttribute('hreflang')),
    );
    for (const lang of ['en', 'ka', 'pl']) expect(langs, lang).toContain(lang);
  });

  test('the Translate landing page declares an alternate for every locale', async ({ page }) => {
    await page.goto('/en/translate', { waitUntil: 'domcontentloaded' });
    const langs = await page.locator('link[rel="alternate"][hreflang]').evaluateAll((els) =>
      els.map((e) => e.getAttribute('hreflang')),
    );
    for (const lang of ['en', 'ka', 'pl', 'hy']) expect(langs, lang).toContain(lang);
  });
});
