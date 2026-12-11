import { defineCollection } from 'astro:content';
import { glob } from 'astro/loaders';
import { z } from 'astro/zod';

/** Localised string (English only; kept as an object so a language can be added later). */
const loc = z.object({ en: z.string().min(1) });
const shot = z.string().regex(/^[a-z-]+\/[a-z0-9-]+\.png$/, 'path inside src/assets/projects/');

const projects = defineCollection({
  loader: glob({ pattern: '*.json', base: './src/content/projects' }),
  schema: z.object({
    order: z.number().int().min(1),
    key: z.enum(['adbrum', 'stock', 'dental', 'jarvis']),
    name: z.string(),
    palette: z.enum(['adbrum', 'stock', 'dental', 'jarvis']),
    kind: loc,
    oneLine: loc,
    /** Shown as a small label. null = none (dental reads its label from site config). */
    status: loc.nullable(),
    headline: z.object({ value: z.string(), caption: loc }),
    stack: z.array(z.string()).min(2),
    links: z.object({ live: z.url().nullable(), code: z.url().nullable() }),
    cover: shot,
    coverAlt: loc,
    phone: shot.nullable(),
    phoneAlt: loc.nullable(),
    problem: loc,
    features: z.array(z.object({ title: loc, body: loc, shot, focus: z.string().default('50% 0%') })).min(3).max(5),
    decision: z.object({ title: loc, body: loc }),
    outcome: loc,
    honesty: loc.nullable(),
    gallery: z.array(z.object({ shot, alt: loc })).min(4).max(6),
    play: z.enum(['adbrum', 'stock', 'dental', 'jarvis']),
  }),
});

export const collections = { projects };
