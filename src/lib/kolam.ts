/**
 * Sikku kolam generator (Gerdes' mirror curves), spec 8.3.
 *
 * Dots sit at odd lattice points (2i+1, 2j+1) inside the rectangle [0,2n]×[0,2m].
 * The line travels diagonally through "gates": lattice points with x+y odd, which are the
 * midpoints between neighbouring dots (or between a dot and the border). At a gate there may
 * be a mirror; the outer border always reflects. A line that bounces around until it returns
 * to its start is one closed curve. Output is deterministic from a seed.
 */
import { rng, type Pt } from './curves';

/** Mirror at a gate: 0 none (line crosses), 1 along the dot-to-dot edge, 2 across it. */
export type Mirror = 0 | 1 | 2;
export interface KolamOptions { n: number; m: number; pitch?: number; seed?: number; density?: number; symmetric?: boolean }
export interface Kolam {
  n: number; m: number; pitch: number; width: number; height: number;
  dots: Pt[];
  /** Each closed curve as gate points (in px). */
  curves: Pt[][];
  /** Smoothed SVG path per curve. */
  paths: string[];
  mirrors: Map<string, Mirror>;
}

const key = (x: number, y: number) => `${x},${y}`;

/** Interior gates (not on the border), the only places a mirror can go. */
export function interiorGates(n: number, m: number): Pt[] {
  const out: Pt[] = [];
  for (let x = 1; x < 2 * n; x++) for (let y = 1; y < 2 * m; y++) if ((x + y) % 2 === 1) out.push({ x, y });
  return out;
}

/** Trace every closed curve for a mirror layout. Returns curves as lattice points. */
export function trace(n: number, m: number, mirrors: Map<string, Mirror>): Pt[][] {
  const W = 2 * n, H = 2 * m;
  const seen = new Set<string>(); // undirected unit diagonal segments
  const seg = (a: Pt, b: Pt) => (a.x < b.x || (a.x === b.x && a.y < b.y) ? `${a.x},${a.y}|${b.x},${b.y}` : `${b.x},${b.y}|${a.x},${a.y}`);
  const bounce = (p: Pt, d: Pt): Pt => {
    let { x: dx, y: dy } = d;
    if (p.x === 0 || p.x === W) dx = -dx;
    if (p.y === 0 || p.y === H) dy = -dy;
    if (p.x > 0 && p.x < W && p.y > 0 && p.y < H) {
      const mir = mirrors.get(key(p.x, p.y)) ?? 0;
      if (mir) {
        const verticalEdge = p.x % 2 === 1; // gate between vertically adjacent dots
        const flipX = verticalEdge ? mir === 1 : mir === 2;
        if (flipX) dx = -dx; else dy = -dy;
      }
    }
    return { x: dx, y: dy };
  };
  const curves: Pt[][] = [];
  // every unit diagonal segment between two gates inside the box
  const starts: { p: Pt; d: Pt }[] = [];
  for (let x = 0; x <= W; x++) for (let y = 0; y <= H; y++) {
    if ((x + y) % 2 !== 1) continue;
    for (const d of [{ x: 1, y: 1 }, { x: 1, y: -1 }]) {
      const q = { x: x + d.x, y: y + d.y };
      if (q.x >= 0 && q.x <= W && q.y >= 0 && q.y <= H) starts.push({ p: { x, y }, d });
    }
  }
  for (const s of starts) {
    if (seen.has(seg(s.p, { x: s.p.x + s.d.x, y: s.p.y + s.d.y }))) continue;
    const pts: Pt[] = [];
    let p = s.p, d = s.d, guard = 0;
    do {
      pts.push(p);
      const q = { x: p.x + d.x, y: p.y + d.y };
      seen.add(seg(p, q));
      d = bounce(q, d);
      p = q;
    } while (!(p.x === s.p.x && p.y === s.p.y && d.x === s.d.x && d.y === s.d.y) && ++guard < 100000);
    curves.push(pts);
  }
  return curves;
}

