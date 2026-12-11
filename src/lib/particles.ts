/**
 * Pulli dot engine: a Canvas 2D particle field (no library).
 * Used by the hero dot portrait, the About hover portrait, the footer name and the language dissolve.
 *
 * - Dots spring to a home position (k, damping), are pushed away from the pointer (repulsion + "brush"),
 *   and can be scattered (dissolve) or spilled in (intro).
 * - Click/tap draws a closed kolam loop around the nearest dots (Catmull-Rom), fading over 4s.
 * - Renders in a handful of batched paths (one per tone × alpha bucket). DPR capped at 2.
 * - The rAF loop runs only while something moves; it pauses off-screen and in hidden tabs.
 * - Performance guard: if frames average > 22ms over 60 frames, halve the dots once; then fall back.
 */
import { onPointer, pointer } from './pointer';
import { catmullRomCanvas, polylineLength, rng } from './curves';

export interface Dot {
  hx: number; hy: number; // home
  x: number; y: number; vx: number; vy: number;
  r: number; tone: 0 | 1;
  a: number;              // alpha 0..1
  delay: number;          // intro delay (ms)
  l: number;              // source luminance 0..1 (portraits) or 1 (text)
}

export interface FieldOptions {
  repelRadius?: number;
  repelForce?: number;
  k?: number;
  damping?: number;
  /** Colours for tone 0, tone 1, and the loop accent. Called again on theme change. */
  palette: () => { tones: [string, string]; accent: string };
  loops?: boolean;
  maxLoops?: number;
  /** Called when the guard gives up (too slow): show the static fallback. */
  onFallback?: () => void;
  /** Called once all dots first reach home after an intro. */
  onSettled?: () => void;
  /** Pointer interaction allowed (fine pointer or touch drag). */
  interactive?: boolean;
}

interface Loop { ids: number[]; born: number; len: number }

const TAU = Math.PI * 2;

export class DotField {
  readonly canvas: HTMLCanvasElement;
  private ctx: CanvasRenderingContext2D;
  private opts: Required<Omit<FieldOptions, 'onFallback' | 'onSettled'>> & Pick<FieldOptions, 'onFallback' | 'onSettled'>;
  dots: Dot[] = [];
  private w = 0; private h = 0; private dpr = 1;
  private raf = 0; private t0 = 0; private last = 0;
  private visible = true; private destroyed = false;
  private loops: Loop[] = [];
  private frameTimes: number[] = []; private degraded = 0;
  private colors = { tones: ['#fff', '#ccc'] as [string, string], accent: '#E8A317' };
  private unsub: (() => void)[] = [];
  private introDone = true; private settledFired = false;
  private rect: DOMRect | null = null;
  private scattering = false;

  constructor(canvas: HTMLCanvasElement, opts: FieldOptions) {
    this.canvas = canvas;
    const ctx = canvas.getContext('2d', { alpha: true });
    if (!ctx) throw new Error('Canvas 2D unavailable');
    this.ctx = ctx;
    this.opts = {
      repelRadius: 110, repelForce: 14, k: 0.06, damping: 0.82, loops: true, maxLoops: 3, interactive: true,
      ...opts,
    };
    this.colors = opts.palette();

    const io = new IntersectionObserver(([e]) => { this.visible = e.isIntersecting; if (this.visible) this.kick(); });
    io.observe(canvas);
    const vis = () => { if (!document.hidden) this.kick(); };
    document.addEventListener('visibilitychange', vis);
    const onTheme = () => { this.colors = this.opts.palette(); this.draw(); };
    window.addEventListener('themechange', onTheme);
    const onScroll = () => { this.rect = null; };
    window.addEventListener('scroll', onScroll, { passive: true });
    this.unsub.push(() => io.disconnect(), () => document.removeEventListener('visibilitychange', vis),
      () => window.removeEventListener('themechange', onTheme), () => window.removeEventListener('scroll', onScroll));

    if (this.opts.interactive) {
      this.unsub.push(onPointer(() => { if (this.near()) this.kick(); }));
    }
    if (this.opts.loops) {
      const click = (e: MouseEvent) => {
        const r = canvas.getBoundingClientRect();
        this.addLoop(e.clientX - r.left, e.clientY - r.top);
      };
      canvas.addEventListener('click', click);
      this.unsub.push(() => canvas.removeEventListener('click', click));
    }
  }

  /** Size the backing store to the CSS box (DPR capped at 2). */
  resize(w: number, h: number) {
    this.w = w; this.h = h; this.rect = null;
    this.dpr = Math.min(2, window.devicePixelRatio || 1);
    this.canvas.width = Math.round(w * this.dpr);
    this.canvas.height = Math.round(h * this.dpr);
    this.ctx.setTransform(this.dpr, 0, 0, this.dpr, 0, 0);
    this.draw();
  }

