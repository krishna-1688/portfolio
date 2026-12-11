/**
 * Dev screenshot helper (motion ON, real scrolling).
 *   node scripts/shot.mjs '<json spec>'
 * spec: { path, w, h, theme, lang, out, steps: [ { scroll: px | selector, wait, name, hover:[x,y], click:selector, full } ] }
 */
import { chromium } from '@playwright/test';
import { spawn } from 'node:child_process';
const spec = JSON.parse(process.argv[2]);
const port = 4331;
const srv = spawn(`npx astro preview --port ${port} --force`, { shell: true, stdio: 'ignore' });
for (let i = 0; i < 80; i++) { try { if ((await fetch(`http://localhost:${port}/`)).ok) break; } catch {} await new Promise((r) => setTimeout(r, 500)); }
const b = await chromium.launch({ channel: 'chrome' });
try {
  const ctx = await b.newContext({ viewport: { width: spec.w ?? 1440, height: spec.h ?? 900 }, colorScheme: spec.theme ?? 'dark', reducedMotion: spec.reduced ? 'reduce' : 'no-preference', isMobile: !!spec.mobile, hasTouch: !!spec.mobile });
  await ctx.addInitScript(() => { try { sessionStorage.setItem('pulli-pre', '1'); } catch {} });
  const p = await ctx.newPage();
  p.on('pageerror', (e) => console.log('PAGE ERROR:', e.message));
  p.on('console', (m) => { if (m.type() === 'error' || m.type() === 'warning') console.log(`console.${m.type()}:`, m.text().slice(0, 300)); });
  await p.goto(`http://localhost:${port}${spec.path ?? '/'}`);
  await p.evaluate(() => document.fonts.ready);
  await p.waitForTimeout(spec.initialWait ?? 1200);
  for (const st of spec.steps ?? [{ name: 'top' }]) {
    if (st.scroll !== undefined) {
      if (typeof st.scroll === 'number') await p.evaluate((y) => window.scrollTo(0, y), st.scroll);
      else await p.evaluate(({ sel, off }) => { const el = document.querySelector(sel); if (el) window.scrollTo(0, el.getBoundingClientRect().top + scrollY - (off ?? 0)); }, { sel: st.scroll, off: st.offset });
      // nudge so scroll listeners & Lenis settle
      if (!spec.mobile) { await p.mouse.wheel(0, 1); await p.waitForTimeout(80); await p.mouse.wheel(0, -1); }
    }
    if (st.hover) await p.mouse.move(st.hover[0], st.hover[1], { steps: 6 });
    if (st.click) await p.click(st.click);
    if (st.eval) await p.evaluate(st.eval);
    await p.waitForTimeout(st.wait ?? 1400);
    if (st.log) console.log(st.name, await p.evaluate(st.log));
    await p.screenshot({ path: `${spec.out ?? 'scratch'}/${st.name}.png`, fullPage: !!st.full });
  }
} finally { await b.close(); await new Promise((r) => spawn('npx astro preview stop', { shell: true, stdio: 'ignore' }).on('exit', r)); }
