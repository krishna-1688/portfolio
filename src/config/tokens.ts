/** Colour tokens (section 4.1). Injected as CSS custom properties by BaseLayout; tested for contrast. */
export const tokens = {
  dark: {
    ground: '#14110F',
    'ground-2': '#1E1A17',
    chalk: '#F3EFE6',
    'chalk-2': '#CFC7BB',
    dust: '#8C8277',
    rule: '#3A332D',
    turmeric: '#E8A317',
    kumkum: '#D45D58', // spec #C8322B was 3.3:1 on ground-2; lightened to pass AA
    leaf: '#2F7D4F',
  },
  light: {
    ground: '#F4EFE6',
    'ground-2': '#EAE3D7',
    chalk: '#1A1512',
    'chalk-2': '#4A413A',
    dust: '#6F645A', // spec #776B60 was 4.1:1 on ground-2
    rule: '#D6CDBF',
    turmeric: '#885E00', // spec #9A6A00 was 3.7:1 on ground-2
    kumkum: '#B02A24',
    leaf: '#2F7D4F',
  },
} as const;

/**
 * Case-study accents (section 10): replace --turmeric inside a project page, per theme.
 * Panels use their own fixed palettes (see styles/palettes.css): they are pictures of the product.
 */
export const projectAccents = {
  adbrum: { dark: '#D9BE8E', light: '#1F5B3A' },
  stock: { dark: '#4CC38A', light: '#1D6B43' },
  dental: { dark: '#5CC6BC', light: '#0D605B' },
  jarvis: { dark: '#FF7A2F', light: '#A3420B' },
} as const;

/** Fixed palettes for the playable panels: each panel is a picture of its product, so it keeps its own colours in both themes. */
export const panelPalettes = {
  adbrum: { bg: '#EFE6D6', surface: '#FBF7F0', ink: '#1C2620', muted: '#5A5447', accent: '#1F5B3A', onAccent: '#FFFFFF', warn: '#8A5310' },
  stock: { bg: '#0C120F', surface: '#151E19', ink: '#EAF2ED', muted: '#9AAAA1', accent: '#3FBF76', onAccent: '#06140C', warn: '#E0B44C' },
  dental: { bg: '#0A3332', surface: '#0E403F', ink: '#E9F4F2', muted: '#A2C6C2', accent: '#F3A64B', onAccent: '#1D1006', warn: '#F3A64B' },
  jarvis: { bg: '#0A0908', surface: '#151210', ink: '#F2EDE7', muted: '#A39789', accent: '#FF7A2F', onAccent: '#140802', warn: '#FF7A2F' },
} as const;

export type Palette = keyof typeof panelPalettes;
export const paletteVars = (p: Palette) =>
  Object.entries(panelPalettes[p]).map(([k, v]) => `--p-${k}:${v}`).join(';');

export type Theme = keyof typeof tokens;
export type Token = keyof (typeof tokens)['dark'];

/**
 * Text/background pairs that must meet contrast.
 * min 4.5 = body text, 3 = large text (24px+) or UI graphics.
 */
export const contrastPairs: { fg: Token | '#FFFFFF'; bg: Token; min: number; note: string }[] = [
  { fg: 'chalk', bg: 'ground', min: 4.5, note: 'main text' },
  { fg: 'chalk', bg: 'ground-2', min: 4.5, note: 'main text on cards' },
  { fg: 'chalk-2', bg: 'ground', min: 4.5, note: 'body text' },
  { fg: 'chalk-2', bg: 'ground-2', min: 4.5, note: 'body text on cards' },
  { fg: 'dust', bg: 'ground', min: 4.5, note: 'secondary text' },
  { fg: 'dust', bg: 'ground-2', min: 4.5, note: 'secondary text on cards' },
  { fg: 'turmeric', bg: 'ground', min: 4.5, note: 'accent text, key numbers' },
  { fg: 'turmeric', bg: 'ground-2', min: 4.5, note: 'accent text on cards' },
  { fg: 'kumkum', bg: 'ground', min: 4.5, note: 'error text' },
  { fg: 'kumkum', bg: 'ground-2', min: 4.5, note: 'error text in form card' },
  { fg: 'ground', bg: 'chalk', min: 4.5, note: 'primary button label' },
  { fg: 'ground', bg: 'turmeric', min: 4.5, note: 'label on turmeric (cursor, selected)' },
  { fg: '#FFFFFF', bg: 'leaf', min: 4.5, note: 'WhatsApp button label' },
];
