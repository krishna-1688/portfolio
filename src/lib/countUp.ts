import { reducedMotion } from './motion';

/** Numbers count up once when first seen. The final value is in the HTML (no-JS and reduced motion keep it). */
export function initCountUps(root: ParentNode = document) {
  if (reducedMotion() || !('IntersectionObserver' in window)) return;
  const els = [...root.querySelectorAll<HTMLElement>('[data-count]')];
  const io = new IntersectionObserver((entries) => {
    entries.forEach((e) => {
      if (!e.isIntersecting) return;
      io.unobserve(e.target);
      run(e.target as HTMLElement);
    });
  }, { threshold: 0.6 });
  els.forEach((el) => {
    // only reset numbers that are not already on screen (avoid a visible flash to 0)
    const r = el.getBoundingClientRect();
    if (r.top < innerHeight && r.bottom > 0) return;
    el.textContent = el.dataset.from ?? '0';
    io.observe(el);
  });
}

function run(el: HTMLElement) {
  const to = Number(el.dataset.count), from = Number(el.dataset.from ?? 0);
  const dur = Math.min(1600, 700 + to * 4);
  const t0 = performance.now();
  const step = (now: number) => {
    const t = Math.min(1, (now - t0) / dur);
    const e = 1 - Math.pow(1 - t, 4);
    el.textContent = String(Math.round(from + (to - from) * e));
    if (t < 1) requestAnimationFrame(step);
  };
  requestAnimationFrame(step);
}
