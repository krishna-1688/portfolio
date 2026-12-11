import { describe, it, expect } from 'vitest';
import { makeKolam, trace, PRESETS } from '../../src/lib/kolam';

describe('kolam (mirror curves)', () => {
  it('an empty 3×3 grid traces closed curves that use every segment once', () => {
    const curves = trace(3, 3, new Map());
    const total = curves.reduce((s, c) => s + c.length, 0);
    // segments in a 6×6 box between odd-parity points: 2 * n * m * 2
    expect(total).toBe(2 * 3 * 3 * 2);
  });
  for (const [name, p] of Object.entries(PRESETS)) {
    it(`${name} preset is a single unbroken line`, () => {
      const k = makeKolam(p);
      expect(k.curves).toHaveLength(1);
      expect(k.dots).toHaveLength(p.n * p.m);
      expect(k.paths[0]).toMatch(/^M[\d.]+ [\d.]+Q.*Z$/);
    });
  }
  it('is deterministic', () => {
    expect(makeKolam(PRESETS.contact).paths[0]).toBe(makeKolam(PRESETS.contact).paths[0]);
  });
  it('stays inside its box', () => {
    const k = makeKolam({ ...PRESETS.contact, pitch: 50 });
    for (const p of k.curves[0]!) {
      expect(p.x).toBeGreaterThanOrEqual(0); expect(p.x).toBeLessThanOrEqual(k.width);
      expect(p.y).toBeGreaterThanOrEqual(0); expect(p.y).toBeLessThanOrEqual(k.height);
    }
  });
});
