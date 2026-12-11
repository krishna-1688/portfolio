// Dev helper: screenshot the hero with motion on (dot portrait, preloader).  node scripts/shot-hero.mjs [outDir]
import { chromium } from '@playwright/test';
import { spawn } from 'node:child_process';
const out = process.argv[2] || 'scratch';
const srv = spawn('npx astro preview --port 4330 --force', { shell: true, stdio: 'ignore' });
for (let i = 0; i < 60; i++) { try { if ((await fetch('http://localhost:4330/')).ok) break; } catch {} await new Promise((r) => setTimeout(r, 500)); }
const b = await chromium.launch({ channel: 'chrome' });
try {
  for (const theme of ['dark', 'light']) {
    const p = await b.newPage({ viewport: { width: 1440, height: 900 }, colorScheme: theme });
    p.on('console', (m) => { if (m.type() === 'error') console.log('console error:', m.text()); });
    p.on('pageerror', (e) => console.log('page error:', e.message));
    await p.goto('http://localhost:4330/');
    await p.waitForTimeout(500); await p.screenshot({ path: `${out}/pre-${theme}.png` });
    await p.waitForTimeout(1300); await p.screenshot({ path: `${out}/intro-${theme}.png` });
    await p.waitForTimeout(2500);
    const n = await p.locator('[data-portrait]').getAttribute('data-dot-count');
    console.log(theme, 'dots:', n);
    await p.mouse.move(1100, 420); await p.mouse.move(1130, 440, { steps: 8 });
    await p.mouse.click(1000, 600);
    await p.waitForTimeout(500);
    await p.screenshot({ path: `${out}/dots-${theme}.png` });
    await p.close();
  }
  const m = await b.newPage({ viewport: { width: 390, height: 844 }, colorScheme: 'dark', isMobile: true, hasTouch: true });
  await m.goto('http://localhost:4330/'); await m.waitForTimeout(4500);
  console.log('mobile dots:', await m.locator('[data-portrait]').getAttribute('data-dot-count'));
  await m.screenshot({ path: `${out}/dots-mobile.png` });
} finally { await b.close(); await new Promise((r) => spawn('npx astro preview stop', { shell: true, stdio: 'ignore' }).on('exit', r)); }
