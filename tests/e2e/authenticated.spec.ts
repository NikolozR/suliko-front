import { test, expect } from '@playwright/test';

// Uses storageState set by tests/auth.setup.ts
test.use({ storageState: 'playwright/.auth/user.json' });

test.describe('Authenticated pages', () => {

  test('/en/document — upload area and sidebar are shown', async ({ page }) => {
    await page.goto('/en/document', { waitUntil: 'domcontentloaded' });
    // The page has two <aside>s; the first is the app's sidebar.
    await expect(page.getByRole('complementary').first()).toBeVisible({ timeout: 15_000 });
    await expect(page.locator('input[type="file"]').first()).toBeAttached({ timeout: 15_000 });
    await expect(page.locator('body')).not.toContainText('Application error');
  });

  test('/en/text — text input area is visible', async ({ page }) => {
    await page.goto('/en/text', { waitUntil: 'domcontentloaded' });
    await expect(page.locator('body')).not.toContainText('Application error');
    await expect(
      page.locator('textarea, [contenteditable="true"]').first()
    ).toBeVisible({ timeout: 10_000 });
  });

  test('/en/projects — heading and project list or empty state', async ({ page }) => {
    await page.goto('/en/projects', { waitUntil: 'domcontentloaded' });
    await expect(page.locator('h1').first()).toBeVisible({ timeout: 10_000 });
    // Scoped to <main>: the first svg in the page is a hidden one in the sidebar.
    await expect(
      page.getByRole('main').locator('[class*="card"], [class*="Card"], svg').first()
    ).toBeVisible({ timeout: 10_000 });
    await expect(page.locator('body')).not.toContainText('Application error');
  });

  test('/en/profile — loads without error', async ({ page }) => {
    await page.goto('/en/profile', { waitUntil: 'domcontentloaded' });
    await expect(page.locator('body')).not.toContainText('Application error');
    await expect(page.locator('h1, h2, [class*="profile"]').first()).toBeVisible({ timeout: 10_000 });
  });

  test('/en/help — content renders', async ({ page }) => {
    await page.goto('/en/help', { waitUntil: 'domcontentloaded' });
    await expect(page.locator('body')).not.toContainText('Application error');
    await expect(page.locator('h1, h2').first()).toBeVisible({ timeout: 10_000 });
  });

  test('/en/feedback — form is visible', async ({ page }) => {
    await page.goto('/en/feedback', { waitUntil: 'domcontentloaded' });
    await expect(page.locator('body')).not.toContainText('Application error');
    await expect(
      page.locator('textarea, form, input').first()
    ).toBeVisible({ timeout: 10_000 });
  });

  test('/en/passport — template area is visible', async ({ page }) => {
    await page.goto('/en/passport', { waitUntil: 'domcontentloaded' });
    await expect(page.locator('body')).not.toContainText('Application error');
    // PassportPage renders a template selector or upload area
    await expect(
      page.locator('button, select, [role="combobox"], input[type="file"]').first()
    ).toBeVisible({ timeout: 10_000 });
  });

  // Bureau assignments moved here from /orders, which is Office's order list now.
  test('/en/assignments — loads without error', async ({ page }) => {
    await page.goto('/en/assignments', { waitUntil: 'domcontentloaded' });
    await expect(page.getByRole('main')).toBeVisible({ timeout: 15_000 });
    await expect(page.locator('body')).not.toContainText('Application error');
    await expect(page).toHaveURL(/\/en\/assignments/);
  });

  test('/en/history — lists past translations', async ({ page }) => {
    await page.goto('/en/history', { waitUntil: 'domcontentloaded' });
    await expect(page.getByRole('main').locator('h1')).toBeVisible({ timeout: 15_000 });
    await expect(page).toHaveURL(/\/en\/history/);
  });

  test('sidebar links navigate to their pages', async ({ page }) => {
    await page.goto('/en/document', { waitUntil: 'networkidle' });
    const sidebar = page.getByRole('complementary');
    for (const [name, path] of [['Projects', '/en/projects'], ['My templates', '/en/templates']]) {
      // A link with a shortcut carries it in its name: "Projects Alt 4".
      await sidebar.getByRole('link', { name: new RegExp(`^${name}( Alt \\d)?$`) }).click();
      await expect(page, name).toHaveURL(new RegExp(`${path}$`), { timeout: 15_000 });
      await expect(page.locator('body')).not.toContainText('Application error');
    }
  });

  test('the account menu in the top bar leads to Profile', async ({ page }) => {
    await page.goto('/en/document', { waitUntil: 'networkidle' });
    await page.getByRole('banner').getByRole('button', { name: 'Account menu' }).click();
    await page.getByRole('banner').getByRole('link', { name: 'Profile' }).click();
    await expect(page).toHaveURL(/\/en\/profile$/, { timeout: 15_000 });
    await expect(page.locator('body')).not.toContainText('Application error');
  });

});
