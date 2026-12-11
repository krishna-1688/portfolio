/**
 * "Sketch your site" (spec 7.5): copy per site type, palettes per mood, and the preview renderer.
 * The renderer is a pure function so the server-rendered preview and the live one are identical.
 */
export type SiteType = 'brand' | 'startup' | 'portfolio' | 'local' | 'restaurant' | 'creator';
export type Mood = 'calm' | 'bold' | 'warm' | 'night';

export interface TypeCopy { label: string; headlines: [string, string, string]; sub: string; sections: [string, string, string]; cta: string; contact: string }

export const types: Record<SiteType, TypeCopy> = {
  brand: {
    label: 'Brand',
    headlines: ['{name}, made to be remembered.', 'Meet {name}.', 'Everything {name} stands for, in one place.'],
    sub: 'The story, the look and the reasons to choose you, told clearly.',
    sections: ['Our story', 'What we make', 'Where to find us'],
    cta: 'Explore', contact: 'Say hello',
  },
  startup: {
    label: 'Startup / product',
    headlines: ['{name} does the boring part for you.', 'Less busywork. More done. {name}.', 'See {name} work in one minute.'],
    sub: 'Show what it does in one screen, then let people try it.',
    sections: ['How it works', 'Features', 'Pricing'],
    cta: 'Get started', contact: 'Book a demo',
  },
  portfolio: {
    label: 'Portfolio',
    headlines: ["Hi, I'm {name}.", '{name}: selected work.', 'Work by {name}, and how it was made.'],
    sub: 'Your best projects up front, and an easy way to hire you.',
    sections: ['Work', 'About', 'Contact'],
    cta: 'See my work', contact: 'Hire me',
  },
  local: {
    label: 'Local business',
    headlines: ['{name}, right here in town.', 'Visit {name} today.', '{name}: nearby and easy to reach.'],
    sub: 'Hours, directions and a one-tap way to ask a question.',
    sections: ['Services', 'Hours and map', 'Ask us'],
    cta: 'Get directions', contact: 'WhatsApp us',
  },
  restaurant: {
    label: 'Restaurant / café',
    headlines: ['Fresh every day at {name}.', 'Come hungry. {name} is open.', '{name}: good food, close by.'],
    sub: "The menu, today's specials and a table booked in one message.",
    sections: ['Menu', 'Specials', 'Book a table'],
    cta: 'See the menu', contact: 'Book on WhatsApp',
  },
  creator: {
    label: 'Creator',
    headlines: ['{name}, every week.', 'Follow along with {name}.', '{name}: videos, notes and more.'],
    sub: 'All your channels in one home, with a way for brands to reach you.',
    sections: ['Latest', 'Collabs', 'Newsletter'],
    cta: 'Watch the latest', contact: 'Work with me',
  },
};

export interface MoodStyle {
  label: string;
  bg: string; surface: string; ink: string; muted: string; accent: string; onAccent: string; line: string;
  display: string; displayWeight: number; displayCase: 'none' | 'uppercase'; tracking: string; radius: string;
}

export const moods: Record<Mood, MoodStyle> = {
  calm: { label: 'Calm', bg: '#EEF1EA', surface: '#FFFFFF', ink: '#1F2A24', muted: '#5E6B63', accent: '#3F6E5A', onAccent: '#FFFFFF', line: '#D5DDD5', display: 'Georgia, "Times New Roman", serif', displayWeight: 400, displayCase: 'none', tracking: '-0.01em', radius: '14px' },
  bold: { label: 'Bold', bg: '#101010', surface: '#1C1C1C', ink: '#FFFFFF', muted: '#A3A3A3', accent: '#FFD400', onAccent: '#101010', line: '#2E2E2E', display: '"Clash Display", system-ui, sans-serif', displayWeight: 700, displayCase: 'uppercase', tracking: '-0.02em', radius: '0px' },
  warm: { label: 'Warm', bg: '#F6E9DC', surface: '#FFF8F0', ink: '#3A2219', muted: '#7A5A4A', accent: '#B9471F', onAccent: '#FFFFFF', line: '#E7D3C1', display: '"Satoshi", system-ui, sans-serif', displayWeight: 700, displayCase: 'none', tracking: '-0.03em', radius: '22px' },
  night: { label: 'Night', bg: '#0D1022', surface: '#171B36', ink: '#E8EAFF', muted: '#A0A6CE', accent: '#8B98FF', onAccent: '#0D1022', line: '#272C52', display: '"JetBrains Mono", ui-monospace, monospace', displayWeight: 600, displayCase: 'none', tracking: '-0.04em', radius: '10px' },
};

export const typeKeys = Object.keys(types) as SiteType[];
export const moodKeys = Object.keys(moods) as Mood[];

const esc = (s: string) => s.replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]!);
export const cleanName = (raw: string, fallback: string) => (raw.trim().replace(/\s+/g, ' ').slice(0, 32) || fallback);

export interface SketchState { name: string; type: SiteType; mood: Mood; h: number }

export const headline = (s: SketchState) => types[s.type].headlines[s.h % 3]!.split('{name}').join(s.name);

/** CSS custom properties for a mood (set on the preview root). */
export const moodVars = (m: Mood) => {
  const v = moods[m];
  return `--s-bg:${v.bg};--s-surface:${v.surface};--s-ink:${v.ink};--s-muted:${v.muted};--s-accent:${v.accent};--s-on:${v.onAccent};--s-line:${v.line};--s-display:${v.display};--s-dw:${v.displayWeight};--s-case:${v.displayCase};--s-track:${v.tracking};--s-r:${v.radius}`;
};

/** Desktop frame inner HTML. */
export function renderDesktop(s: SketchState): string {
  const t = types[s.type], n = esc(s.name);
  return `<div class="sk-nav"><b class="sk-logo"><i></i>${n}</b><span class="sk-links">${t.sections.map((x) => `<span>${esc(x)}</span>`).join('')}</span><span class="sk-btn sk-btn-sm">${esc(t.contact)}</span></div>
<div class="sk-hero"><p class="sk-h">${esc(headline(s))}</p><p class="sk-sub">${esc(t.sub)}</p><p class="sk-ctas"><span class="sk-btn">${esc(t.cta)}</span><span class="sk-btn sk-ghost"><i class="sk-wa"></i>${esc(t.contact)}</span></p></div>
<div class="sk-cards">${t.sections.map((x, i) => `<div class="sk-card" style="--d:${i}"><span class="sk-img"></span><b>${esc(x)}</b><i></i><i></i></div>`).join('')}</div>`;
}

/** Phone frame inner HTML. */
export function renderPhone(s: SketchState): string {
  const t = types[s.type], n = esc(s.name);
  return `<div class="sk-nav"><b class="sk-logo"><i></i>${n}</b><span class="sk-menu"><i></i><i></i></span></div>
<div class="sk-hero"><p class="sk-h">${esc(headline(s))}</p><p class="sk-sub">${esc(t.sub)}</p><p class="sk-ctas"><span class="sk-btn">${esc(t.cta)}</span><span class="sk-btn sk-ghost"><i class="sk-wa"></i>${esc(t.contact)}</span></p></div>
<div class="sk-card"><span class="sk-img"></span><b>${esc(t.sections[0])}</b><i></i><i></i></div>`;
}
