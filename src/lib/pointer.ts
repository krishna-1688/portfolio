/**
 * One shared pointer tracker for every effect (cursor, dot grid glow, magnetic buttons,
 * particles, the scroll line glow). A single passive pointermove listener feeds a rAF tick
 * that only runs while the pointer is moving, so nothing loops when idle.
 */
export interface PointerState {
  x: number; y: number;      // viewport coords
  vx: number; vy: number;    // px per frame (smoothed)
  speed: number;
  inside: boolean;           // pointer is over the document
  type: string;              // 'mouse' | 'pen' | 'touch'
}
type Sub = (p: PointerState) => void;

const state: PointerState = { x: -9999, y: -9999, vx: 0, vy: 0, speed: 0, inside: false, type: 'mouse' };
const subs = new Set<Sub>();
let rawX = -9999, rawY = -9999, lastX = -9999, lastY = -9999;
let raf = 0, started = false, idleFrames = 0;

function tick() {
  const dx = rawX - lastX, dy = rawY - lastY;
  lastX = rawX; lastY = rawY;
  state.vx = state.vx * 0.6 + dx * 0.4;
  state.vy = state.vy * 0.6 + dy * 0.4;
  state.speed = Math.hypot(state.vx, state.vy);
  state.x = rawX; state.y = rawY;
  subs.forEach((fn) => fn(state));
  if (Math.abs(dx) + Math.abs(dy) < 0.01 && state.speed < 0.05) idleFrames++;
  else idleFrames = 0;
  raf = idleFrames > 4 ? 0 : requestAnimationFrame(tick);
}
const kick = () => { if (!raf) raf = requestAnimationFrame(tick); };

function start() {
  if (started || typeof window === 'undefined') return;
  started = true;
  window.addEventListener('pointermove', (e) => {
    if (lastX === -9999) { lastX = e.clientX; lastY = e.clientY; }
    rawX = e.clientX; rawY = e.clientY; state.type = e.pointerType; state.inside = true; kick();
  }, { passive: true });
  document.documentElement.addEventListener('pointerleave', () => { state.inside = false; kick(); });
  window.addEventListener('blur', () => { state.inside = false; kick(); });
}

export function onPointer(fn: Sub): () => void {
  start();
  subs.add(fn);
  return () => subs.delete(fn);
}
export const pointer = (): Readonly<PointerState> => state;
