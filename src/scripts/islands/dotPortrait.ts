import { DotField, samplePortrait, reink, cssVar, type Dot } from '../../lib/particles';
import { reducedMotion, finePointer } from '../../lib/motion';

interface MountOpts {
  frame: HTMLElement;          // the 3:4 frame that holds the <img>
  mapUrl: string;              // /dots/*.png (grey = luminance, alpha = subject)
  intro?: boolean;             // spill-in intro (hero) or appear in place
  interactive?: boolean;
  loops?: boolean;
  onReady?: (field: DotField) => void;
  onFallback?: () => void;
}

const ink = () => (document.documentElement.dataset.theme === 'light' ? 'dark' : 'light') as 'light' | 'dark';
const palette = () => ({ tones: [cssVar('--chalk'), cssVar('--chalk-2')] as [string, string], accent: cssVar('--turmeric') });

/** Spec 8.1 pitches (6/7/8), refined so the count lands near (but under) the cap for the frame size. */
function pitchFor(w: number, h: number) {
  const vw = window.innerWidth;
  const spec = vw >= 1024 ? 6 : vw >= 640 ? 7 : 8;
  const cap = vw >= 1024 ? 7000 : vw >= 640 ? 4000 : 1900;
  const subject = w * h * 0.56;
  const ideal = Math.sqrt(subject / (0.866 * cap * 0.88));
  return { pitch: Math.max(4, Math.min(spec, ideal)), cap };
}

export async function mountDotPortrait(o: MountOpts): Promise<DotField | null> {
  if (reducedMotion()) return null;
  const canvas = document.createElement('canvas');
  canvas.className = 'dots-canvas';
  canvas.setAttribute('aria-hidden', 'true');
  if (!canvas.getContext) return null;

  const map = new Image();
  map.decoding = 'async';
  map.src = o.mapUrl;
  try { await map.decode(); } catch { return null; }

  o.frame.appendChild(canvas);
  let field: DotField;
  try {
    field = new DotField(canvas, {
      palette,
      interactive: o.interactive !== false,
      loops: o.loops !== false,
      repelRadius: window.innerWidth < 640 ? 80 : 110,
      onFallback: () => { o.frame.classList.remove('dots-on'); canvas.remove(); o.onFallback?.(); },
    });
  } catch { canvas.remove(); return null; }

  let pitch = 6;
  const build = (withIntro: boolean) => {
    const r = o.frame.getBoundingClientRect();
    const w = Math.round(r.width), h = Math.round(r.height);
    if (!w || !h) return;
    const p = pitchFor(w, h);
    pitch = p.pitch;
    field.resize(w, h);
    const dots: Dot[] = samplePortrait(map, { w, h, pitch, ink: ink(), maxDots: p.cap, rMin: 0.55 });
    field.setDots(dots);
    if (withIntro) field.intro({ x: 0.5, y: 0.34 }, 1400);
  };
  build(o.intro !== false);
  o.frame.classList.add('dots-on');
  o.frame.dataset.dotCount = String(field.dots.length);

  // Theme: re-ink (big dots follow the bright areas on dark ground, dark areas on light ground).
  window.addEventListener('themechange', () => { reink(field.dots, ink(), pitch, 0.55); field.draw(); });
  // Resize (debounced): resample in place.
  let to = 0, lastW = o.frame.clientWidth;
  new ResizeObserver(() => {
    if (Math.abs(o.frame.clientWidth - lastW) < 2) return;
    lastW = o.frame.clientWidth;
    clearTimeout(to); to = window.setTimeout(() => build(false), 180);
  }).observe(o.frame);

  o.onReady?.(field);
  return field;
}

export const isTouchOnly = () => !finePointer();
