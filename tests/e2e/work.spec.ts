import { test, expect, type Page } from '@playwright/test';

const skipPreloader = async (page: Page) => page.addInitScript(() => sessionStorage.setItem('pulli-pre', '1'));

test.describe('work section (home)', () => {
  test.beforeEach(async ({ page }) => { await skipPreloader(page); });

  test('four cards in order, toggle to list and back', async ({ page }) => {
    await page.goto('/');
    const names = page.locator('[data-card] .card-name');
    await expect(names).toHaveText(['Real Estate Listings', 'Stock Portal', 'Dental Clinic', 'J.A.R.V.I.S']);
    await page.locator('[data-view-btn="list"]').click();
    await expect(page.locator('[data-view-btn="list"]')).toHaveAttribute('aria-pressed', 'true');
    await expect(page.locator('[data-list]')).toBeVisible();
    await expect(page.locator('[data-stack]')).toBeHidden();
    await expect(page.locator('.wl-link')).toHaveCount(4);
    await page.locator('[data-view-btn="stack"]').click();
    await expect(page.locator('[data-stack]')).toBeVisible();
  });

  test('Real estate plots: mouse and keyboard', async ({ page }) => {
    await page.goto('/');
    const ap = page.locator('[data-card][data-slug="real-estate-listings"] [data-ap]');
    await ap.scrollIntoViewIfNeeded();
    await ap.locator('.ap-plot').nth(4).click();
    await expect(ap.locator('[data-k="n"]')).toHaveText('05');
    await expect(ap.locator('[data-k="sl"]')).toHaveText('Reserved');
    await page.keyboard.press('ArrowRight');
    await expect(ap.locator('[data-k="n"]')).toHaveText('06');
    await expect(ap.locator('.ap-plot').nth(5)).toBeFocused();
    await page.keyboard.press('ArrowDown');
    await expect(ap.locator('[data-k="n"]')).toHaveText('10');
    await expect(ap.locator('[data-k="sl"]')).toHaveText('Sold');
  });

  test('Stock steppers rebuild the WhatsApp message', async ({ page }) => {
    await page.goto('/');
    const sc = page.locator('[data-card][data-slug="stock-portal"] [data-sc]');
    await sc.scrollIntoViewIfNeeded();
    const lines = sc.locator('[data-lines] li:not(.is-out)');
    await expect(lines).toHaveCount(2);
    await sc.locator('.sc-row[data-id="p2"] [data-d="1"]').click();
    await expect(lines).toHaveCount(3);
    await expect(lines.nth(1)).toHaveText(/Marie biscuits × 1 pcs/);
    await expect(sc.locator('[data-count]')).toHaveText('3');
    // keyboard: the minus button for cream wafers, six presses empties it
    const minus = sc.locator('.sc-row[data-id="p3"] [data-d="-1"]');
    await minus.focus();
    for (let i = 0; i < 6; i++) await page.keyboard.press('Enter');
    await expect(sc.locator('.sc-row[data-id="p3"] output')).toHaveText('0');
    await expect(minus).toBeDisabled();
    await expect(sc.locator('[data-lines] li:not(.is-out)')).toHaveCount(2);
  });

  test('Jarvis answers a demo question', async ({ page }) => {
    await page.goto('/');
    const jo = page.locator('[data-card][data-slug="jarvis"] [data-jo]');
    await jo.scrollIntoViewIfNeeded();
    await jo.locator('.jo-chip').first().click();
    await expect(jo.locator('[data-live]')).toHaveText(/88%/);
    await expect(jo).toHaveAttribute('data-state', /listening|thinking|speaking/);
    await expect(jo.locator('[data-a]')).toHaveText(/Operating Systems/, { timeout: 8000 });
  });

  test('Three.js loads only near the dental card', async ({ page }) => {
    const urls: string[] = [];
    page.on('request', (r) => urls.push(r.url()));
    await page.goto('/');
    await page.waitForLoadState('networkidle');
    expect(urls.some((u) => /dentalScene/.test(u))).toBe(false);
    await page.locator('[data-card][data-slug="dental-clinic"]').scrollIntoViewIfNeeded();
    await expect(page.locator('[data-card][data-slug="dental-clinic"] [data-dt]')).toHaveClass(/is-live/, { timeout: 10_000 });
    expect(urls.some((u) => /dentalScene/.test(u))).toBe(true);
    // keyboard turns the tooth (role=slider)
    const stage = page.locator('[data-card][data-slug="dental-clinic"] [data-stage]');
    const before = await stage.getAttribute('aria-valuenow');
    await stage.focus();
    await page.keyboard.press('ArrowRight');
    await expect.poll(async () => stage.getAttribute('aria-valuenow')).not.toBe(before);
  });
});

test.describe('touch', () => {
  test.use({ hasTouch: true, viewport: { width: 390, height: 844 }, isMobile: true });
  test('steppers and plots work by tap', async ({ page }) => {
    await skipPreloader(page);
    await page.goto('/');
    const sc = page.locator('[data-card][data-slug="stock-portal"] [data-sc]');
    await sc.locator('.sc-row[data-id="p1"] [data-d="1"]').tap();
    await expect(sc.locator('.sc-row[data-id="p1"] output')).toHaveText('13');
    const ap = page.locator('[data-card][data-slug="real-estate-listings"] [data-ap]');
    await ap.locator('.ap-plot').nth(8).tap();
    await expect(ap.locator('[data-k="n"]')).toHaveText('09');
  });
});

test.describe('case studies', () => {
  const slugs = ['real-estate-listings', 'stock-portal', 'dental-clinic', 'jarvis'];
  for (const slug of slugs) {
    test(`${slug} renders`, async ({ page }) => {
      const res = await page.goto(`/work/${slug}/`);
      expect(res?.status()).toBe(200);
      await expect(page.locator('html')).toHaveAttribute('lang', 'en');
      await expect(page.locator('h1')).toHaveCount(1);
      await expect(page.locator('[data-np]')).toHaveCount(1);
      await expect(page.locator('body')).toHaveAttribute('data-project', /.+/);
      await expect(page.locator('body')).not.toContainText('TODO_');
    });
  }

  test('no Tamil routes', async ({ page }) => {
    const res = await page.goto('/ta/');
    expect(res?.status()).toBe(404);
  });

  test('dental has no GitHub link and no label while TODO', async ({ page }) => {
    await page.goto('/work/dental-clinic/');
    await expect(page.locator('a[href*="github.com"]:not(footer a)')).toHaveCount(0);
    await expect(page.locator('.ch-status')).toHaveCount(0);
  });

  test('lightbox: open, arrow keys, Escape returns focus', async ({ page }) => {
    await page.goto('/work/jarvis/');
    const first = page.locator('[data-gal-i="0"]');
    await first.scrollIntoViewIfNeeded();
    await first.click();
    const dlg = page.locator('[data-lb]');
    await expect(dlg).toBeVisible();
    await expect(dlg.locator('[data-lb-count]')).toHaveText('1 of 6');
    await page.keyboard.press('ArrowRight');
    await expect(dlg.locator('[data-lb-count]')).toHaveText('2 of 6');
    await page.keyboard.press('ArrowLeft');
    await page.keyboard.press('ArrowLeft');
    await expect(dlg.locator('[data-lb-count]')).toHaveText('6 of 6');
    await page.keyboard.press('Escape');
    await expect(dlg).toBeHidden();
    await expect(first).toBeFocused();
  });

  test('next project links in a loop', async ({ page }) => {
    await page.goto('/work/jarvis/');
    await expect(page.locator('[data-np]')).toHaveAttribute('href', '/work/real-estate-listings');
  });
});
