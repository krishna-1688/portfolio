import { canHoverFx } from './motion';

/**
 * H5: as the pointer passes over a headline, nearby words lift 2px and tint turmeric,
 * then settle (a wave with a 40ms stagger). Words are `.wi` spans inside `[data-hover-words]`.
 */
export function initHoverWords(root: ParentNode = document) {
  if (!canHoverFx()) return;
  root.querySelectorAll<HTMLElement>('[data-hover-words]').forEach((el) => {
    if (el.dataset.hoverBound) return;
    el.dataset.hoverBound = '1';
    const words = [...el.querySelectorAll<HTMLElement>('.wi')];
    const timers = new Map<HTMLElement, number>();
    let rects: DOMRect[] = [];
    let last = -1;
    el.addEventListener('pointerenter', () => { rects = words.map((w) => w.getBoundingClientRect()); });
    el.addEventListener('pointermove', (e) => {
      let best = -1, bd = Infinity;
      rects.forEach((r, i) => {
        const dx = Math.max(r.left - e.clientX, 0, e.clientX - r.right);
        const dy = Math.max(r.top - e.clientY, 0, e.clientY - r.bottom);
        const d = dx * dx + dy * dy;
        if (d < bd) { bd = d; best = i; }
      });
      if (best === last || best < 0) return;
      last = best;
      for (let j = Math.max(0, best - 1); j <= Math.min(words.length - 1, best + 1); j++) {
        const w = words[j];
        const delay = Math.abs(j - best) * 40;
        w.style.transitionDelay = `${delay}ms`;
        w.classList.add('is-lift');
        if (j !== best) w.classList.add('is-lift-soft'); else w.classList.remove('is-lift-soft');
        clearTimeout(timers.get(w));
        timers.set(w, window.setTimeout(() => { w.style.transitionDelay = '0ms'; w.classList.remove('is-lift', 'is-lift-soft'); }, 460 + delay));
      }
    });
    el.addEventListener('pointerleave', () => { last = -1; });
  });
}
