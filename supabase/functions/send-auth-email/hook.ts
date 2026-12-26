import { Webhook } from 'standardwebhooks';
import { mailFor, type Mail, type MailConfig } from './messages.ts';
import type { Outcome, Sender } from './gmail.ts';

export type Claim = 'reserved' | 'sent' | 'busy' | 'ambiguous' | 'rejected' | 'limited';
export type FinalState = 'sent' | 'retryable' | 'ambiguous' | 'rejected';
export interface Store {
  claim(key: string, actor: string, attempt: string, signal: AbortSignal): Promise<Claim>;
  finish(key: string, attempt: string, state: FinalState, signal: AbortSignal): Promise<boolean>;
}
export type HookMetric = 'accepted_by_gmail' | 'duplicates_suppressed' | 'delivery_uncertain' | 'send_rejected' | 'oauth_refresh_failed' | 'rate_limited' | 'invalid_signature' | 'invalid_payload' | 'storage_unavailable';
export type HookMetricFields = { transport: 'gmail_api'; auth_action?: string; mail_leg?: string };
export type HookConfig = { signatureSecret: string; dedupeSecret: string; mail: MailConfig; timeMs?: number; sendTimeMs?: number };
const encoder = new TextEncoder();
const maxBody = 192 * 1024;
const maxSignatureHeader = 1024;
const contentType = { 'content-type': 'application/json', 'cache-control': 'no-store' };
function failure(http: number, retry = false): Response {
  const headers = retry ? { ...contentType, 'retry-after': '1' } : contentType;
  // Supabase shows hook messages to clients. Never include internal diagnostics here.
  return Response.json({ error: { http_code: http, message: 'Unable to send the authentication email. Please try again later.' } }, { status: http, headers });
}
async function readBounded(request: Request, signal: AbortSignal): Promise<string> {
  const rawSize = request.headers.get('content-length');
  if (rawSize !== null && (!/^\d{1,8}$/.test(rawSize) || Number(rawSize) > maxBody)) throw new Error('oversize');
  if (!request.body) throw new Error('missing_body');
  const reader = request.body.getReader();
  const decoder = new TextDecoder('utf-8', { fatal: true });
  let size = 0; let out = '';
  const stop = () => { void reader.cancel().catch(() => {}); };
  signal.addEventListener('abort', stop, { once: true });
  try {
    while (!signal.aborted) {
      const { done, value } = await reader.read();
      if (done) {
        if (signal.aborted) break;
        return out + decoder.decode();
      }
      size += value.length;
      if (size > maxBody) throw new Error('oversize');
      out += decoder.decode(value, { stream: true });
    }
    throw new Error('deadline');
  } finally { signal.removeEventListener('abort', stop); stop(); }
}
async function fingerprints(secret: CryptoKey, mail: Mail): Promise<[string, string]> {
  const digest = async (namespace: string, value: string) => Array.from(
    new Uint8Array(await crypto.subtle.sign('HMAC', secret, encoder.encode(`${namespace}\0${value}`))),
    x => x.toString(16).padStart(2, '0'),
  ).join('');
  return Promise.all([digest('delivery', mail.keyMaterial), digest('recipient', mail.to.toLowerCase())]);
}
function classify(outcome: Outcome): { state: FinalState; metric: HookMetric; result: Claim | 'retryable' } {
  switch (outcome) {
    case 'sent': return { state: 'sent', metric: 'accepted_by_gmail', result: 'sent' };
    case 'provider_rate_limit': return { state: 'retryable', metric: 'rate_limited', result: 'retryable' };
    case 'refresh_unavailable': return { state: 'retryable', metric: 'oauth_refresh_failed', result: 'retryable' };
    case 'refresh_rejected': return { state: 'rejected', metric: 'oauth_refresh_failed', result: 'rejected' };
    case 'delivery_ambiguous': return { state: 'ambiguous', metric: 'delivery_uncertain', result: 'ambiguous' };
    case 'provider_rejected': return { state: 'rejected', metric: 'send_rejected', result: 'rejected' };
  }
}
export function authMailHook(config: HookConfig, store: Store, send: Sender, metric: (n: HookMetric, fields: HookMetricFields) => void = () => {}): (request: Request) => Promise<Response> {
  if (config.dedupeSecret.length < 32 || !config.signatureSecret) throw new Error('missing_hook_config');
  const wh = new Webhook(config.signatureSecret.replace(/^v1,whsec_/, ''));
  const key = crypto.subtle.importKey('raw', encoder.encode(config.dedupeSecret), { name: 'HMAC', hash: 'SHA-256' }, false, ['sign']);
  const log = (name: HookMetric, mail?: Mail) => { try { metric(name, { transport: 'gmail_api', ...(mail ? { auth_action: mail.action, mail_leg: mail.leg } : {}) }); } catch { /* Metrics never affect mail. */ } };
  return async request => {
    if (request.method !== 'POST') return failure(405);
    const overall = AbortSignal.any([request.signal, AbortSignal.timeout(config.timeMs ?? 4100)]);
    const sendSignal = AbortSignal.any([overall, AbortSignal.timeout(config.sendTimeMs ?? 3350)]);
    const ids = ['webhook-id', 'webhook-timestamp', 'webhook-signature'] as const;
    const head = Object.fromEntries(ids.map(k => [k, request.headers.get(k) ?? '']));
    if (ids.some(k => !head[k] || head[k].length > maxSignatureHeader)) { log('invalid_signature'); return failure(401); }
    let body: string;
    try { body = await readBounded(request, sendSignal); } catch { log('invalid_payload'); return failure(400); }
    let verified: unknown;
    try { verified = wh.verify(body, head); } catch { log('invalid_signature'); return failure(401); }
    let mails: Mail[];
    try { mails = mailFor(verified, config.mail, head['webhook-id']); } catch { log('invalid_payload'); return failure(422); }
    const results = await Promise.all(mails.map(async (mail) => {
      let id: string; let claim: Claim; const attempt = crypto.randomUUID();
      try {
        const [fingerprint, actor] = await fingerprints(await key, mail); id = fingerprint;
        claim = await store.claim(id, actor, attempt, sendSignal);
      } catch { log('storage_unavailable', mail); return 'retryable' as const; }
      if (claim !== 'reserved') {
        if (claim === 'sent' || claim === 'busy') log('duplicates_suppressed', mail);
        if (claim === 'limited') log('rate_limited', mail);
        return claim;
      }
      let result: ReturnType<typeof classify>;
      if (sendSignal.aborted) result = { state: 'retryable', metric: 'storage_unavailable', result: 'retryable' };
      else {
        try { result = classify(await send(mail, sendSignal)); }
        catch { result = classify('delivery_ambiguous'); }
      }
      log(result.metric, mail);
      try {
        if (!await store.finish(id, attempt, result.state, overall)) throw new Error('lost_claim');
      } catch {
        // The durable reservation remains. Never issue a second mail after a potentially successful send.
        log('storage_unavailable', mail); return 'ambiguous' as const;
      }
      return result.result;
    }));
    if (results.every(r => r === 'sent')) return Response.json({}, { status: 200, headers: contentType });
    if (results.includes('ambiguous') || results.includes('busy') || results.includes('rejected')) return failure(422);
    if (results.includes('limited')) return failure(429, true);
    return failure(503, true);
  };
}
