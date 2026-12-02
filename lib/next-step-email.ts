// Server-side composition of the next-day reminder. No provider, no tracking pixels, no personal data beyond an optional first name and role.
import {RADAR_PUBLIC_ORIGIN} from './job-radar-email.ts';
type Language = 'he' | 'en';
export type NextStepEmailInput = {language: Language; displayName?: string; role?: string; unsubscribeToken?: string; origin?: string};
const escape = (s: string) => s.replace(/[&<>"']/g, c => ({'&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'}[c]!));
const clean = (s: string | undefined, n: number) => s?.replace(/[\r\n\u0000-\u001f]/g, ' ').trim().slice(0, n) || '';
const TOKEN = /^[a-f0-9]{8}(?:-[a-f0-9]{4}){3}-[a-f0-9]{12}$/i;
export function renderNextStepEmail(input: NextStepEmailInput): {subject: string; html: string; text: string; unsubscribeUrl?: string} {
  const base = input.origin ?? RADAR_PUBLIC_ORIGIN;
  if (base !== RADAR_PUBLIC_ORIGIN && !/^http:\/\/127\.0\.0\.1:\d{1,5}$/.test(base)) throw new Error('Unapproved CARVIO origin');
  const he = input.language === 'he';
  const language: Language = he ? 'he' : 'en';
  const t = (a: string, b: string) => he ? a : b;
  const name = clean(input.displayName, 80);
  const role = clean(input.role, 80);
  const greeting = t(name ? `שלום ${name},` : 'שלום,', name ? `Hi ${name},` : 'Hi,');
  const subject = t('הצעד הבא שלך להיום | CARVIO', 'Your next step for today | CARVIO');
  const title = t('צעד אחד קטן להיום מקדם את החיפוש שלך', 'One small step today moves your search forward');
  const intro = role
    ? t(`אפשר לחזור ל־CARVIO, לבדוק משרות חדשות ל־${role} ולבחור את הצעד הבא. צעד אחד מספיק להיום.`, `Come back to CARVIO, check new jobs for ${role}, and pick your next step. One step is enough for today.`)
    : t('אפשר לחזור ל־CARVIO, לשמור משרה, להתאים קורות חיים או לבדוק משרות חדשות. צעד אחד מספיק להיום.', 'Come back to CARVIO to save a job, tailor your CV or check new jobs. One step is enough for today.');
  const cta = t('להמשיך ב־CARVIO', 'Continue in CARVIO');
  const open = `${base}/find?lang=${language}`;
  const token = input.unsubscribeToken && TOKEN.test(input.unsubscribeToken) ? input.unsubscribeToken : undefined;
  const stop = token ? `${base}/radar/unsubscribe?t=${token}&lang=${language}` : `${base}/radar/preferences?lang=${language}&action=stop`;
  const footer = t('קיבלת את המייל הזה כי ביקשת תזכורות או הגדרת התראות משרות ב־CARVIO. אפשר פשוט להשיב למייל הזה, נשמח לשמוע ממך. אפשר להפסיק בכל רגע, וההפסקה חלה על כל המיילים מ־CARVIO.', 'You got this email because you asked for reminders or set up job alerts on CARVIO. Just reply to this email, we would love to hear from you. You can stop any time, and stopping covers all CARVIO emails.');
  const stopLabel = t('הפסקת מיילים בלחיצה אחת', 'Unsubscribe in one click');
  const html = `<!doctype html><html lang="${language}" dir="${he ? 'rtl' : 'ltr'}"><head><meta charset="utf-8"/><meta name="viewport" content="width=device-width,initial-scale=1"/><title>${escape(subject)}</title></head><body style="margin:0;padding:0;background:#f0faf7;color:#134e4a;font-family:Arial,Helvetica,sans-serif;-webkit-text-size-adjust:100%"><table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="background:#f0faf7"><tr><td align="center" style="padding:24px 8px"><table role="presentation" width="100%" cellspacing="0" cellpadding="0" dir="${he ? 'rtl' : 'ltr'}" style="max-width:600px;background:#f0fdfa;border:1px solid #b9e5dc;border-radius:18px;text-align:${he ? 'right' : 'left'}"><tr><td style="padding:28px 24px 24px;background:#ccfbf1;border-radius:18px 18px 0 0"><p dir="ltr" style="margin:0;font-size:23px;letter-spacing:2px;color:#0f766e;font-weight:bold">CARVIO</p></td></tr><tr><td style="padding:28px 24px 8px;overflow-wrap:anywhere"><p style="margin:0 0 12px;font-size:16px;line-height:1.7">${escape(greeting)}</p><h1 style="margin:0 0 14px;font-size:27px;line-height:1.4;color:#134e4a">${escape(title)}</h1><p style="margin:0 0 22px;font-size:16px;line-height:1.8;color:#375c57">${escape(intro)}</p><a href="${escape(open)}" style="display:inline-block;background:#0f766e;color:#ffffff;text-decoration:none;border-radius:8px;padding:12px 18px;font-size:15px;font-weight:bold;line-height:1.5">${escape(cta)}</a></td></tr><tr><td style="padding:24px 24px 28px;font-size:13px;line-height:1.9;color:#375c57"><p style="margin:0 0 12px">${escape(footer)}</p><a href="${escape(stop)}" style="display:inline-block;padding:8px 0;color:#0f766e;text-decoration:underline">${escape(stopLabel)}</a></td></tr></table></td></tr></table></body></html>`;
  const text = [greeting, title, intro, `${cta}: ${open}`, footer, `${stopLabel}: ${stop}`].join('\n\n');
  return {subject, html, text, ...(token ? {unsubscribeUrl: `${base}/api/radar/unsubscribe?t=${token}`} : {})};
}
