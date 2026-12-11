import { test, expect } from '@playwright/test';

for (const [lang, path] of [['en', '/']] as const) {
  for (const theme of ['dark', 'light'] as const) {
    test(`home renders: ${lang} ${theme}`, async ({ page }) => {
      await page.emulateMedia({ colorScheme: theme });
      await page.goto(path);
      await expect(page.locator('html')).toHaveAttribute('lang', lang);
      await expect(page.locator('html')).toHaveAttribute('data-theme', theme);
      await expect(page.locator('h1')).toBeVisible();
      await expect(page.locator('[data-lang-switch]')).toHaveCount(0);
    });
  }
}

test('theme toggle switches and persists', async ({ page }) => {
  await page.emulateMedia({ colorScheme: 'dark' });
  await page.goto('/');
  await page.locator('.site-header [data-theme-toggle]').click();
  await expect(page.locator('html')).toHaveAttribute('data-theme', 'light');
  await page.reload();
  await expect(page.locator('html')).toHaveAttribute('data-theme', 'light');
});

test('keyboard: skip link, nav and mega-menu', async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.goto('/');
  await page.keyboard.press('Tab');
  await expect(page.locator('.skip-link')).toBeFocused();
  await page.locator('[data-mega-toggle]').focus();
  await page.keyboard.press('Enter');
  await expect(page.locator('[data-mega-toggle]')).toHaveAttribute('aria-expanded', 'true');
  await expect(page.locator('[data-mega-row="0"]')).toBeFocused();
  await page.keyboard.press('ArrowDown');
  await expect(page.locator('[data-mega-row="1"]')).toBeFocused();
  await page.keyboard.press('Escape');
  await expect(page.locator('[data-mega-toggle]')).toHaveAttribute('aria-expanded', 'false');
  await expect(page.locator('[data-mega-toggle]')).toBeFocused();
});

test('mobile menu opens and closes', async ({ page }) => {
  await page.setViewportSize({ width: 360, height: 800 });
  await page.goto('/');
  await page.locator('[data-menu-open]').click();
  await expect(page.locator('[data-mobile-menu]')).toBeVisible();
  await page.keyboard.press('Escape');
  await expect(page.locator('[data-mobile-menu]')).toBeHidden();
});

test('no horizontal overflow at small widths', async ({ page }) => {
  for (const w of [360, 768]) {
    await page.setViewportSize({ width: w, height: 800 });
    for (const p of ['/', '/work/real-estate-listings/']) {
      await page.goto(p);
      const sw = await page.evaluate(() => document.documentElement.scrollWidth);
      expect(sw, `${p} at ${w}`).toBeLessThanOrEqual(w);
    }
  }
});

test('reduced motion: no custom cursor, no smooth scroll', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.goto('/');
  await expect(page.locator('html')).not.toHaveClass(/has-cursor/);
  await expect(page.locator('html')).not.toHaveClass(/has-lenis/);
});
