import { test, expect, type Page } from '@playwright/test';

const skipPreloader = async (page: Page) => page.addInitScript(() => sessionStorage.setItem('pulli-pre', '1'));

test.describe('leads (home)', () => {
  test.beforeEach(async ({ page, context }) => {
    await skipPreloader(page);
    await context.grantPermissions(['clipboard-read', 'clipboard-write']);
  });

  test('sketch: name, type, mood and shuffle update the preview', async ({ page }) => {
    await page.goto('/');
    const form = page.locator('[data-sketch-form]');
    await form.scrollIntoViewIfNeeded();
    const desk = page.locator('[data-sketch-desk]');
    await form.locator('input[name="name"]').fill('Meera Bakes');
    await expect(desk.locator('.sk-logo')).toHaveText('Meera Bakes');
    await expect(page.locator('[data-sketch-host]')).toHaveText('meerabakes.in');
    await form.getByText('Restaurant / café').click();
    await expect(desk.locator('.sk-h')).toHaveText('Fresh every day at Meera Bakes.');
    await page.locator('[data-shuffle]').click();
    await expect(desk.locator('.sk-h')).toHaveText('Come hungry. Meera Bakes is open.');
    const before = await desk.getAttribute('style');
    await form.getByText('Night', { exact: true }).click();
    expect(await desk.getAttribute('style')).not.toBe(before);
    expect(await desk.getAttribute('style')).toContain('#0D1022');
    // WhatsApp is configured: the button opens it with the idea pre-written.
    const href = await page.locator('[data-sketch-send]').getAttribute('href');
    expect(href).toMatch(/^https:\/\/wa\.me\/917010526681\?text=/);
    expect(decodeURIComponent(href!.split('?text=')[1]!)).toBe(
      'Hi Krishna, I sketched a site for Meera Bakes (Restaurant / café, Night) on your portfolio. Can we talk?');
  });

  test('sketch: escapes what visitors type', async ({ page }) => {
    await page.goto('/');
    await page.locator('[data-sketch-form] input[name="name"]').fill('<img src=x onerror=alert(1)>');
    await expect(page.locator('[data-sketch-desk] img')).toHaveCount(0);
  });

  test('services: one row open at a time, keyboard friendly', async ({ page }) => {
    await page.goto('/');
    const heads = page.locator('.sv-head');
    await heads.nth(1).scrollIntoViewIfNeeded();
    await heads.nth(1).click();
    await expect(heads.nth(1)).toHaveAttribute('aria-expanded', 'true');
    await expect(page.locator('#sv-b-2 .sv-tags li')).toHaveCount(3);
    await heads.nth(3).click();
    await expect(heads.nth(1)).toHaveAttribute('aria-expanded', 'false');
    await expect(heads.nth(3)).toHaveAttribute('aria-expanded', 'true');
  });

  test('process: five steps, dots pop in on view', async ({ page }) => {
    await page.goto('/');
    await page.locator('[data-pc]').scrollIntoViewIfNeeded();
    await expect(page.locator('[data-pc]')).toHaveClass(/is-in/);
    await expect(page.locator('.pc-name')).toHaveText(['Talk', 'Sketch', 'Build', 'Launch', 'Care']);
  });

  test('about: dots toggle, credit, no CV or availability while unset', async ({ page }) => {
    await page.goto('/');
    await page.locator('[data-ab-toggle]').scrollIntoViewIfNeeded();
    await page.locator('[data-ab-toggle]').click();
    await expect(page.locator('[data-ab-frame]')).toHaveClass(/dots-on/);
    await expect(page.locator('#about')).toContainText('Portraits made with Gemini.');
    await expect(page.locator('#about')).not.toContainText('Download CV');
    await expect(page.locator('#about')).not.toContainText('TODO');
  });

  test('contact: validates each step, keeps values, writes the exact message', async ({ page }) => {
    test.setTimeout(120_000);
    await page.goto('/');
    const form = page.locator('[data-ct]');
    await form.scrollIntoViewIfNeeded();
    const next = form.locator('[data-ct-next]');

    await next.click();
    await expect(form.locator('[data-err="needs"]')).toHaveText('Pick at least one.');
    await expect(form.locator('input[name="needs"]').first()).toBeFocused();
    await form.getByRole('checkbox', { name: 'Website design' }).check();
    await form.getByRole('checkbox', { name: 'Development' }).check();
    await expect(form.locator('[data-err="needs"]')).toHaveText('');
    await next.click();

    await next.click();
    await expect(form.locator('[data-err="budget"]')).not.toBeEmpty();
    await form.getByRole('radio', { name: '₹15,000–₹40,000' }).check();
    await form.getByRole('radio', { name: 'Within a month' }).check();
    await next.click();

    await next.click();
    await expect(form.locator('input[name="name"]')).toBeFocused();
    await expect(form.locator('input[name="name"]')).toHaveAttribute('aria-invalid', 'true');
    await form.locator('input[name="name"]').fill('Meera');
    await form.locator('input[name="reach"]').fill('hello');
    await next.click();
    await expect(form.locator('[data-err="reach"]')).toContainText("doesn't look like");
    await form.locator('input[name="reach"]').fill('meera@example.com');
    await form.locator('input[name="business"]').fill("Meera's Bakery");
    await next.click();

    await expect(form.locator('[data-ct-msg]')).toHaveText(
      "Hi Krishna, I'm Meera from Meera's Bakery.\n\nI need: Website design, Development\nBudget: ₹15,000–₹40,000\nTimeline: Within a month\n\nReach me at: meera@example.com");
    // Back keeps values
    await form.locator('[data-ct-back]').click();
    await expect(form.locator('input[name="name"]')).toHaveValue('Meera');
    await form.locator('[data-ct-tab="0"]').click();
    await expect(form.locator('input[value="Website design"]')).toBeChecked();
    await form.locator('[data-ct-tab="3"]').click();

    // Both routes are configured; the links carry the exact message.
    const wa = form.locator('[data-ct-send="whatsapp"]');
    const em = form.locator('[data-ct-send="email"]');
    await expect(wa).toHaveAttribute('href', /^https:\/\/wa\.me\/917010526681\?text=/);
    await expect(em).toHaveAttribute('href', /^mailto:poongothaisridar@gmail\.com\?subject=Project%20enquiry%20from%20Meera&body=/);
    await form.locator('[data-ct-copy]').click();
    await expect(form.locator('[data-ct-done]')).toHaveText('Message copied.');
    await expect(page.locator('[data-ct-kolam]')).toHaveClass(/is-closed/);
    expect(await page.evaluate(() => navigator.clipboard.readText())).toContain('Reach me at: meera@example.com');
  });
});
