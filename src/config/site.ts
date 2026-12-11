/**
 * Single source of truth for facts about Krishna and the site.
 * Values starting with TODO_ are unknown: any UI that needs them is hidden,
 * and a warning is printed in the dev console and the build log.
 */
export const site = {
  name: 'Krishna Kumar',
  shortName: 'Krishna',
  role: 'Web designer and developer',
  location: 'Perambalur and Chennai, Tamil Nadu',
  study: 'B.Tech Computer Science, VIT Chennai',
  languages: ['Tamil', 'English'],
  github: 'https://github.com/krishna-1688',
  whatsapp: '917010526681', // digits only, country code first (India +91)
  email: 'poongothaisridar@gmail.com',
  domain: 'TODO_DOMAIN', // e.g. https://krishnakumar.in
  cvUrl: null as string | null, // set a PDF path to show "Download CV"
  availability: 'TODO_AVAILABILITY' as string | null, // e.g. "Taking projects from January 2027"; null hides it
  /** Project facts that only Krishna can confirm. */
  projectsInfo: {
    dentalLabel: 'TODO_DENTAL_LABEL', // "Concept" or "Client project"; nothing is shown until set
    dentalUrl: 'TODO_DENTAL_URL', // optional live link; never the GitHub repo
    years: {
      adbrum: 'TODO_PROJECT_YEAR',
      stock: 'TODO_PROJECT_YEAR',
      dental: 'TODO_PROJECT_YEAR',
      jarvis: 'TODO_PROJECT_YEAR',
    },
  },
  portraits: {
    hero: 'hero.jpg', // optimised copy of portfolio-assets/portrait/hero.png in src/assets/portrait/
    about: 'about.jpg',
  },
} as const;

export const isTodo = (v: unknown): boolean =>
  typeof v === 'string' && v.startsWith('TODO_');

/** Returns the value, or null while it is still a TODO (or empty). */
export const known = <T>(v: T): T | null => (v == null || v === '' || isTodo(v) ? null : v);

export const contact = {
  whatsapp: known(site.whatsapp) as string | null,
  email: known(site.email) as string | null,
  domain: known(site.domain) as string | null,
  availability: known(site.availability) as string | null,
};

/** Placeholder origin used only while TODO_DOMAIN is unset (canonical URLs, sitemap). */
export const SITE_ORIGIN = contact.domain ?? 'https://krishna-kumar.pages.dev';

export function todoList(): string[] {
  const out: string[] = [];
  const walk = (obj: Record<string, unknown>, path: string) => {
    for (const [k, v] of Object.entries(obj)) {
      if (v && typeof v === 'object' && !Array.isArray(v)) walk(v as Record<string, unknown>, `${path}${k}.`);
      else if (isTodo(v)) out.push(`${path}${k} = ${v as string}`);
    }
  };
  walk(site as unknown as Record<string, unknown>, 'site.');
  return out;
}
