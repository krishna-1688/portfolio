import { describe, it, expect } from 'vitest';
import { waLink, mailLink, contactRoute, isWaNumber } from '../../src/lib/wa';

describe('wa.ts', () => {
  it('builds a wa.me link with encoded text', () => {
    expect(waLink('919812345678', 'Hi Krishna & team\nLine 2')).toBe(
      'https://wa.me/919812345678?text=Hi%20Krishna%20%26%20team%0ALine%202',
    );
  });
  it('encodes Tamil and ₹ correctly', () => {
    const url = waLink('919812345678', 'வணக்கம் ₹15,000');
    expect(decodeURIComponent(url.split('text=')[1])).toBe('வணக்கம் ₹15,000');
  });
  it('omits ?text when empty', () => expect(waLink('919812345678', '')).toBe('https://wa.me/919812345678'));
  it('rejects TODO or malformed numbers', () => {
    expect(isWaNumber('TODO_WHATSAPP_DIGITS')).toBe(false);
    expect(isWaNumber('+91 98123')).toBe(false);
    expect(() => waLink('TODO_WHATSAPP_DIGITS', 'x')).toThrow();
  });
  it('builds a mailto with %20 spaces', () => {
    expect(mailLink('a@b.co', 'New project', 'Hello there?')).toBe('mailto:a@b.co?subject=New%20project&body=Hello%20there%3F');
  });
  it('falls back to email when there is no number', () => {
    expect(contactRoute({ whatsapp: null, email: 'a@b.co' }, 'Hi', 'S')).toEqual({ kind: 'email', href: 'mailto:a@b.co?subject=S&body=Hi' });
    expect(contactRoute({ whatsapp: 'TODO_WHATSAPP_DIGITS', email: 'a@b.co' }, 'Hi')?.kind).toBe('email');
  });
  it('prefers WhatsApp when configured', () => {
    expect(contactRoute({ whatsapp: '919812345678', email: 'a@b.co' }, 'Hi')?.kind).toBe('whatsapp');
  });
  it('returns null when nothing is configured', () => {
    expect(contactRoute({ whatsapp: null, email: 'TODO_EMAIL' }, 'Hi')).toBeNull();
  });
});
