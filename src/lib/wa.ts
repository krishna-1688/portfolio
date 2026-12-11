/** WhatsApp and email link builders. Nothing is ever sent by the site itself. */

export const isWaNumber = (digits: string | null | undefined): digits is string =>
  !!digits && /^\d{8,15}$/.test(digits);

export const isEmail = (v: string | null | undefined): v is string =>
  !!v && /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(v);

/** https://wa.me/<digits>?text=<message> (encodeURIComponent keeps emoji, Tamil and newlines safe). */
export function waLink(digits: string, text: string): string {
  if (!isWaNumber(digits)) throw new Error(`Invalid WhatsApp number: ${digits}`);
  return text ? `https://wa.me/${digits}?text=${encodeURIComponent(text)}` : `https://wa.me/${digits}`;
}

/** mailto: with subject and body, encoded with %20 (not +) so every mail app reads it. */
export function mailLink(email: string, subject: string, body: string): string {
  if (!isEmail(email)) throw new Error(`Invalid email: ${email}`);
  const q = [subject && `subject=${encodeURIComponent(subject)}`, body && `body=${encodeURIComponent(body)}`].filter(Boolean).join('&');
  return `mailto:${email}${q ? `?${q}` : ''}`;
}

export type ContactRoute = { kind: 'whatsapp' | 'email'; href: string } | null;

/** WhatsApp if a number is configured, otherwise email, otherwise null (UI hides the button). */
export function contactRoute(cfg: { whatsapp: string | null; email: string | null }, text: string, subject = ''): ContactRoute {
  if (isWaNumber(cfg.whatsapp)) return { kind: 'whatsapp', href: waLink(cfg.whatsapp, text) };
  if (isEmail(cfg.email)) return { kind: 'email', href: mailLink(cfg.email, subject, text) };
  return null;
}
