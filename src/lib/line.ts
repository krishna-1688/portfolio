/**
 * The one line (spec 8.2): a single SVG path over the home page, built from anchors measured in the DOM.
 * - Runs in the side gutters (never over body text), crosses the page only in the empty gap above a section,
 *   curls into a small kolam loop beside each section label, starts behind the hero portrait, and ends at the
 *   contact kolam's open end ([data-line-end]).
 * - Drawn with stroke-dashoffset: the tip follows the reader (≈62% down the viewport), with a turmeric head dot.
 * - Brightens within 120px of the pointer (SVG mask that follows the pointer).
 * - Reduced motion: drawn complete, no head, no glow.
 */
import { catmullRomPath, catmullRomSamples, type Pt } from './curves';
import { onPointer } from './pointer';
import { reducedMotion, canHoverFx } from './motion';

export function initLine(svg: SVGSVGElement) {
  const host = svg.parentElement as HTMLElement; // <main>, position: relative
  const base = svg.querySelector<SVGPathElement>('.ln-base')!;
  const glow = svg.querySelector<SVGPathElement>('.ln-glow')!;
  const head = svg.querySelector<SVGCircleElement>('.ln-head')!;
  const maskDot = svg.querySelector<SVGCircleElement>('.ln-mask-dot');
  const still = reducedMotion();

  let total = 0, cur = 0, target = 0, raf = 0;
  // Lookup built from the curve maths (not getPointAtLength, which is very slow on a path this long).
  let lLen: number[] = [], lX: number[] = [], lY: number[] = [], lMax: number[] = [];

  const docTop = (el: Element) => el.getBoundingClientRect().top - host.getBoundingClientRect().top;
  const docLeft = (el: Element) => el.getBoundingClientRect().left - host.getBoundingClientRect().left;

  function build() {
    const W = host.clientWidth;
    const H = host.scrollHeight;
    svg.setAttribute('viewBox', `0 0 ${W} ${H}`);
    svg.style.height = `${H}px`;

    const wrap = host.querySelector('.wrap');
    const padL = wrap ? parseFloat(getComputedStyle(wrap).paddingLeft) + docLeft(wrap) : 24;
    const gutter = Math.max(8, padL);
    const gx = (side: 'l' | 'r') => (side === 'l' ? gutter * 0.5 : W - gutter * 0.5);
    const loopR = Math.max(5, Math.min(15, gutter * 0.25));
    const pulli: Pt[] = [];

    const pts: Pt[] = [];
    let side: 'l' | 'r' = 'r';

    // Start: behind the hero portrait, then out to the right gutter.
    const portrait = host.querySelector('[data-portrait]');
    if (portrait) {
      const t = docTop(portrait), l = docLeft(portrait);
      const w = (portrait as HTMLElement).offsetWidth, h = (portrait as HTMLElement).offsetHeight;
      pts.push({ x: l + w * 0.78, y: t + 26 }, { x: l + w * 0.38, y: t + h * 0.42 }, { x: l + w * 0.7, y: t + h * 0.86 });
      pts.push({ x: gx('r'), y: t + h + 70 });
    } else pts.push({ x: gx('r'), y: 40 });

    // Stops: section labels in DOM order (skip those inside sticky stages, whose position moves).
    const stops = [...host.querySelectorAll<HTMLElement>('[data-line-loop]')].filter(
      (el) => el.offsetParent !== null && !el.closest('.ws-sticky, [data-line-skip]'),
    );
    for (const el of stops) {
      const ly = docTop(el) + el.offsetHeight / 2;
      const last = pts[pts.length - 1];
      if (ly < last.y + 120) continue;
      const nextSide: 'l' | 'r' = side === 'r' ? 'l' : 'r';
      // cross in the empty band above the label
      const r = loopR;
      const yc = ly - r * 3.4 - 70;
      // two points on the gutter just above the crossing keep the Catmull-Rom tangents local
      // (a far-away previous point would otherwise bow the crossing down through the text)
      pts.push({ x: gx(side), y: Math.max(last.y + 30, yc - 150) });
      pts.push({ x: gx(side), y: Math.max(last.y + 60, yc - 70) });
      pts.push({ x: W * 0.5, y: yc });
      side = nextSide;
      // a kolam ring around a pulli (dot) beside the label: the line runs down, circles the dot once, runs on
      const x = gx(side), dir = side === 'l' ? 1 : -1;
      const lx = x - dir * r; // the straight run sits on the outer side of the ring, tangent to it
      pts.push({ x: lx, y: ly - r * 3.4 });
      const a0 = dir === 1 ? Math.PI : 0;
      for (let k = 0; k <= 12; k++) {
        const a = a0 + (dir === 1 ? -1 : 1) * (k / 12) * Math.PI * 2;
        pts.push({ x: x + Math.cos(a) * r, y: ly + Math.sin(a) * r });
      }
      pts.push({ x: lx, y: ly + r * 3.4 });
      pulli.push({ x, y: ly });
    }

    // Wrap behind solid cards ([data-line-wrap]) when they are not sticky.
    // (Added by the work section; cards have opaque backgrounds, so the line may pass behind them.)

    // End: the contact kolam's open end, approached from the current gutter.
    const end = host.querySelector<HTMLElement>('[data-line-end]');
    if (end) {
      const ey = docTop(end) + end.offsetHeight * Number(end.dataset.lineEndY ?? 0.5);
      const ex = docLeft(end) + end.offsetWidth * Number(end.dataset.lineEndX ?? 0.5);
      const last = pts[pts.length - 1];
      if (ey > last.y) {
        pts.push({ x: gx(side), y: ey - 200 });
        pts.push({ x: gx(side), y: ey - 120 });
        pts.push({ x: ex, y: ey });
      }
    }

    // Keep everything inside the host.
    for (const p of pts) { p.x = Math.max(2, Math.min(W - 2, p.x)); p.y = Math.max(2, Math.min(H - 2, p.y)); }
    const d = catmullRomPath(pts, false, 0.5);
    base.setAttribute('d', d);
    glow.setAttribute('d', d);
    const dotsG = svg.querySelector('.ln-dots');
    if (dotsG) dotsG.innerHTML = pulli.map((p) => `<circle cx="${p.x.toFixed(1)}" cy="${p.y.toFixed(1)}" r="2.2"/>`).join('');
    total = base.getTotalLength();
    base.style.strokeDasharray = glow.style.strokeDasharray = `${total} ${total}`;

    // Lookup: path length -> point and (monotonic max) document y, so loops don't make the tip jump back.
    const samples = catmullRomSamples(pts, false, 0.5, 10);
    lLen = [0]; lX = [samples[0].x]; lY = [samples[0].y]; lMax = [samples[0].y];
    let acc = 0;
    for (let i = 1; i < samples.length; i++) {
      acc += Math.hypot(samples[i].x - samples[i - 1].x, samples[i].y - samples[i - 1].y);
      lLen.push(acc); lX.push(samples[i].x); lY.push(samples[i].y); lMax.push(Math.max(lMax[i - 1], samples[i].y));
    }
    const k = acc > 0 ? total / acc : 1; // match the browser's own length so the dash offsets line up
    for (let i = 0; i < lLen.length; i++) lLen[i] *= k;
    if (still) { cur = target = total; render(); return; }
    measure();
    cur = target;
    render();
  }

  function lenForY(y: number) {
    const hi0 = lLen.length - 1;
    if (hi0 < 0) return 0;
    if (y <= lMax[0]) return 0;
    if (y >= lMax[hi0]) return total;
    let lo = 0, hi = hi0;
    while (lo < hi) { const m = (lo + hi) >> 1; if (lMax[m] < y) lo = m + 1; else hi = m; }
    return lLen[lo];
  }

  /** Point at a path length, from the lookup (binary search + lerp). */
  function pointAt(len: number): Pt {
    let lo = 0, hi = lLen.length - 1;
    while (lo < hi) { const m = (lo + hi) >> 1; if (lLen[m] < len) lo = m + 1; else hi = m; }
    const i = Math.max(1, lo), span = lLen[i] - lLen[i - 1] || 1, f = Math.min(1, Math.max(0, (len - lLen[i - 1]) / span));
    return { x: lX[i - 1] + (lX[i] - lX[i - 1]) * f, y: lY[i - 1] + (lY[i] - lY[i - 1]) * f };
  }

  function measure() {
    const hostTop = host.getBoundingClientRect().top;
    target = lenForY(-hostTop + innerHeight * 0.62);
  }

  function render() {
    const off = Math.max(0, total - cur);
    base.style.strokeDashoffset = glow.style.strokeDashoffset = String(off);
    if (still || cur <= 1) { head.style.opacity = '0'; return; }
    const p = pointAt(Math.min(total, cur));
    head.setAttribute('cx', String(p.x));
    head.setAttribute('cy', String(p.y));
    head.style.opacity = cur >= total - 1 ? '0' : '1';
  }

  function loop() {
    raf = 0;
    const diff = target - cur;
    cur += diff * 0.16;
    if (Math.abs(diff) < 0.5) cur = target;
    render();
    if (cur !== target) raf = requestAnimationFrame(loop);
  }

  let to = 0;
  const rebuild = () => { clearTimeout(to); to = window.setTimeout(build, 150); };
  build();
  document.fonts?.ready.then(rebuild);
  window.addEventListener('load', rebuild);
  window.addEventListener('line:rebuild', rebuild);
  let lastW = innerWidth;
  window.addEventListener('resize', () => { if (innerWidth !== lastW) { lastW = innerWidth; rebuild(); } });
  if ('ResizeObserver' in window) {
    let lastH = host.scrollHeight;
    new ResizeObserver(() => { if (Math.abs(host.scrollHeight - lastH) > 40) { lastH = host.scrollHeight; rebuild(); } }).observe(host);
  }

  if (!still) {
    window.addEventListener('scroll', () => { measure(); if (!raf) raf = requestAnimationFrame(loop); }, { passive: true });
  }

  // H13: brighten near the pointer
  if (!still && canHoverFx() && maskDot) {
    svg.classList.add('has-glow');
    onPointer((p) => {
      const r = host.getBoundingClientRect();
      maskDot.setAttribute('cx', String(p.x - r.left));
      maskDot.setAttribute('cy', String(p.y - r.top));
    });
  }

  return { rebuild, get total() { return total; } };
}
