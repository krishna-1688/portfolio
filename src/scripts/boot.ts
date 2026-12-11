/**
 * Runs on every page (native cross-document navigation = a fresh document each time,
 * so there are no listeners or rAF loops to leak between pages).
 */
import { initSmoothScroll, bindAnchorLinks, initReveals, canHoverFx, reducedMotion, scrollToTarget } from '../lib/motion';
import { initMagnetic } from '../lib/magnetic';
import { onPointer } from '../lib/pointer';

/* Theme toggle (H16): circular reveal from the toggle via the View Transitions API, crossfade fallback. */
function applyTheme(t: 'light' | 'dark') {
  const html = document.documentElement;
  html.dataset.theme = t;
  try { localStorage.setItem('theme', t); } catch { /* private mode */ }
  document.querySelectorAll<HTMLButtonElement>('[data-theme-toggle]').forEach((b) => {
    b.setAttribute('aria-label', t === 'dark' ? b.dataset.labelLight! : b.dataset.labelDark!);
  });
  document.querySelector('meta[name="theme-color"]')?.setAttribute('content', getComputedStyle(html).getPropertyValue('--ground').trim());
  window.dispatchEvent(new CustomEvent('themechange', { detail: t }));
}
document.querySelectorAll<HTMLButtonElement>('[data-theme-toggle]').forEach((btn) => {
  btn.addEventListener('click', () => {
    const next = document.documentElement.dataset.theme === 'light' ? 'dark' : 'light';
    const doc = document as Document & { startViewTransition?: (cb: () => void) => { ready: Promise<void> } };
    if (!doc.startViewTransition || reducedMotion()) return applyTheme(next);
    const r = btn.getBoundingClientRect();
    const cx = r.left + r.width / 2, cy = r.top + r.height / 2;
    const radius = Math.hypot(Math.max(cx, innerWidth - cx), Math.max(cy, innerHeight - cy));
    document.documentElement.classList.add('theme-vt');
    const vt = doc.startViewTransition(() => applyTheme(next));
    vt.ready.then(() => {
      const anim = document.documentElement.animate(
        { clipPath: [`circle(0px at ${cx}px ${cy}px)`, `circle(${radius}px at ${cx}px ${cy}px)`] },
        { duration: 620, easing: 'cubic-bezier(0.2, 0.7, 0.2, 1)', pseudoElement: '::view-transition-new(root)' },
      );
      anim.finished.finally(() => document.documentElement.classList.remove('theme-vt'));
    }).catch(() => document.documentElement.classList.remove('theme-vt'));
  });
});
// Sync labels with the theme set by the inline head script
applyTheme((document.documentElement.dataset.theme as 'light' | 'dark') || 'dark');

/* Smooth scroll + anchors */
initSmoothScroll().then(() => {
  if (location.hash) requestAnimationFrame(() => scrollToTarget(location.hash, { immediate: true }));
}).catch(() => { /* content still works with native scroll */ });
bindAnchorLinks();
document.querySelectorAll<HTMLAnchorElement>('[data-back-to-top]').forEach((a) =>
  a.addEventListener('click', (e) => { e.preventDefault(); scrollToTarget(document.body); document.querySelector<HTMLElement>('.skip-link')?.focus({ preventScroll: true }); }),
);

/* Reveals + magnetic buttons */
initReveals();
initMagnetic();

/* H12: dot grid brightens near the pointer (CSS mask driven by --mx/--my) */
if (canHoverFx()) {
  const html = document.documentElement;
  onPointer((p) => {
    html.style.setProperty('--mx', p.inside ? `${p.x}px` : '-999px');
    html.style.setProperty('--my', p.inside ? `${p.y}px` : '-999px');
  });
}