  get size() { return { w: this.w, h: this.h }; }

  setDots(dots: Dot[]) { this.dots = dots; this.loops = []; this.draw(); this.kick(); }

  /** Dots begin spilled in a wide band (alpha 0) and spring home, staggered from a focus point. */
  intro(focus = { x: 0.5, y: 0.36 }, duration = 1400, seed = 7) {
    const R = rng(seed);
    const fx = this.w * focus.x, fy = this.h * focus.y;
    let dmax = 1;
    for (const d of this.dots) dmax = Math.max(dmax, Math.hypot(d.hx - fx, d.hy - fy));
    for (const d of this.dots) {
      d.x = (R() * 1.6 - 0.3) * this.w;
      d.y = this.h * (0.55 + (R() - 0.5) * 0.5) + (R() - 0.5) * 40;
      d.vx = (R() - 0.5) * 6; d.vy = (R() - 0.5) * 6;
      d.a = 0;
      d.delay = (Math.hypot(d.hx - fx, d.hy - fy) / dmax) * duration * 0.45 + R() * 120;
    }
    this.introDone = false; this.settledFired = false;
    this.t0 = performance.now();
    this.kick();
  }

  /** Blow the dots outward and fade them (language dissolve). Resolves when done. */
  scatter(duration = 650): Promise<void> {
    const cx = this.w / 2, cy = this.h / 2;
    const R = rng(3);
    for (const d of this.dots) {
      const ang = Math.atan2(d.y - cy, d.x - cx) + (R() - 0.5) * 1.2;
      const sp = 4 + R() * 9;
      d.vx = Math.cos(ang) * sp; d.vy = Math.sin(ang) * sp - 2;
    }
    this.scattering = true;
    this.t0 = performance.now();
    this.kick();
    return new Promise((res) => setTimeout(res, duration));
  }

  /** Kolam loop around the 6–12 nearest dots to (x, y). Max 3 at once. */
  addLoop(x: number, y: number) {
    if (!this.dots.length) return;
    const count = 6 + Math.floor(Math.random() * 7);
    const ids = this.dots
      .map((d, i) => ({ i, d2: (d.x - x) ** 2 + (d.y - y) ** 2 }))
      .sort((a, b) => a.d2 - b.d2)
      .filter((_, k) => k % 3 === 0) // spread the picks a little so the loop isn't a tiny knot
      .slice(0, count)
      .map((o) => o.i);
    const pts = this.loopPoints(ids);
    this.loops.push({ ids, born: performance.now(), len: polylineLength(pts, true) * 1.15 });
    if (this.loops.length > this.opts.maxLoops) this.loops.shift();
    this.kick();
  }

  destroy() {
    this.destroyed = true;
    cancelAnimationFrame(this.raf);
    this.unsub.forEach((f) => f());
  }

  /* ───────── internals ───────── */

  private kick() {
    if (this.destroyed || this.raf || !this.visible || document.hidden) return;
    this.last = performance.now();
    this.raf = requestAnimationFrame(this.tick);
  }

  private near(): boolean {
    const p = pointer();
    if (!p.inside) return false;
    const r = (this.rect ??= this.canvas.getBoundingClientRect());
    const R = this.opts.repelRadius;
    return p.x > r.left - R && p.x < r.right + R && p.y > r.top - R && p.y < r.bottom + R;
  }

  private loopPoints(ids: number[]) {
    let cx = 0, cy = 0;
    const ps = ids.map((i) => this.dots[i]).filter(Boolean);
    ps.forEach((d) => { cx += d.x; cy += d.y; });
    cx /= ps.length || 1; cy /= ps.length || 1;
    const off = 10;
    return ps
      .map((d) => {
        const a = Math.atan2(d.y - cy, d.x - cx), dist = Math.hypot(d.x - cx, d.y - cy);
        return { a, x: cx + Math.cos(a) * (dist + off + d.r), y: cy + Math.sin(a) * (dist + off + d.r) };
      })
      .sort((p, q) => p.a - q.a);
  }

