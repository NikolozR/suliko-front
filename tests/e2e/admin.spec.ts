import { test, expect, type Page } from '@playwright/test';

// The console's sections: links in the "Admin sections" navigation (behind ☰ below 1024 px).
const section = (page: Page, name: string) =>
  page.getByRole('navigation', { name: 'Admin sections' }).getByRole('link', { name, exact: true });

// Uses storageState set by tests/admin.setup.ts, which is skipped (and writes no
// state file) when the admin credentials are not provided.
test.skip(
  !process.env.TEST_ADMIN_PHONE || !process.env.TEST_ADMIN_PASSWORD,
  'TEST_ADMIN_PHONE and TEST_ADMIN_PASSWORD env vars are not set',
);

test.use({ storageState: 'playwright/.auth/admin.json' });

test.describe('Admin dashboard', () => {

  test('/en/admin — the console home shows its figures and what needs attention', async ({ page }) => {
    await page.setViewportSize({ width: 1440, height: 900 });
    await page.goto('/en/admin', { waitUntil: 'domcontentloaded' });
    await expect(section(page, 'Users')).toBeVisible({ timeout: 10_000 });
    await expect(section(page, 'Referrals')).toBeVisible();
    await expect(page.getByRole('button', { name: /^Revenue/ })).toBeVisible({ timeout: 20_000 });
    await expect(page.getByRole('heading', { name: /Needs attention/ })).toBeVisible();
  });

  test('/en/admin/users — a page of users, searched on the server', async ({ page }) => {
    await page.goto('/en/admin/users', { waitUntil: 'domcontentloaded' });
    await expect(page.getByRole('heading', { name: 'Users', level: 1 })).toBeVisible({ timeout: 10_000 });
    // Say what the page showed instead (an API error, still loading) when no rows appear.
    await page.locator('table tbody tr').first().waitFor({ timeout: 20_000 }).catch(async () => {
      const shown = await page.getByRole('main').innerText().catch(() => '(no main)');
      throw new Error(`No users table at ${page.url()}. The page shows:\n${shown.slice(0, 600)}`);
    });
  });

  test('Ctrl K opens the console search', async ({ page }) => {
    await page.goto('/en/admin', { waitUntil: 'domcontentloaded' });
    await expect(page.getByRole('heading', { level: 1 })).toBeVisible({ timeout: 20_000 });
    await page.keyboard.press('Control+k');
    await expect(page.getByRole('dialog').getByRole('combobox', { name: 'Search' })).toBeVisible();
  });

  test('the old referrals tab address opens the referrals page', async ({ page }) => {
    await page.goto('/en/admin?tab=referrals', { waitUntil: 'domcontentloaded' });
    await expect(page).toHaveURL(/\/en\/admin\/referrals/, { timeout: 20_000 });
  });

});

test.describe('Admin blog management', () => {

  test('/en/admin/blog — table or list is visible', async ({ page }) => {
    await page.goto('/en/admin/blog', { waitUntil: 'domcontentloaded' });
    await expect(
      page.locator('table, [role="table"], [class*="table"]').first()
    ).toBeVisible({ timeout: 10_000 });
    await expect(page).not.toHaveURL(/\/admin\/login/);
    await expect(page.locator('body')).not.toContainText('Application error');
  });

});

test.describe('Admin passport templates', () => {

  test('/en/admin/passport-templates — list is visible', async ({ page }) => {
    await page.goto('/en/admin/passport-templates', { waitUntil: 'domcontentloaded' });
    await expect(
      page.locator('table, [role="table"], [class*="table"], [class*="grid"]').first()
    ).toBeVisible({ timeout: 10_000 });
    await expect(page).not.toHaveURL(/\/admin\/login/);
    await expect(page.locator('body')).not.toContainText('Application error');
  });

});
