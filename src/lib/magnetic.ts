import { canHoverFx } from './motion';

/**
 * H1: magnetic pull (max 8px) + fill wipe from the pointer's entry side.
 * Uses per-element pointer events (cheap; only fires while hovering that element).
 */
export function initMagnetic(root: ParentNode = document) {
  root.querySelectorAll<HTMLElement>('[data-magnetic]').forEach((el) => {
    if (el.dataset.magneticBound) return;
    el.dataset.magneticBound = '1';
    const max = Number(el.dataset.magnetic || 8);
    el.addEventListener('pointerenter', (e) => {
      const r = el.getBoundingClientRect();
      el.style.setProperty('--fx', `${((e.clientX - r.left) / r.width) * 100}%`);
      el.style.setProperty('--fy', `${((e.clientY - r.top) / r.height) * 100}%`);
    });
    el.addEventListener('pointermove', (e) => {
      if (!canHoverFx()) return;
      const r = el.getBoundingClientRect();
      const dx = (e.clientX - (r.left + r.width / 2)) / (r.width / 2);
      const dy = (e.clientY - (r.top + r.height / 2)) / (r.height / 2);
      el.style.transform = `translate(${dx * max}px, ${dy * max * 0.6}px)`;
    });
    el.addEventListener('pointerleave', (e) => {
      const r = el.getBoundingClientRect();
      el.style.setProperty('--fx', `${((e.clientX - r.left) / r.width) * 100}%`);
      el.style.setProperty('--fy', `${((e.clientY - r.top) / r.height) * 100}%`);
      el.style.transform = '';
    });
  });
}
