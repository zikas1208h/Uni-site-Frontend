import { test, expect } from '@playwright/test';

test.describe('HNU Portal Core E2E Flows', () => {
  test('renders login page, switches EN <-> AR (RTL), toggles dark mode, and navigates forgot password & 404', async ({ page }) => {
    await page.goto('/login');

    await expect(page.locator('#email')).toBeVisible();
    await expect(page.locator('#password')).toBeVisible();
    await expect(page.locator('html')).toHaveAttribute('dir', 'ltr');

    // Switch to Arabic and verify RTL direction
    const arButton = page.locator('.lang-switcher button', { hasText: /العربية|AR/i }).first();
    await arButton.click();
    await expect(page.locator('html')).toHaveAttribute('dir', 'rtl');
    await expect(page.locator('html')).toHaveAttribute('lang', 'ar');

    // Switch back to English and verify LTR direction
    const enButton = page.locator('.lang-switcher button', { hasText: /English|EN/i }).first();
    await enButton.click();
    await expect(page.locator('html')).toHaveAttribute('dir', 'ltr');
    await expect(page.locator('html')).toHaveAttribute('lang', 'en');

    // Toggle dark mode via floating control
    const themeBtn = page.locator('.auth-theme-btn');
    await themeBtn.click();
    await expect(page.locator('html')).toHaveClass(/dark-mode/);
    await themeBtn.click();
    await expect(page.locator('html')).not.toHaveClass(/dark-mode/);

    // Navigate to Forgot Password
    await page.locator('a[href="/forgot-password"]').click();
    await expect(page).toHaveURL(/\/forgot-password/);
    await expect(page.locator('#fp-email')).toBeVisible();

    // Navigate to unknown route and verify branded 404 recovery page
    await page.goto('/nonexistent-route-check');
    await expect(page.getByText('404')).toBeVisible();
  });
});
