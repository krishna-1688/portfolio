import { chromium } from '@playwright/test';
const b = await chromium.launch({ channel: 'chrome' });
const p = await b.newPage();
for (const w of [320, 360, 414, 768, 861, 1024, 1280, 1440, 1920]) for (const u of ['/']) {
  await p.setViewportSize({ width: w, height: 900 });
  await p.goto('http://localhost:4322' + u); await p.evaluate(() => document.fonts.ready);
  const r = await p.evaluate(() => { const h = document.querySelector('#hero-title'); const lines = [...h.querySelectorAll('.line')]; const max = Math.ceil(Math.max(...lines.map(l => { const r = document.createRange(); r.selectNodeContents(l); return r.getBoundingClientRect().width; }))); return { max, box: h.clientWidth, doc: document.documentElement.scrollWidth } });
  console.log(w, u, r.max > r.box ? 'OVERFLOW' : 'ok', JSON.stringify(r));
}
await b.close();
