import { describe, it, expect } from 'vitest';
import { tokens, contrastPairs, projectAccents, panelPalettes, type Theme } from '../../src/config/tokens';
import { contrast } from '../../src/lib/contrast';

describe('colour contrast (WCAG 2.2 AA)', () => {
  for (const theme of Object.keys(tokens) as Theme[]) {
    for (const p of contrastPairs) {
      const fg = p.fg.startsWith('#') ? p.fg : tokens[theme][p.fg as keyof (typeof tokens)['dark']];
      const bg = tokens[theme][p.bg];
      it(`${theme}: ${p.fg} on ${p.bg} ≥ ${p.min} (${p.note})`, () => {
        expect(contrast(fg, bg)).toBeGreaterThanOrEqual(p.min);
      });
    }
  }
});

describe('case-study accents replace turmeric and must pass the same pairs', () => {
  for (const [project, acc] of Object.entries(projectAccents)) {
    for (const theme of Object.keys(tokens) as Theme[]) {
      const a = acc[theme];
      const t = tokens[theme];
      it(`${project} ${theme}: accent text on ground and ground-2, ground on accent`, () => {
        expect(contrast(a, t.ground)).toBeGreaterThanOrEqual(4.5);
        expect(contrast(a, t['ground-2'])).toBeGreaterThanOrEqual(4.5);
        expect(contrast(t.ground, a)).toBeGreaterThanOrEqual(4.5);
      });
    }
  }
});

describe('panel palettes', () => {
  for (const [name, p] of Object.entries(panelPalettes)) {
    it(`${name}: text on panel and surface, label on accent`, () => {
      for (const bg of [p.bg, p.surface]) {
        expect(contrast(p.ink, bg)).toBeGreaterThanOrEqual(4.5);
        expect(contrast(p.muted, bg)).toBeGreaterThanOrEqual(4.5);
      }
      expect(contrast(p.onAccent, p.accent)).toBeGreaterThanOrEqual(4.5);
      expect(contrast(p.warn, p.surface)).toBeGreaterThanOrEqual(3);
    });
  }
});
