/**
 * Builds a small "dot map" PNG from a portrait: grey = subject luminance (contrast-stretched),
 * alpha = subject mask (the flat grey studio background removed).
 *
 *   node scripts/make-dot-map.mjs <in.jpg|png> <out.png> [width=300]
 *
 * Background model: the studio backdrop is a smooth, low-saturation grey gradient. We estimate it per row
 * from the left/right edge columns in the upper part of the frame (where the edges are backdrop for sure),
 * then classify each pixel by distance to that backdrop colour.
 */
import sharp from 'sharp';

const [, , src, out, widthArg] = process.argv;
const W = Number(widthArg || 300);
const img = sharp(src).resize({ width: W });
const { data, info } = await img.removeAlpha().raw().toBuffer({ resolveWithObject: true });
const { width: w, height: h } = info;
const px = (x, y) => { const i = (y * w + x) * 3; return [data[i], data[i + 1], data[i + 2]]; };
const lum = ([r, g, b]) => (0.2126 * r + 0.7152 * g + 0.0722 * b) / 255;

// Per-row backdrop colour from edge strips, valid rows = those whose edges look like backdrop.
const strip = Math.max(3, Math.round(w * 0.035));
const rowBg = [];
let lastGood = null;
for (let y = 0; y < h; y++) {
  const acc = (x0) => { let r = 0, g = 0, b = 0; for (let x = x0; x < x0 + strip; x++) { const p = px(x, y); r += p[0]; g += p[1]; b += p[2]; } return [r / strip, g / strip, b / strip]; };
  const L = acc(0), R = acc(w - strip);
  const neutral = (c) => Math.max(...c) - Math.min(...c) < 22 && lum(c) > 0.22;
  const ok = (c) => neutral(c) && (!lastGood || Math.abs(lum(c) - lum(lastGood.L ?? lastGood)) < 0.08);
  const good = { L: ok(L) ? L : (lastGood?.L ?? L), R: ok(R) ? R : (lastGood?.R ?? R) };
  rowBg.push(good);
  lastGood = good;
}

// Mask + luminance
const mask = new Float32Array(w * h);
const L = new Float32Array(w * h);
for (let y = 0; y < h; y++) {
  for (let x = 0; x < w; x++) {
    const t = x / (w - 1);
    const bg = rowBg[y].L.map((v, k) => v * (1 - t) + rowBg[y].R[k] * t);
    const p = px(x, y);
    const d = Math.hypot(p[0] - bg[0], p[1] - bg[1], p[2] - bg[2]);
    // soft threshold: <18 = backdrop, >40 = subject
    mask[y * w + x] = Math.min(1, Math.max(0, (d - 18) / 22));
    L[y * w + x] = lum(p);
  }
}

// Clean the mask: 2 passes of a 3x3 majority-ish blur, then keep the largest connected blob.
for (let pass = 0; pass < 2; pass++) {
  const copy = mask.slice();
  for (let y = 1; y < h - 1; y++) for (let x = 1; x < w - 1; x++) {
    let s = 0; for (let j = -1; j <= 1; j++) for (let i = -1; i <= 1; i++) s += copy[(y + j) * w + x + i];
    mask[y * w + x] = Math.min(1, Math.max(0, (s / 9 - 0.25) / 0.5));
  }
}
const label = new Int32Array(w * h).fill(-1);
let best = -1, bestSize = 0, id = 0;
for (let s = 0; s < w * h; s++) {
  if (label[s] !== -1 || mask[s] < 0.5) continue;
  const stack = [s]; label[s] = id; let size = 0;
  while (stack.length) {
    const c = stack.pop(); size++;
    const cx = c % w, cy = (c / w) | 0;
    for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
      const nx = cx + dx, ny = cy + dy; if (nx < 0 || ny < 0 || nx >= w || ny >= h) continue;
      const n = ny * w + nx; if (label[n] === -1 && mask[n] >= 0.5) { label[n] = id; stack.push(n); }
    }
  }
  if (size > bestSize) { bestSize = size; best = id; }
  id++;
}
for (let s = 0; s < w * h; s++) if (label[s] !== best && mask[s] >= 0.5) mask[s] = 0;
// Fill holes inside the subject (e.g. dark pupils that matched nothing): flood the backdrop from the border.
const outside = new Uint8Array(w * h);
const q = [];
for (let x = 0; x < w; x++) { q.push(x, (h - 1) * w + x); }
for (let y = 0; y < h; y++) { q.push(y * w, y * w + w - 1); }
while (q.length) {
  const c = q.pop(); if (outside[c] || mask[c] >= 0.5) continue; outside[c] = 1;
  const cx = c % w, cy = (c / w) | 0;
  if (cx > 0) q.push(c - 1); if (cx < w - 1) q.push(c + 1); if (cy > 0) q.push(c - w); if (cy < h - 1) q.push(c + w);
}
for (let s = 0; s < w * h; s++) if (!outside[s] && mask[s] < 0.5) mask[s] = 1;

// Contrast-stretch subject luminance (2nd–98th percentile) so the face reads well as dots.
const vals = []; for (let s = 0; s < w * h; s++) if (mask[s] > 0.5) vals.push(L[s]);
vals.sort((a, b) => a - b);
const lo = vals[Math.floor(vals.length * 0.02)], hi = vals[Math.floor(vals.length * 0.98)];
const outBuf = Buffer.alloc(w * h * 2);
for (let s = 0; s < w * h; s++) {
  const v = Math.min(1, Math.max(0, (L[s] - lo) / (hi - lo)));
  outBuf[s * 2] = Math.round(v * 255);
  outBuf[s * 2 + 1] = Math.round(mask[s] * 255);
}
await sharp(outBuf, { raw: { width: w, height: h, channels: 2 } }).toColourspace('b-w').png({ compressionLevel: 9, effort: 10 }).toFile(out);
console.log(`${out}: ${w}x${h}, subject ${(vals.length / (w * h) * 100).toFixed(1)}%, L range ${lo.toFixed(2)}–${hi.toFixed(2)}`);
