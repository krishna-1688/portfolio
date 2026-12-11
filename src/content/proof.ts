/** Proof strip (spec 3.3). Only these four facts. Captions live in i18n under `proof`. */
export const proof = [
  { value: 4, suffix: '', caption: 'c1' },
  { value: 2, suffix: '', caption: 'c2' },
  { value: 190, suffix: '+', caption: 'c3' },
  { value: 1, suffix: 'tap', caption: 'c4' }, // suffix 'tap' is translated (proof.tap)
] as const;