/** Smooth a closed gate polyline: quadratic curves through the segment midpoints, rounded at every turn. */
export function smoothClosed(pts: Pt[], round = (v: number) => Math.round(v * 10) / 10): string {
  const n = pts.length;
  if (n < 3) return '';
  const mid = (a: Pt, b: Pt) => ({ x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 });
  const m0 = mid(pts[n - 1]!, pts[0]!);
  let d = `M${round(m0.x)} ${round(m0.y)}`;
  for (let i = 0; i < n; i++) {
    const p = pts[i]!, q = mid(p, pts[(i + 1) % n]!);
    d += `Q${round(p.x)} ${round(p.y)} ${round(q.x)} ${round(q.y)}`;
  }
  return `${d}Z`;
}

/** Mirror layout from a seed, optionally rotationally symmetric (4-fold on square grids, else 2-fold). */
export function randomMirrors(n: number, m: number, seed: number, density = 0.42, symmetric = true): Map<string, Mirror> {
  const rand = rng(seed);
  const mirrors = new Map<string, Mirror>();
  const W = 2 * n, H = 2 * m;
  for (const g of interiorGates(n, m)) {
    if (mirrors.has(key(g.x, g.y))) continue;
    const mir: Mirror = rand() < density ? (rand() < 0.5 ? 1 : 2) : 0;
    const orbit: Pt[] = [g];
    if (symmetric) {
      // Rotational symmetry (C4 on odd square grids, C2 otherwise). Mirror symmetry always splits the line.
      if (n === m && n % 2 === 1) orbit.push({ x: H - g.y, y: g.x }, { x: W - g.x, y: H - g.y }, { x: g.y, y: W - g.x });
      else orbit.push({ x: W - g.x, y: H - g.y });
    }
    for (const o of orbit) {
      // a mirror "along the edge" stays along the edge under these symmetries (edges map to edges)
      if (!mirrors.has(key(o.x, o.y))) mirrors.set(key(o.x, o.y), mir);
    }
  }
  return mirrors;
}

/**
 * Build a kolam. With `seed`, the first symmetric layout (in seed order) that closes into a
 * single unbroken curve is used, so the result never changes between renders.
 */
export function makeKolam(o: KolamOptions): Kolam {
  const { n, m, pitch = 40, seed = 1, density = 0.42, symmetric = true } = o;
  let mirrors = new Map<string, Mirror>();
  let curves: Pt[][] = trace(n, m, mirrors);
  for (let s = seed; s < seed + 4000; s++) {
    const mir = randomMirrors(n, m, s, density, symmetric);
    const c = trace(n, m, mir);
    if (c.length === 1) { mirrors = mir; curves = c; break; }
  }
  const h = pitch / 2;
  const px = (p: Pt) => ({ x: p.x * h, y: p.y * h });
  const dots: Pt[] = [];
  for (let j = 0; j < m; j++) for (let i = 0; i < n; i++) dots.push({ x: (2 * i + 1) * h, y: (2 * j + 1) * h });
  const scaled = curves.map((c) => c.map(px));
  return { n, m, pitch, width: n * pitch, height: m * pitch, dots, curves: scaled, paths: scaled.map((c) => smoothClosed(c)), mirrors };
}

/** Length of a closed polyline (used for dash maths before the SVG exists). */
export const closedLength = (pts: Pt[]) =>
  pts.reduce((s, p, i) => { const q = pts[(i + 1) % pts.length]!; return s + Math.hypot(q.x - p.x, q.y - p.y); }, 0);

/** Contact kolam (5×5) and 404 kolam (4×4): fixed seeds so they never change. */
export const PRESETS = {
  contact: { n: 5, m: 5, seed: 4, density: 0.3 },
  notFound: { n: 4, m: 4, seed: 14, density: 0.3, symmetric: false },
  process: { n: 5, m: 1, seed: 1, density: 0.3, symmetric: true },
} as const;
