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
    ? `פניתי לגבי ${where || 'המשרה'} ורציתי לוודא שהפנייה הגיעה. אשמח לדעת מה הצעד הבא, ואם יש משהו שכדאי שא�וסיף לפני שממשיכים.`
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

/** A phone number is digits only on wa.me; a missing one still opens WhatsApp with the text ready. */
export function whatsappHref(input: { phone?: string; text: string }) {
  const digits = (input.phone || '').replace(/[^\d]/g, '').replace(/^0+/, '');
  const number = digits.length >= 8 ? digits : '';
  return `https://wa.me/${number}?text=${encodeURIComponent(input.text)}`;
}
