import { describe, it, expect } from 'vitest';
import { dicts, flatten, localize } from '../../src/i18n';

describe('i18n', () => {
  it('no empty strings', () => {
    for (const [k, v] of Object.entries(flatten(dicts.en))) expect(v.trim(), k).not.toBe('');
  });
  it('no Tamil script left in the UI strings (English-only site)', () => {
    for (const [k, v] of Object.entries(flatten(dicts.en))) expect(/[\u0B80-\u0BFF]/.test(v), `${k}: ${v}`).toBe(false);
  });
  it('localize keeps paths as they are', () => {
    expect(localize('/', 'en')).toBe('/');
    expect(localize('work/jarvis', 'en')).toBe('/work/jarvis');
  });
});
