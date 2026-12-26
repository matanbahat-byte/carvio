import { mailbox, type Mail } from './messages.ts';
export type Fetch = typeof fetch;
export type Outcome = 'sent' | 'refresh_unavailable' | 'refresh_rejected' | 'provider_rate_limit' | 'provider_rejected' | 'delivery_ambiguous';
export type GmailConfig = { sender: string; clientId: string; clientSecret: string; refreshToken: string };
const encoder = new TextEncoder();
function base64(s: string): string {
  const bytes = encoder.encode(s);
  let raw = '';
  for (const n of bytes) raw += String.fromCharCode(n);
  return btoa(raw);
}
function encodedSubject(subject: string): string {
  const parts: string[] = []; let current = '';
  for (const char of subject) {
    if (encoder.encode(current + char).length > 36) { parts.push(current); current = ''; }
    current += char;
  }
  if (current) parts.push(current);
  return parts.map(p => `=?UTF-8?B?${base64(p)}?=`).join('\r\n ');
}
export function mimeRaw(mail: Pick<Mail, 'to' | 'subject' | 'body'>, sender: string): string {
  const msg = [
    `From: CARVIO <${mailbox(sender)}>`, `To: ${mailbox(mail.to)}`, `Subject: ${encodedSubject(mail.subject)}`,
    'MIME-Version: 1.0', 'Content-Type: text/plain; charset=UTF-8', 'Content-Transfer-Encoding: base64', '',
    base64(mail.body).match(/.{1,76}/g)?.join('\r\n') ?? '', '',
  ].join('\r\n');
  return base64(msg).replaceAll('+', '-').replaceAll('/', '_').replace(/=+$/, '');
}
export type Sender = (mail: Mail, signal: AbortSignal) => Promise<Outcome>;
export function gmailSender(config: GmailConfig, fetcher: Fetch = fetch, now: () => number = Date.now): Sender {
  mailbox(config.sender);
  if (!(config.clientId && config.clientSecret && config.refreshToken)) throw new Error('missing_oauth_config');
  let cached: { value: string; until: number } | null = null;
  let refreshing: { signal: AbortSignal; promise: Promise<string | Outcome> } | null = null;
  async function refresh(signal: AbortSignal): Promise<string | Outcome> {
    if (cached && cached.until > now()) return cached.value;
    // Share only within the same invocation deadline, not with another request's signal.
    if (refreshing?.signal === signal) return refreshing.promise;
    const pending = (async () => {
      try {
        const response = await fetcher('https://oauth2.googleapis.com/token', {
          method: 'POST', redirect: 'error', signal,
          body: new URLSearchParams({ client_id: config.clientId, client_secret: config.clientSecret, refresh_token: config.refreshToken, grant_type: 'refresh_token' }),
        });
        if (!response.ok) {
          await response.body?.cancel().catch(() => {});
          return response.status === 429 || response.status >= 500 ? 'refresh_unavailable' : 'refresh_rejected';
        }
        const body: { access_token?: unknown; expires_in?: unknown; token_type?: unknown } = await response.json();
        if (typeof body.access_token !== 'string' || !/^[A-Za-z0-9._~-]{12,4096}$/.test(body.access_token) ||
            typeof body.expires_in !== 'number' || !Number.isFinite(body.expires_in) || body.expires_in <= 0 ||
            (body.token_type != null && String(body.token_type).toLowerCase() !== 'bearer')) return 'refresh_rejected';
        const lifetime = Math.max(0, Math.min(3600, body.expires_in) - 60) * 1000;
        cached = { value: body.access_token, until: now() + lifetime };
        return body.access_token;
      } catch { return 'refresh_unavailable'; }
    })();
    refreshing = { signal, promise: pending };
    try { return await pending; } finally { if (refreshing?.promise === pending) refreshing = null; }
  }
  return async (mail, signal) => {
    const token = await refresh(signal);
    if (token === 'refresh_unavailable' || token === 'refresh_rejected') return token;
    if (signal.aborted) return 'refresh_unavailable';
    try {
      const response = await fetcher('https://gmail.googleapis.com/gmail/v1/users/me/messages/send', {
        method: 'POST', redirect: 'error', signal, headers: { authorization: `Bearer ${token}`, 'content-type': 'application/json' },
        body: JSON.stringify({ raw: mimeRaw(mail, config.sender) }),
      });
      // No response body enters logs, durable state or HTTP error messages.
      void response.body?.cancel().catch(() => {});
      if (response.ok) return 'sent';
      if (response.status === 429) return 'provider_rate_limit';
      if (response.status === 401) { cached = null; return 'refresh_rejected'; }
      if (response.status >= 500 || response.status === 408) return 'delivery_ambiguous';
      return 'provider_rejected';
    } catch { return 'delivery_ambiguous'; }
  };
}
