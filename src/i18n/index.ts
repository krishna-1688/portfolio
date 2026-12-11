import en from './en.json';

export const languages = { en: 'English' } as const;
export type Lang = keyof typeof languages;
export const defaultLang: Lang = 'en';
export const dicts = { en } as const;
export type Dict = typeof en;

export const isLang = (v: unknown): v is Lang => v === 'en';

/** Strings for one language. Usage: const s = useStrings(lang); s.hero.title */
export const useStrings = (lang: Lang): Dict => dicts[lang] as Dict;

/** Site path for a language. English only today; kept so a second language can be added later. */
export function localize(path: string, _lang: Lang): string {
  return path.startsWith('/') ? path : `/${path}`;
}

/** Path without a language prefix (identity while the site is English only). */
export const unlocalize = (pathname: string): string => pathname || '/';

/** Flatten nested keys: { a: { b: 'x' } } -> ['a.b'] (used by the parity test and TAMIL_REVIEW.md). */
export function flatten(obj: unknown, prefix = ''): Record<string, string> {
  const out: Record<string, string> = {};
  if (obj && typeof obj === 'object') {
    for (const [k, v] of Object.entries(obj as Record<string, unknown>)) {
      const key = prefix ? `${prefix}.${k}` : k;
      if (v && typeof v === 'object') Object.assign(out, flatten(v, key));
      else out[key] = String(v);
    }
  }
  return out;
}

/** Fill {placeholders}: fill('Plot {n}', { n: 3 }) -> 'Plot 3'. */
export const fill = (t: string, v: Record<string, string | number>): string =>
  t.replace(/\{(\w+)\}/g, (_, k: string) => String(v[k] ?? ''));
