import { test, expect } from '@playwright/test';

/** What a visitor who is not signed in can and cannot reach. */

test.describe('Admin panel is closed to visitors', () => {
  test('/en/admin sends a visitor to the normal sign-in, with no admin data', async ({ page }) => {
    await page.goto('/en/admin', { waitUntil: 'domcontentloaded' });
    await expect(page).toHaveURL(/\/en\/sign-in\?next=%2Fadmin/, { timeout: 20_000 });
    await expect(page.getByRole('navigation', { name: 'Admin sections' })).toHaveCount(0);
    await expect(page.locator('table')).toHaveCount(0);
  });

  test('/en/admin/users sends a visitor to the normal sign-in', async ({ page }) => {
    await page.goto('/en/admin/users', { waitUntil: 'domcontentloaded' });
    await expect(page).toHaveURL(/\/en\/sign-in\?next=%2Fadmin%2Fusers/, { timeout: 20_000 });
  });

  test('/en/admin/blog sends a visitor to the normal sign-in, to come back afterwards', async ({ page }) => {
    await page.goto('/en/admin/blog', { waitUntil: 'domcontentloaded' });
    await expect(page).toHaveURL(/\/en\/sign-in\?next=%2Fadmin%2Fblog/, { timeout: 20_000 });
  });

  test('the old admin login address goes to the normal sign-in', async ({ page }) => {
    await page.goto('/en/admin/login', { waitUntil: 'domcontentloaded' });
    await expect(page).toHaveURL(/\/en\/sign-in\?next=%2Fadmin/, { timeout: 20_000 });
    await expect(page.locator('input[name="identifier"]')).toBeVisible({ timeout: 20_000 });
    await expect(page.locator('input[name="password"]')).toBeVisible();
  });
});
