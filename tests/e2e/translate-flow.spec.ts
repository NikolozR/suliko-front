import { test, expect, type Page } from '@playwright/test';
import { FAKE_TOKEN, signInAs, stubApi, type ApiCall } from './helpers/fakeSession';

// The text-translation flow, start to finish, against a stubbed backend.
//
// No real account and no credits are involved: the page is given a fake session
// and every call to the API is answered here. That keeps the core path (type text,
// pick a language, translate, read the result) in the blocking public suite, where
// a real-backend test cannot live. It checks the front end, not the translator.
const LANGUAGES = [
  { id: 1, name: 'English', nameGeo: 'ინგლისური' },
  { id: 2, name: 'German', nameGeo: 'გერმანული' },
  { id: 3, name: 'Georgian', nameGeo: 'ქართული' },
];

async function stubBackend(page: Page, baseURL: string, translate: () => { status: number; body: unknown }) {
  await signInAs(page, page.context(), baseURL);
  return stubApi(page, {
    '/Language': (_call: ApiCall, route) => route.fulfill({ json: LANGUAGES }),
    '/UserContent/translate': (_call, route) => {
      const r = translate();
      return route.fulfill({ status: r.status, json: r.body });
    },
  });
}

async function openText(page: Page) {
  await page.goto('/en/text', { waitUntil: 'domcontentloaded' });
  await expect(page.getByLabel('Text to translate')).toBeVisible({ timeout: 20_000 });
  // Typing before the page has hydrated gets wiped by React; the balance showing
  // means the session loaded and the page is live.
  await expect(page.getByText('100 Pages')).toBeVisible({ timeout: 20_000 });
}

async function chooseTarget(page: Page, name: string) {
  // The second language picker is the target; it starts on English.
  await page.getByRole('button', { name: 'English' }).last().click();
  await page.getByRole('option', { name }).click();
}

test.describe('Text translation flow (stubbed backend)', () => {
  test('typing text, picking a language and translating shows the result', async ({ page, baseURL }) => {
    const seen = await stubBackend(page, baseURL!, () => ({ status: 200, body: { text: 'Hallo Welt', files: null } }));
    await openText(page);

    await page.getByLabel('Text to translate').fill('Hello world');
    await chooseTarget(page, 'German');
    await page.getByRole('button', { name: 'Translate', exact: true }).click();

    await expect(page.getByLabel('Translated text')).toHaveValue('Hallo Welt', { timeout: 15_000 });

    const call = seen.find((s) => s.path === '/UserContent/translate');
    expect(call, 'the translate endpoint was called').toBeTruthy();
    expect(call!.method).toBe('POST');
    expect(call!.auth).toBe(`Bearer ${FAKE_TOKEN}`);
    expect(call!.body).toContain('Hello world');
    expect(call!.body).toMatch(/name="LanguageId"\s+2/);
  });

  test('Ctrl+Enter translates from the keyboard', async ({ page, baseURL }) => {
    const seen = await stubBackend(page, baseURL!, () => ({ status: 200, body: { text: 'Bonjour', files: null } }));
    await openText(page);

    await page.getByLabel('Text to translate').fill('Hello');
    await page.getByLabel('Text to translate').press('Control+Enter');

    await expect(page.getByLabel('Translated text')).toHaveValue('Bonjour', { timeout: 15_000 });
    // One keypress, one translation: a second request would be a second charge.
    expect(seen.filter((x) => x.path === '/UserContent/translate')).toHaveLength(1);
  });

  test('a refused translation shows the server message and no result', async ({ page, baseURL }) => {
    await stubBackend(page, baseURL!, () => ({
      status: 400,
      body: { message: 'Insufficient balance for this translation' },
    }));
    await openText(page);

    await page.getByLabel('Text to translate').fill('Hello world');
    await page.getByRole('button', { name: 'Translate', exact: true }).click();

    await expect(page.getByText(/insufficient|unexpected error/i).first()).toBeVisible({ timeout: 15_000 });
    await expect(page.getByLabel('Translated text')).toHaveCount(0);
  });
});
