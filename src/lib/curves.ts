export type Pt = { x: number; y: number };

/** Catmull-Rom (centripetal-ish via tension) → cubic Bézier SVG path. */
export function catmullRomPath(pts: Pt[], closed = false, tension = 0.5): string {
  if (pts.length < 2) return '';
  const n = pts.length;
  const get = (i: number) => (closed ? pts[(i + n) % n] : pts[Math.max(0, Math.min(n - 1, i))]);
  let d = `M${r(pts[0].x)} ${r(pts[0].y)}`;
  const segs = closed ? n : n - 1;
  for (let i = 0; i < segs; i++) {
    const p0 = get(i - 1), p1 = get(i), p2 = get(i + 1), p3 = get(i + 2);
    const t = tension / 3 * 2; // 0.5 → standard Catmull-Rom (1/6 factor)
    const c1 = { x: p1.x + (p2.x - p0.x) * t / 2, y: p1.y + (p2.y - p0.y) * t / 2 };
    const c2 = { x: p2.x - (p3.x - p1.x) * t / 2, y: p2.y - (p3.y - p1.y) * t / 2 };
    d += `C${r(c1.x)} ${r(c1.y)} ${r(c2.x)} ${r(c2.y)} ${r(p2.x)} ${r(p2.y)}`;
  }
  return closed ? `${d}Z` : d;
}

/** Same curve traced onto a Canvas 2D context. */
/** Points sampled along the same Catmull-Rom curve catmullRomPath draws (no DOM needed, so it is cheap). */
export function catmullRomSamples(pts: Pt[], closed = false, tension = 0.5, perSeg = 10): Pt[] {
  const n = pts.length;
  if (n < 2) return pts.slice();
  const get = (i: number) => (closed ? pts[(i + n) % n] : pts[Math.max(0, Math.min(n - 1, i))]);
  const out: Pt[] = [{ x: pts[0].x, y: pts[0].y }];
  const segs = closed ? n : n - 1;
  const t = tension / 3 * 2;
  for (let i = 0; i < segs; i++) {
    const p0 = get(i - 1), p1 = get(i), p2 = get(i + 1), p3 = get(i + 2);
    const c1x = p1.x + (p2.x - p0.x) * t / 2, c1y = p1.y + (p2.y - p0.y) * t / 2;
    const c2x = p2.x - (p3.x - p1.x) * t / 2, c2y = p2.y - (p3.y - p1.y) * t / 2;
    for (let k = 1; k <= perSeg; k++) {
      const u = k / perSeg, v = 1 - u;
      const a = v * v * v, b = 3 * v * v * u, c = 3 * v * u * u, d = u * u * u;
      out.push({ x: a * p1.x + b * c1x + c * c2x + d * p2.x, y: a * p1.y + b * c1y + c * c2y + d * p2.y });
    }
  }
  return out;
}

export function catmullRomCanvas(ctx: CanvasRenderingContext2D | Path2D, pts: Pt[], closed = true, tension = 0.5) {
  const n = pts.length;
  if (n < 2) return;
  const get = (i: number) => (closed ? pts[(i + n) % n] : pts[Math.max(0, Math.min(n - 1, i))]);
  ctx.moveTo(pts[0].x, pts[0].y);
  const segs = closed ? n : n - 1;
  const t = tension / 3 * 2;
  for (let i = 0; i < segs; i++) {
    const p0 = get(i - 1), p1 = get(i), p2 = get(i + 1), p3 = get(i + 2);
    ctx.bezierCurveTo(
      p1.x + (p2.x - p0.x) * t / 2, p1.y + (p2.y - p0.y) * t / 2,
      p2.x - (p3.x - p1.x) * t / 2, p2.y - (p3.y - p1.y) * t / 2,
      p2.x, p2.y,
    );
  }
  if (closed) ctx.closePath();
}

export const polylineLength = (pts: Pt[], closed = false) => {
  let L = 0;
  for (let i = 1; i < pts.length; i++) L += Math.hypot(pts[i].x - pts[i - 1].x, pts[i].y - pts[i - 1].y);
  if (closed && pts.length > 1) L += Math.hypot(pts[0].x - pts[pts.length - 1].x, pts[0].y - pts[pts.length - 1].y);
  return L;
};

const r = (v: number) => Math.round(v * 10) / 10;

/** Deterministic PRNG (mulberry32) so generated art is stable between renders. */
export function rng(seed: number) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
