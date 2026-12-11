/** Capability checks + shared GSAP/Lenis setup. Everything degrades: if this file fails, content still reads. */
export const mq = (q: string) => typeof window !== 'undefined' && window.matchMedia(q).matches;
export const reducedMotion = () => mq('(prefers-reduced-motion: reduce)');
export const finePointer = () => mq('(hover: hover) and (pointer: fine)');
export const canHoverFx = () => finePointer() && !reducedMotion();

/** Subscribe to reduced-motion changes (user flips the OS setting mid-visit). */
export function onReducedMotionChange(fn: (reduced: boolean) => void) {
  const m = window.matchMedia('(prefers-reduced-motion: reduce)');
  const h = () => fn(m.matches);
  m.addEventListener('change', h);
  return () => m.removeEventListener('change', h);
}

type Lenis = import('lenis').default;
let lenis: Lenis | null = null;
let gsapReady: Promise<{ gsap: typeof import('gsap').gsap; ScrollTrigger: typeof import('gsap/ScrollTrigger').ScrollTrigger }> | null = null;

/** Lazily load GSAP + ScrollTrigger once and share them. */
export function loadGsap() {
  gsapReady ??= Promise.all([import('gsap'), import('gsap/ScrollTrigger')]).then(([g, st]) => {
    g.gsap.registerPlugin(st.ScrollTrigger);
    g.gsap.defaults({ ease: 'power3.out', duration: 0.8 });
    return { gsap: g.gsap, ScrollTrigger: st.ScrollTrigger };
  });
  return gsapReady;
}

export const getLenis = () => lenis;

/** Smooth scroll synced to ScrollTrigger. Skipped for reduced motion and touch-only devices. */
export async function initSmoothScroll() {
  if (reducedMotion() || lenis) return;
  const [{ default: Lenis }, { gsap, ScrollTrigger }] = await Promise.all([import('lenis'), loadGsap()]);
  lenis = new Lenis({
    duration: 1.1,
    easing: (t: number) => 1 - Math.pow(1 - t, 3.2),
    smoothWheel: true,
    prevent: (node: HTMLElement) => !!node.closest('[data-lenis-prevent], dialog, .mobile-menu, textarea'),
  });
  lenis.on('scroll', ScrollTrigger.update);
  gsap.ticker.add((time) => lenis?.raf(time * 1000));
  gsap.ticker.lagSmoothing(0);
  document.documentElement.classList.add('has-lenis');

  onReducedMotionChange((r) => { if (r) { lenis?.destroy(); lenis = null; } });
}

/** Scroll to an element or hash, accounting for the fixed header. */
export function scrollToTarget(target: string | HTMLElement, opts: { immediate?: boolean } = {}) {
  const el = typeof target === 'string' ? document.querySelector<HTMLElement>(target) : target;
  if (!el) return false;
  const offset = -(parseFloat(getComputedStyle(document.documentElement).getPropertyValue('--header-h')) || 76) - 8;
  if (lenis) lenis.scrollTo(el, { offset, immediate: opts.immediate });
  else window.scrollTo({ top: el.getBoundingClientRect().top + window.scrollY + offset, behavior: reducedMotion() || opts.immediate ? 'auto' : 'smooth' });
  return true;
}

/** Intercept same-page hash links so they use Lenis with the header offset. */
export function bindAnchorLinks() {
  document.addEventListener('click', (e) => {
    const a = (e.target as HTMLElement).closest<HTMLAnchorElement>('a[href*="#"]');
    if (!a || e.defaultPrevented || e.metaKey || e.ctrlKey || e.shiftKey || e.button !== 0) return;
    const url = new URL(a.href, location.href);
    if (url.pathname.replace(/\/$/, '') !== location.pathname.replace(/\/$/, '') || !url.hash) return;
    const el = document.getElementById(decodeURIComponent(url.hash.slice(1)));
    if (!el) return;
    e.preventDefault();
    scrollToTarget(el);
    history.pushState(null, '', url.hash);
    // move focus for keyboard and screen-reader users
    if (!el.hasAttribute('tabindex')) el.setAttribute('tabindex', '-1');
    el.focus({ preventScroll: true });
  });
}

/** Simple reveal on enter (opacity/translate via CSS class). */
export function initReveals(root: ParentNode = document) {
  const els = root.querySelectorAll<HTMLElement>('[data-reveal]:not(.is-in), [data-split]:not(.is-in)');
  if (!('IntersectionObserver' in window)) { els.forEach((el) => el.classList.add('is-in')); return; }
  const io = new IntersectionObserver((entries) => {
    entries.forEach((en) => {
      if (!en.isIntersecting) return;
      const el = en.target as HTMLElement;
      el.style.transitionDelay = `${Number(el.dataset.revealDelay ?? 0)}ms`;
      el.classList.add('is-in');
      io.unobserve(el);
    });
  }, { rootMargin: '0px 0px -8% 0px' });
  els.forEach((el) => io.observe(el));
}
