import { test } from '@playwright/test';

const pages = (process.env.SHOT_PAGES ?? '/').split(',');
const sizes = (process.env.SHOT_SIZES ?? '360x800,768x1024,1440x900').split(',').map((s) => s.split('x').map(Number));
const phase = process.env.SHOT_PHASE ?? 'latest';

for (const p of pages) for (const [w, h] of sizes) for (const theme of ['dark', 'light'] as const) {
  test(`shot ${p} ${w}x${h} ${theme}`, async ({ page }) => {
    await page.setViewportSize({ width: w, height: h });
    await page.emulateMedia({ colorScheme: theme, reducedMotion: 'reduce' });
    await page.goto(p);
    await page.evaluate(() => document.fonts.ready);
    await page.waitForTimeout(400);
    const name = `${(p.replace(/\//g, '_').replace(/^_|_$/g, '') || 'home')}-${w}-${theme}`;
    await page.screenshot({ path: `screenshots/${phase}/${name}.png`, fullPage: process.env.SHOT_FULL === '1' });
  });
}
