// Links that open with the message already written, so a person sends a real note instead of
// staring at an empty composer. One place for the text, so WhatsApp and email say the same thing.

type Language = 'he' | 'en';

export function outreachMessage(input: { name?: string; company?: string; role?: string; senderName?: string; language: Language }) {
  const he = input.language === 'he';
  const who = input.name?.trim();
  const where = input.company?.trim() || input.role?.trim();
  const sender = input.senderName?.trim();
  const greeting = who ? (he ? `שלום ${who},` : `Hi ${who},`) : (he ? 'שלום,' : 'Hi,');
  const body = he
    ? `פניתי לגבי ${where || 'המשרה'} ורציתי לוודא שהפנייה הגיעה. אשמח לדעת מה הצעד הבא, ואם יש משהו שכדאי שאוסיף לפני שממשיכים.`
    : `I applied for ${where || 'the role'} and wanted to make sure my application arrived. I would be glad to hear what the next step is, and whether there is anything you would like me to add.`;
  const signature = sender ? (he ? `\n\nתודה,\n${sender}` : `\n\nThanks,\n${sender}`) : (he ? '\n\nתודה,' : '\n\nThanks,');
  return { greeting, body: `${greeting}\n\n${body}${signature}` };
}

export function outreachSubject(input: { company?: string; role?: string; language: Language }) {
  const he = input.language === 'he';
  const where = input.company?.trim() || input.role?.trim();
  return he ? `פנייה בנוגע ל${where || 'משרה'}` : `Following up on ${where || 'my application'}`;
}

export function mailtoHref(input: { email: string; subject: string; body: string }) {
  return `mailto:${encodeURIComponent(input.email)}?subject=${encodeURIComponent(input.subject)}&body=${encodeURIComponent(input.body)}`;
}

/** A local number keeps its trunk zero in the contact list; wa.me needs a country code instead.
 *  A number stored with a leading zero gets the account default (972: CARVIO is Israel-first);
 *  a number that already carries a country code, or the 00 international prefix, passes through. */
export const DEFAULT_COUNTRY_CODE = '972';

export function whatsappNumber(phone?: string) {
  const digits = (phone || '').replace(/[^\d]/g, '');
  if (!digits) return '';
  if (digits.startsWith('00')) return digits.slice(2);
  if (digits.startsWith('0')) return DEFAULT_COUNTRY_CODE + digits.replace(/^0+/, '');
  return digits.length >= 8 ? digits : '';
}

/** A missing number still opens WhatsApp with the text ready. */
export function whatsappHref(input: { phone?: string; text: string }) {
  return `https://wa.me/${whatsappNumber(input.phone)}?text=${encodeURIComponent(input.text)}`;
}