  private tick = (now: number) => {
    this.raf = 0;
    if (this.destroyed) return;
    const dtMs = Math.min(64, now - this.last);
    this.last = now;
    const dt = dtMs / 16.667;
    const el = now - this.t0;

    const { k, damping, repelRadius: R, repelForce } = this.opts;
    const p = pointer();
    const rect = (this.rect ??= this.canvas.getBoundingClientRect());
    const px = p.x - rect.left, py = p.y - rect.top;
    const usePointer = this.opts.interactive && p.inside && !this.scattering;
    // clamp the brush so a teleporting pointer (first move, touch jump) can't fling dots
    const bvx = Math.max(-24, Math.min(24, p.vx)), bvy = Math.max(-24, Math.min(24, p.vy));
    const damp = Math.pow(damping, dt);
    let moving = false;

    for (const d of this.dots) {
      if (this.scattering) {
        d.vy += 0.25 * dt;
        d.x += d.vx * dt; d.y += d.vy * dt;
        d.a = Math.max(0, 1 - el / 600);
        moving = true;
        continue;
      }
      if (!this.introDone) {
        if (el < d.delay) { moving = true; continue; }
        d.a = Math.min(1, d.a + 0.06 * dt);
      }
      let ax = (d.hx - d.x) * k, ay = (d.hy - d.y) * k;
      if (usePointer) {
        const dx = d.x - px, dy = d.y - py;
        const d2 = dx * dx + dy * dy;
        if (d2 < R * R && d2 > 0.01) {
          const dist = Math.sqrt(d2);
          const f = (1 - dist / R) ** 2 * repelForce * 0.12;
          ax += (dx / dist) * f + bvx * (1 - dist / R) * 0.05;
          ay += (dy / dist) * f + bvy * (1 - dist / R) * 0.05;
        }
      }
      d.vx = (d.vx + ax * dt) * damp;
      d.vy = (d.vy + ay * dt) * damp;
      d.x += d.vx * dt; d.y += d.vy * dt;
      if (!moving && (Math.abs(d.vx) > 0.01 || Math.abs(d.vy) > 0.01 || Math.abs(d.hx - d.x) > 0.15 || Math.abs(d.hy - d.y) > 0.15 || d.a < 1)) moving = true;
    }

    if (!this.introDone && !moving) this.introDone = true;
    if (this.introDone && !this.settledFired) { this.settledFired = true; this.opts.onSettled?.(); }
    this.loops = this.loops.filter((l) => now - l.born < 4000);

    this.draw(now);
    this.guard(dtMs);

    if (moving || this.loops.length || (usePointer && this.near())) {
      if (this.visible && !document.hidden) this.raf = requestAnimationFrame(this.tick);
    }
  };

  private guard(dtMs: number) {
    if (this.degraded > 1) return;
    this.frameTimes.push(dtMs);
    if (this.frameTimes.length < 60) return;
    const avg = this.frameTimes.reduce((a, b) => a + b, 0) / this.frameTimes.length;
    this.frameTimes = [];
    if (avg <= 22) return;
    this.degraded++;
    if (this.degraded === 1) {
      this.dots = this.dots.filter((_, i) => i % 2 === 0);
      this.dots.forEach((d) => (d.r *= 1.25));
    } else {
      this.destroy();
      this.opts.onFallback?.();
    }
  }

  draw(now = performance.now()) {
    const ctx = this.ctx;
    ctx.clearRect(0, 0, this.w, this.h);
    // Batch by tone and alpha bucket (0.25 steps): at most 8 fills per frame.
    for (const tone of [0, 1] as const) {
      for (let b = 1; b <= 4; b++) {
        const lo = (b - 1) / 4, hi = b / 4;
        ctx.beginPath();
        let any = false;
        for (const d of this.dots) {
          if (d.tone !== tone || d.a <= lo || d.a > hi + 1e-6) continue;
          ctx.moveTo(d.x + d.r, d.y);
          ctx.arc(d.x, d.y, d.r, 0, TAU);
          any = true;
        }
        if (any) { ctx.globalAlpha = hi; ctx.fillStyle = this.colors.tones[tone]; ctx.fill(); }
      }
    }
    ctx.globalAlpha = 1;

    // Kolam loops
    for (const l of this.loops) {
      const age = now - l.born;
      const pts = this.loopPoints(l.ids);
      const drawn = Math.min(1, age / 700);
      const fade = age < 2400 ? 1 : Math.max(0, 1 - (age - 2400) / 1600);
      ctx.save();
      ctx.lineCap = 'round'; ctx.lineJoin = 'round';
      ctx.strokeStyle = this.colors.accent;
      ctx.setLineDash([l.len * drawn, l.len]);
      ctx.beginPath(); catmullRomCanvas(ctx, pts, true);
      ctx.globalAlpha = 0.22 * fade; ctx.lineWidth = 6; ctx.stroke();
      ctx.globalAlpha = fade; ctx.lineWidth = 1.8; ctx.stroke();
      ctx.restore();
      // the loop's dots glow
      ctx.globalAlpha = fade;
      ctx.fillStyle = this.colors.accent;
      ctx.beginPath();
      for (const i of l.ids) { const d = this.dots[i]; if (d) { ctx.moveTo(d.x + d.r + 0.6, d.y); ctx.arc(d.x, d.y, d.r + 0.6, 0, TAU); } }
      ctx.fill();
      ctx.globalAlpha = 1;
    }
  }
}

