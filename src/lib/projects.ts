/** Projects, localised, with images resolved through the Astro image pipeline. */
import { getCollection, type CollectionEntry } from 'astro:content';
import { site, known } from '../config/site';
import type { Lang } from '../i18n';

const images = import.meta.glob<{ default: ImageMetadata }>('../assets/projects/*/*.png', { eager: true });
export const shotImage = (path: string): ImageMetadata => {
  const img = images[`../assets/projects/${path}`]?.default;
  if (!img) throw new Error(`Missing project image: src/assets/projects/${path}`);
  return img;
};

type Data = CollectionEntry<'projects'>['data'];
type Loc = { en: string };

export interface Project {
  slug: string;
  n: string; // "01"
  key: Data['key'];
  name: string;
  palette: Data['palette'];
  year: string | null;
  kind: string;
  oneLine: string;
  status: string | null;
  headline: { value: string; caption: string };
  stack: string[];
  live: string | null;
  code: string | null;
  cover: ImageMetadata;
  coverAlt: string;
  phone: ImageMetadata | null;
  phoneAlt: string;
  problem: string;
  features: { title: string; body: string; shot: ImageMetadata; focus: string }[];
  decision: { title: string; body: string };
  outcome: string;
  honesty: string | null;
  gallery: { shot: ImageMetadata; alt: string }[];
  play: Data['play'];
}

const DENTAL_LABELS: Record<string, Loc> = {
  concept: { en: 'Concept' },
  'client project': { en: 'Client project' },
};

export async function getProjects(lang: Lang): Promise<Project[]> {
  const entries = (await getCollection('projects')).sort((a, b) => a.data.order - b.data.order);
  const L = (v: Loc) => v[lang];
  return entries.map(({ id, data: d }) => {
    let status = d.status ? L(d.status) : null;
    let live = d.links.live;
    if (d.key === 'dental') {
      const label = known(site.projectsInfo.dentalLabel);
      status = label ? (DENTAL_LABELS[label.toLowerCase()]?.[lang] ?? label) : null;
      live = known(site.projectsInfo.dentalUrl);
    }
    return {
      slug: id,
      n: String(d.order).padStart(2, '0'),
      key: d.key,
      name: d.name,
      palette: d.palette,
      year: known(site.projectsInfo.years[d.key]),
      kind: L(d.kind),
      oneLine: L(d.oneLine),
      status,
      headline: { value: d.headline.value, caption: L(d.headline.caption) },
      stack: d.stack,
      live,
      code: d.links.code,
      cover: shotImage(d.cover),
      coverAlt: L(d.coverAlt),
      phone: d.phone ? shotImage(d.phone) : null,
      phoneAlt: d.phoneAlt ? L(d.phoneAlt) : '',
      problem: L(d.problem),
      features: d.features.map((f) => ({ title: L(f.title), body: L(f.body), shot: shotImage(f.shot), focus: f.focus })),
      decision: { title: L(d.decision.title), body: L(d.decision.body) },
      outcome: L(d.outcome),
      honesty: d.honesty ? L(d.honesty) : null,
      gallery: d.gallery.map((g) => ({ shot: shotImage(g.shot), alt: L(g.alt) })),
      play: d.play,
    };
  });
}
