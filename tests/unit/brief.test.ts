import { describe, it, expect } from 'vitest';
import { buildMessage, validateStep, isPhoneLike, isEmailLike, subjectFor, type Brief } from '../../src/lib/brief';
import { dicts } from '../../src/i18n';
import { waLink, mailLink } from '../../src/lib/wa';

const t = dicts.en.contact.msg;
const base: Brief = { needs: ['Website design', 'Development'], budget: '₹15,000–₹40,000', timeline: 'Within a month', name: 'Meera', business: "Meera's Bakery", reach: 'meera@example.com', message: 'A menu page and WhatsApp orders.' };

describe('contact message', () => {
  it('builds the exact message', () => {
    expect(buildMessage(base, t)).toBe(
      "Hi Krishna, I'm Meera from Meera's Bakery.\n\nI need: Website design, Development\nBudget: ₹15,000–₹40,000\nTimeline: Within a month\n\nA menu page and WhatsApp orders.\n\nReach me at: meera@example.com",
    );
  });
  it('drops optional parts cleanly', () => {
    const m = buildMessage({ ...base, business: ' ', message: '' }, t);
    expect(m.startsWith("Hi Krishna, I'm Meera.\n")).toBe(true);
    expect(m).not.toMatch(/\n\n\n/);
  });
  it('survives the WhatsApp and mail encoders', () => {
    const m = buildMessage(base, t);
    expect(decodeURIComponent(waLink('919876543210', m).split('?text=')[1]!)).toBe(m);
    const mail = mailLink('k@example.com', subjectFor(base, t), m);
    expect(mail).not.toContain('+');
    expect(decodeURIComponent(mail.split('body=')[1]!)).toBe(m);
  });
});

describe('step validation', () => {
  const empty: Brief = { needs: [], budget: '', timeline: '', name: '', business: '', reach: '', message: '' };
  it('step 1 needs a choice', () => { expect(validateStep(0, empty)).toEqual({ needs: 'required' }); expect(validateStep(0, base)).toEqual({}); });
  it('step 2 needs budget and timeline', () => { expect(validateStep(1, empty)).toEqual({ budget: 'required', timeline: 'required' }); });
  it('step 3 needs a name and a way to reply', () => {
    expect(validateStep(2, empty)).toEqual({ name: 'required', reach: 'required' });
    expect(validateStep(2, { ...base, reach: 'hello' })).toEqual({ reach: 'invalid' });
    expect(validateStep(2, { ...base, reach: '+91 98765 43210' })).toEqual({});
  });
  it('phone and email shapes', () => {
    expect(isPhoneLike('98765 43210')).toBe(true);
    expect(isPhoneLike('123')).toBe(false);
    expect(isEmailLike('a@b.co')).toBe(true);
    expect(isEmailLike('a@b')).toBe(false);
  });
});
