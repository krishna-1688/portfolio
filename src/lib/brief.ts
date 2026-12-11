/** Builds the contact message (spec 7.10) and validates each step. Pure: unit-tested. */
export interface Brief { needs: string[]; budget: string; timeline: string; name: string; business: string; reach: string; message: string }
export interface BriefStrings {
  greeting: string; from: string; need: string; budgetLine: string; timelineLine: string; reachLine: string; subject: string;
}

const fillIn = (t: string, v: Record<string, string>) => t.replace(/\{(\w+)\}/g, (_, k: string) => v[k] ?? '');

export function buildMessage(b: Brief, t: BriefStrings): string {
  const name = b.name.trim(), business = b.business.trim(), msg = b.message.trim();
  const lines = [
    fillIn(t.greeting, { name }) + (business ? fillIn(t.from, { business }) : '') + '.',
    '',
    fillIn(t.need, { list: b.needs.join(', ') }),
    fillIn(t.budgetLine, { v: b.budget }),
    fillIn(t.timelineLine, { v: b.timeline }),
  ];
  if (msg) lines.push('', msg);
  lines.push('', fillIn(t.reachLine, { v: b.reach.trim() }));
  return lines.join('\n');
}

export const subjectFor = (b: Brief, t: BriefStrings) => fillIn(t.subject, { name: b.name.trim() });

export const isEmailLike = (v: string) => /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(v.trim());
/** Phone: digits with optional +, spaces, dashes, brackets; 8 to 15 digits. */
export const isPhoneLike = (v: string) => /^\+?[\d\s\-()]+$/.test(v.trim()) && (v.replace(/\D/g, '').length >= 8 && v.replace(/\D/g, '').length <= 15);

export type StepErrors = Partial<Record<'needs' | 'budget' | 'timeline' | 'name' | 'reach', 'required' | 'invalid'>>;

export function validateStep(step: number, b: Brief): StepErrors {
  const e: StepErrors = {};
  if (step === 0 && b.needs.length === 0) e.needs = 'required';
  if (step === 1) { if (!b.budget) e.budget = 'required'; if (!b.timeline) e.timeline = 'required'; }
  if (step === 2) {
    if (!b.name.trim()) e.name = 'required';
    if (!b.reach.trim()) e.reach = 'required';
    else if (!isEmailLike(b.reach) && !isPhoneLike(b.reach)) e.reach = 'invalid';
  }
  return e;
}