/* ───────────────────────── Sampling ───────────────────────── */

export interface PortraitSampleOpts {
  w: number; h: number;
  pitch: number;
  /** 'light' = bright areas get big dots (dark theme); 'dark' = dark areas get big dots (light theme). */
  ink: 'light' | 'dark';
  rMin?: number;
  maxDots?: number;
}

/** Sample a dot map (grey = luminance, alpha = subject) on a hex grid. */
export function samplePortrait(map: CanvasImageSource, o: PortraitSampleOpts): Dot[] {
  let pitch = o.pitch;
  const make = () => {
    const cols = Math.ceil(o.w / pitch) + 1, rows = Math.ceil(o.h / (pitch * 0.866)) + 1;
    const c = document.createElement('canvas');
    c.width = cols * 2; c.height = rows * 2; // 2× supersample then read at sample centres
    const cx = c.getContext('2d', { willReadFrequently: true })!;
    cx.imageSmoothingQuality = 'high';
    cx.drawImage(map, 0, 0, c.width, c.height); // canvas c represents exactly o.w × o.h
    const data = cx.getImageData(0, 0, c.width, c.height).data;
    const out: Dot[] = [];
    const rMax = pitch * 0.48, rMin = o.rMin ?? 0.5;
    for (let j = 0; j < rows; j++) {
      const y = j * pitch * 0.866;
      if (y > o.h) break;
      const shift = j % 2 ? pitch / 2 : 0;
      for (let i = 0; i < cols; i++) {
        const x = i * pitch + shift;
        if (x > o.w) break;
        const sx = Math.min(c.width - 1, Math.round((x / o.w) * c.width));
        const sy = Math.min(c.height - 1, Math.round((y / o.h) * c.height));
        const idx = (sy * c.width + sx) * 4;
        const alpha = data[idx + 3] / 255;
        if (alpha < 0.5) continue;
        const l = data[idx] / 255;
        out.push(dotFrom(x, y, l, o.ink, rMin, rMax));
      }
    }
    return out;
  };
  let dots = make();
  if (o.maxDots && dots.length > o.maxDots) {
    pitch *= Math.sqrt(dots.length / o.maxDots) * 1.02;
    dots = make();
  }
  return dots;
}

const radius = (l: number, ink: 'light' | 'dark', rMin: number, rMax: number) =>
  ink === 'light' ? rMin + (rMax - rMin) * Math.pow(l, 0.8) : rMin + (rMax * 0.8 - rMin) * Math.pow(1 - l, 1.25);

function dotFrom(x: number, y: number, l: number, ink: 'light' | 'dark', rMin: number, rMax: number): Dot {
  const v = ink === 'light' ? l : 1 - l;
  return { hx: x, hy: y, x, y, vx: 0, vy: 0, r: radius(l, ink, rMin, rMax), tone: v > 0.5 ? 0 : 1, a: 1, delay: 0, l };
}

/** Re-ink existing dots for a theme change without resampling. */
export function reink(dots: Dot[], ink: 'light' | 'dark', pitch: number, rMin = 0.5) {
  const rMax = pitch * 0.48;
  for (const d of dots) {
    const v = ink === 'light' ? d.l : 1 - d.l;
    d.r = radius(d.l, ink, rMin, rMax);
    d.tone = v > 0.5 ? 0 : 1;
  }
}

/** Sample rendered text into dots (footer name, language dissolve). */
export function sampleText(
  text: string,
  o: { w: number; h: number; font: string; pitch: number; r?: number; align?: CanvasTextAlign; baseline?: number; x?: number },
): Dot[] {
  const c = document.createElement('canvas');
  c.width = Math.max(1, Math.round(o.w)); c.height = Math.max(1, Math.round(o.h));
  const cx = c.getContext('2d', { willReadFrequently: true })!;
  cx.font = o.font;
  cx.textAlign = o.align ?? 'left';
  cx.textBaseline = 'alphabetic';
  cx.fillStyle = '#fff';
  cx.fillText(text, o.x ?? (o.align === 'center' ? c.width / 2 : 0), o.baseline ?? c.height * 0.8);
  const data = cx.getImageData(0, 0, c.width, c.height).data;
  const out: Dot[] = [];
  const r = o.r ?? o.pitch * 0.36;
  for (let y = 0; y < c.height; y += o.pitch) {
    for (let x = 0; x < c.width; x += o.pitch) {
      if (data[((y | 0) * c.width + (x | 0)) * 4 + 3] > 128) out.push({ hx: x, hy: y, x, y, vx: 0, vy: 0, r, tone: 0, a: 1, delay: 0, l: 1 });
    }
  }
  return out;
}

/** Read a CSS custom property from :root. */
export const cssVar = (name: string) => getComputedStyle(document.documentElement).getPropertyValue(name).trim();
