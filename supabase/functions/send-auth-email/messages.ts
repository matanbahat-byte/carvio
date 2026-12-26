export type Mail = { to: string; subject: string; body: string; leg: string; action: string; keyMaterial: string };
export type MailConfig = { authOrigin: string; fallbackRedirect: string; allowedRedirects: ReadonlySet<string> };
const links: Record<string, readonly [string, string, string, string]> = {
  signup: ['Confirm your email', 'Confirm your email to finish creating your account.', 'אימות כתובת המייל', 'אמתו את כתובת המייל כדי להשלים את פתיחת החשבון.'],
  invite: ['Accept your invitation', 'Use this link to accept your invitation.', 'אישור ההזמנה', 'פתחו את הקישור לאישור ההזמנה.'],
  magiclink: ['Sign in securely', 'Use this link to sign in to your account.', 'כניסה מאובטחת', 'פתחו את הקישור כדי להיכנס לחשבון.'],
  email: ['Sign in securely', 'Use this link to sign in to your account.', 'כניסה מאובטחת', 'פתחו את הקישור כדי להיכנס לחשבון.'],
  recovery: ['Reset your password', 'Use this link to reset your password.', 'איפוס סיסמה', 'פתחו את הקישור לאיפוס הסיסמה.'],
  email_change: ['Confirm email change', 'Use this link to confirm the change to your account email.', 'אישור שינוי כתובת מייל', 'פתחו את הקישור לאישור השינוי בכתובת המייל של החשבון.'],
};
const notices: Record<string, readonly [string, string]> = {
  password_changed_notification: ['Your password changed.', 'הסיסמה לחשבון השתנתה.'],
  email_changed_notification: ['Your account email changed.', 'כתובת המייל של החשבון השתנתה.'],
  phone_changed_notification: ['Your account phone number changed.', 'מספר הטלפון של החשבון השתנה.'],
  identity_linked_notification: ['A sign-in identity was linked to your account.', 'אמצעי כניסה נוסף קושר לחשבון.'],
  identity_unlinked_notification: ['A sign-in identity was removed from your account.', 'אמצעי כניסה הוסר מהחשבון.'],
  mfa_factor_enrolled_notification: ['An extra verification method was added.', 'נוספה שיטת אימות נוספת לחשבון.'],
  mfa_factor_unenrolled_notification: ['An extra verification method was removed.', 'שיטת אימות נוספת הוסרה מהחשבון.'],
};
const object = (x: unknown): Record<string, unknown> => {
  if (!x || typeof x !== 'object' || Array.isArray(x)) throw new Error('invalid_event');
  return x as Record<string, unknown>;
};
const field = (x: unknown, max = 2048): string => {
  if (x == null) return '';
  if (typeof x !== 'string' || x.length > max) throw new Error('invalid_event');
  return x;
};
export function mailbox(input: unknown): string {
  const v = field(input, 254);
  if (!/^[a-zA-Z0-9.!#$%&'*+/=?^_`{|}~-]+@[a-zA-Z0-9-]+(?:\.[a-zA-Z0-9-]+)+$/.test(v) || /[\r\n]/.test(v)) {
    throw new Error('invalid_mailbox');
  }
  return v;
}
function supportedUrl(s: string): URL {
  const u = new URL(s);
  if (u.username || u.password || u.hash || (u.protocol !== 'https:' && !(u.protocol === 'http:' && ['localhost', '127.0.0.1'].includes(u.hostname)))) {
    throw new Error('invalid_redirect');
  }
  return u;
}
function redirectFor(raw: string, config: MailConfig): URL {
  const fallback = supportedUrl(config.fallbackRedirect);
  if (fallback.search) throw new Error('invalid_config');
  if (!config.allowedRedirects.has(fallback.origin + fallback.pathname)) throw new Error('invalid_config');
  if (!raw) return fallback;
  const redirect = supportedUrl(raw);
  if (!config.allowedRedirects.has(redirect.origin + redirect.pathname)) throw new Error('invalid_redirect');
  if ([...redirect.searchParams].some(([name, value]) => name !== 'lang' || !/^(he|en)$/.test(value)) || redirect.searchParams.getAll('lang').length > 1) throw new Error('invalid_redirect');
  return redirect;
}
function locale(meta: unknown, redirect: URL): 'en' | 'he' | 'both' {
  const m = meta && typeof meta === 'object' ? meta as Record<string, unknown> : {};
  for (const hint of [redirect.searchParams.get('lang'), m.locale, m.i18n, m.language]) {
    if (typeof hint !== 'string') continue;
    const l = hint.toLowerCase().split(/[-_]/, 1)[0];
    if (l === 'he' || l === 'iw') return 'he';
    if (l === 'en') return 'en';
  }
  return 'both';
}
function copy(language: 'en' | 'he' | 'both', en: string, he: string): string {
  return language === 'he' ? he : language === 'en' ? en : `${en}\n${he}`;
}
function verifyUrl(config: MailConfig, type: string, hash: string, redirect: URL): string {
  if (!hash || !/^[A-Za-z0-9._~-]{8,512}$/.test(hash)) throw new Error('invalid_token_hash');
  const origin = supportedUrl(config.authOrigin);
  if (origin.pathname !== '/' || origin.search) throw new Error('invalid_config');
  const url = new URL('/auth/v1/verify', origin.origin);
  url.searchParams.set('token', hash);
  url.searchParams.set('type', type);
  url.searchParams.set('redirect_to', redirect.toString());
  return url.toString();
}
export function mailFor(raw: unknown, config: MailConfig, webhookId: string): Mail[] {
  const event = object(raw); const user = object(event.user); const data = object(event.email_data);
  const type = field(data.email_action_type, 80); const original = mailbox(user.email);
  const redirect = redirectFor(field(data.redirect_to), config); const language = locale(user.user_metadata, redirect);
  const footer = copy(language, 'If you did not request this, ignore this email.', 'אם לא ביקשתם זאת, אפשר להתעלם מהודעה זו.');
  const hash = field(data.token_hash, 512); const hashNew = field(data.token_hash_new, 512);
  const token = field(data.token, 32); const tokenNew = field(data.token_new, 32);
  const key = (to: string, leg: string, stable: string) => JSON.stringify([type, leg, to.toLowerCase(), stable]);
  if (Object.hasOwn(notices, type)) {
    const [en, he] = notices[type];
    return [{ to: original, subject: `CARVIO: ${copy(language, 'Account notice', 'עדכון בחשבון').replace('\n', ' / ')}`, body: `${copy(language, en, he)}\n\n${copy(language, 'If this was not you, please review your account.', 'אם לא ביצעתם את השינוי, בדקו את החשבון.')}`, leg: 'notice', action: type, keyMaterial: key(original, 'notice', webhookId) }];
  }
  if (type === 'reauthentication') {
    if (!/^\d{6,12}$/.test(token)) throw new Error('invalid_otp');
    return [{ to: original, subject: `CARVIO: ${copy(language, 'Verification code', 'קוד אימות').replace('\n', ' / ')}`, body: `${copy(language, 'Your verification code:', 'קוד האימות שלכם:')}\n${token}\n\n${footer}`, leg: 'reauthentication', action: type, keyMaterial: key(original, 'reauthentication', webhookId) }];
  }
  if (!Object.hasOwn(links, type)) throw new Error('unknown_action');
  const [subEn, bodyEn, subHe, bodyHe] = links[type];
  const subject = `CARVIO: ${copy(language, subEn, subHe).replace('\n', ' / ')}`;
  const make = (to: string, leg: string, value: string) => ({ to, leg, action: type, subject, body: `${copy(language, bodyEn, bodyHe)}\n\n${verifyUrl(config, type, value, redirect)}\n\n${footer}`, keyMaterial: key(to, leg, value) });
  if (type !== 'email_change') return [make(original, 'primary', hash)];
  const next = mailbox(user.new_email);
  if (hashNew) {
    if (!(token && tokenNew && hash)) throw new Error('invalid_email_change');
    return [make(original, 'current', hashNew), make(next, 'new', hash)];
  }
  if (!(token || tokenNew) || !hash) throw new Error('invalid_email_change');
  return [make(next, 'new', hash)];
}
