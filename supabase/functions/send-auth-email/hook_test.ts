import { Webhook } from 'standardwebhooks';
import { deepStrictEqual, match, ok, rejects, strictEqual, throws } from 'node:assert/strict';
import { authMailHook, type Claim, type FinalState, type HookMetric, type Store } from './hook.ts';
import { gmailSender, mimeRaw, type Fetch, type Sender } from './gmail.ts';
import { mailFor } from './messages.ts';
import { postgresStore } from './store.ts';

// Fake test credentials only; tests deny all network permissions.
const secret = btoa('01234567890123456789012345678901');
const domain = 'https://auth.example.test';
const callback = 'https://carvio.example.test/auth/callback';
const config = { signatureSecret: `v1,whsec_${secret}`, dedupeSecret: 'test-dedupe-key-never-used-in-production-1',
  mail: { authOrigin: domain, fallbackRedirect: callback, allowedRedirects: new Set([callback]) } };
const regular = { user: { email: 'check1@example.test', user_metadata: {} }, email_data: {
  email_action_type: 'signup', token_hash: 'pkce_test_signup_hash', token: '123456', redirect_to: callback,
} };
const wh = new Webhook(secret);
function request(body: unknown = regular, id = 'msg_fixture', signedAt = new Date(), modifyAfterSignature = false): Request {
  const raw = JSON.stringify(body);
  return new Request(`${domain}/functions/v1/send-auth-email`, { method: 'POST', body: modifyAfterSignature ? raw.replace('check1', 'other1') : raw, headers: {
    'webhook-id': id, 'webhook-timestamp': String(Math.floor(signedAt.valueOf() / 1000)), 'webhook-signature': wh.sign(id, signedAt, raw),
  } });
}
class MemoryStore implements Store {
  rows = new Map<string, { attempt: string; state: FinalState | 'reserved'; actor: string }>();
  n = 0;
  max = Infinity;
  failFinish = false;
  claim(key: string, actor: string, attempt: string): Promise<Claim> {
    const row = this.rows.get(key);
    if (row && row.state !== 'retryable') return Promise.resolve(row.state === 'reserved' ? 'busy' : row.state);
    if (this.n >= this.max) return Promise.resolve('limited');
    this.n++; this.rows.set(key, { actor, attempt, state: 'reserved' });
    return Promise.resolve('reserved');
  }
  finish(key: string, attempt: string, state: FinalState): Promise<boolean> {
    if (this.failFinish) return Promise.resolve(false);
    const row = this.rows.get(key);
    if (!row || row.attempt !== attempt || row.state !== 'reserved') return Promise.resolve(false);
    this.rows.set(key, { ...row, state }); return Promise.resolve(true);
  }
}
Deno.test('5 signed synthetic signups in one run; both languages and no sensitive telemetry', async () => {
  const store = new MemoryStore(); const metrics: HookMetric[] = [];
  const sent: Parameters<Sender>[0][] = []; const emitted: unknown[] = [];
  const handler = authMailHook(config, store, (m) => { sent.push(m); return Promise.resolve('sent'); }, (m, fields) => { metrics.push(m); emitted.push(fields); });
  for (let n = 1; n <= 5; n++) {
    const body = { user: { email: `check${n}@example.test` }, email_data: { ...regular.email_data,
      token_hash: `pkce_test_hash_number_${n}`, redirect_to: `${callback}?lang=${n % 2 === 1 ? 'he' : 'en'}` } };
    const response = await handler(request(body, `event-${n}`));
    strictEqual(response.status, 200); deepStrictEqual(await response.json(), {});
  }
  strictEqual(sent.length, 5);
  match(sent[0].subject, /אימות/); match(sent[1].subject, /Confirm/);
  const link = new URL(sent[0].body.split('\n\n')[1]);
  strictEqual(link.origin, domain); strictEqual(link.pathname, '/auth/v1/verify');
  strictEqual(link.searchParams.get('type'), 'signup');
  strictEqual(link.searchParams.get('redirect_to'), `${callback}?lang=he`);
  strictEqual(metrics.every(x => x === 'accepted_by_gmail'), true);
  deepStrictEqual(emitted[0], { transport: 'gmail_api', auth_action: 'signup', mail_leg: 'primary' });
  ok(!JSON.stringify(emitted).includes('@example.test') && !JSON.stringify(emitted).includes('pkce_test'));
  const persisted = JSON.stringify([...store.rows]);
  ok(!persisted.includes('@example.test') && !persisted.includes('pkce_test') && !persisted.includes('redirect_to'));
  ok([...store.rows.keys()].every(k => /^[0-9a-f]{64}$/.test(k)));
});
Deno.test('tampered, absent and expired webhook signatures cause no mail or database writes', async () => {
  const store = new MemoryStore(); let sends = 0;
  const hook = authMailHook(config, store, () => { sends++; return Promise.resolve('sent'); });
  for (const req of [request(regular, 'changed', new Date(), true), request(regular, 'stale', new Date(Date.now() - 10 * 60 * 1000)),
    new Request('https://example.test/', { method: 'POST', body: JSON.stringify(regular) })]) strictEqual((await hook(req)).status, 401);
  strictEqual(sends, 0); strictEqual(store.rows.size, 0);
});
Deno.test('deny unknown actions, unlisted redirect and invalid address', async () => {
  const store = new MemoryStore();
  const hook = authMailHook(config, store, () => { throw new Error('must not send'); });
  for (const entry of [{ ...regular, user: { email: 'one@example.test\r\nBcc: two@example.test' } },
    { ...regular, email_data: { ...regular.email_data, email_action_type: 'unrecognized' } },
    { ...regular, email_data: { ...regular.email_data, redirect_to: 'https://unlisted.example.test/auth/callback' } }]) {
    strictEqual((await hook(request(entry))).status, 422);
  }
  strictEqual(store.rows.size, 0);
});
Deno.test('support both secure email changes with reversed hash pairing; insecure change sends just the new address', () => {
  const email_change = { user: { email: 'old@example.test', new_email: 'new@example.test' }, email_data: {
    email_action_type: 'email_change', token: '111111', token_new: '222222', token_hash: 'hash_for_new_addr', token_hash_new: 'hash_for_old_addr', redirect_to: callback,
  } };
  const after = mailFor(email_change, config.mail, 'fixture');
  strictEqual(after.length, 2); strictEqual(after[0].to, 'old@example.test'); match(after[0].body, /token=hash_for_old_addr/);
  strictEqual(after[1].to, 'new@example.test'); match(after[1].body, /token=hash_for_new_addr/);
  const insecure = mailFor({ ...email_change, email_data: { ...email_change.email_data, token_hash_new: '', token_new: '' } }, config.mail, 'fixture2');
  strictEqual(insecure.length, 1); strictEqual(insecure[0].to, 'new@example.test'); match(insecure[0].body, /token=hash_for_new_addr/);
});
Deno.test('recovery, magic link, reauth and notification generate distinct safe messages', () => {
  for (const action of ['signup','invite','magiclink','email','recovery','reauthentication','password_changed_notification','email_changed_notification',
    'phone_changed_notification','identity_linked_notification','identity_unlinked_notification','mfa_factor_enrolled_notification','mfa_factor_unenrolled_notification']) {
    const [m] = mailFor({ ...regular, email_data: { ...regular.email_data, email_action_type: action } }, config.mail, 'test-hook');
    if (action.endsWith('_notification')) ok(!m.body.includes('pkce_test_signup_hash') && !m.body.includes('123456'));
    else if (action === 'reauthentication') { match(m.body, /123456/); ok(!m.body.includes('/auth/v1/verify')); }
    else { match(m.body, new RegExp(`type=${action}`)); ok(!m.body.includes('123456')); }
  }
});
Deno.test('concurrent retries, sent dedupe and intentional resend with new Auth token', async () => {
  const store = new MemoryStore(); let sent = 0;
  let unblock!: () => void; let entered!: () => void;
  const waiter = new Promise<void>(resolve => { unblock = resolve; });
  const start = new Promise<void>(resolve => { entered = resolve; });
  const hook = authMailHook(config, store, async () => { sent++; entered(); await waiter; return 'sent'; });
  const first = hook(request()); await start;
  strictEqual((await hook(request(regular, 'retry-with-other-event-id'))).status, 422);
  unblock(); strictEqual((await first).status, 200);
  strictEqual((await hook(request())).status, 200); strictEqual(sent, 1);
  strictEqual((await hook(request({ ...regular, email_data: { ...regular.email_data, token_hash: 'pkce_fresh_token_on_resend' } }))).status, 200);
  strictEqual(sent, 2);
});
Deno.test('two-leg partial success retries only the leg safely rejected by provider rate limits', async () => {
  const store = new MemoryStore(); const calls: string[] = []; let fail = true;
  const mail = { user: { email: 'old@example.test', new_email: 'new@example.test' }, email_data: { email_action_type: 'email_change', token: '111111', token_new: '222222', token_hash: 'hash_in_step_new', token_hash_new: 'hash_in_step_old' } };
  const hook = authMailHook(config, store, m => { calls.push(m.to); return Promise.resolve(m.leg === 'new' && fail ? 'provider_rate_limit' : 'sent'); });
  const first = await hook(request(mail)); strictEqual(first.status, 503); strictEqual(first.headers.get('retry-after'), '1');
  fail = false; strictEqual((await hook(request(mail))).status, 200);
  deepStrictEqual(calls.sort(), ['new@example.test', 'new@example.test', 'old@example.test']);
});
Deno.test('hold uncertain deliveries and lost acknowledgements; no provider replay', async () => {
  for (const loseFinish of [false, true]) {
    const store = new MemoryStore(); store.failFinish = loseFinish; let sends = 0;
    const hook = authMailHook(config, store, () => { sends++; return Promise.resolve(loseFinish ? 'sent' : 'delivery_ambiguous'); });
    const res = await hook(request()); strictEqual(res.status, 422); strictEqual(res.headers.get('retry-after'), null);
    strictEqual((await hook(request())).status, 422); strictEqual(sends, 1);
  }
});
Deno.test('Gmail OAuth caching/refresh, UTF-8 MIME and mail endpoint authorization', async () => {
  let now = 10_000; let refreshCount = 0; let sendCount = 0;
  const fetcher: Fetch = (input, opts) => {
    if (String(input) === 'https://oauth2.googleapis.com/token') {
      refreshCount++; match(String(opts?.body), /grant_type=refresh_token/);
      return Promise.resolve(Response.json({ access_token: 'fake_cached_oauth_value', expires_in: 61, token_type: 'Bearer' }));
    }
    strictEqual(String(input), 'https://gmail.googleapis.com/gmail/v1/users/me/messages/send'); sendCount++;
    strictEqual(new Headers(opts?.headers).get('authorization'), 'Bearer fake_cached_oauth_value');
    const raw = JSON.parse(String(opts?.body)).raw as string; const mime = atob(raw.replaceAll('-', '+').replaceAll('_', '/'));
    match(mime, /=\?UTF-8\?B\?/); match(mime, /To: check1@example.test/); match(mime, /text\/plain; charset=UTF-8/);
    const decodedBody = new TextDecoder().decode(Uint8Array.from(atob(mime.split('\r\n\r\n')[1].trim()), c => c.charCodeAt(0)));
    match(decodedBody, /כתובת המייל/);
    return Promise.resolve(Response.json({ id: 'mock_delivery_id' }));
  };
  const sender = gmailSender({ sender: 'qa@example.test', clientId: 'mock-client', clientSecret: 'fake-secret', refreshToken: 'fake-refresh' }, fetcher, () => now);
  const [m] = mailFor(regular, config.mail, 'fixture');
  const signal = new AbortController().signal;
  strictEqual(await sender(m, signal), 'sent'); strictEqual(await sender(m, signal), 'sent'); strictEqual(refreshCount, 1);
  now += 1100;
  strictEqual(await sender(m, signal), 'sent'); strictEqual(refreshCount, 2); strictEqual(sendCount, 3);
  throws(() => mimeRaw({ ...m, to: 'qa@example.test\nBcc: extra@example.test' }, 'qa@example.test'));
});
Deno.test('mock errors, time limit and fixed public error copy', async () => {
  const store = new MemoryStore(); const events: string[] = [];
  const timeoutSender: Sender = (_, signal) => new Promise(resolve => signal.addEventListener('abort', () => resolve('delivery_ambiguous'), { once: true }));
  const hook = authMailHook({ ...config, timeMs: 180, sendTimeMs: 45 }, store, timeoutSender, n => events.push(n));
  const start = performance.now();
  const res = await hook(request()); strictEqual(res.status, 422); ok(performance.now() - start < 600);
  ok(!(await res.text()).includes('check1')); deepStrictEqual(events, ['delivery_uncertain']);
  const fresh = new MemoryStore(); fresh.max = 0;
  const blocked = authMailHook(config, fresh, () => Promise.reject(new Error('must not call')));
  strictEqual((await blocked(request())).status, 429);
});
Deno.test('Postgres adapter calls only designated RPCs and does not forward PII', async () => {
  const fetcher: Fetch = (input, opts) => {
    const url = new URL(String(input)); strictEqual(url.origin, domain);
    match(url.pathname, /^\/rest\/v1\/rpc\/carvio_auth_mail_(claim|finish)$/);
    ok(!String(opts?.body).includes('@'));
    return Promise.resolve(Response.json(url.pathname.endsWith('_claim') ? 'reserved' : true));
  };
  const db = postgresStore({ supabaseUrl: domain, serviceRole: 'fake-service-key', hourlyLimit: 10, dailyLimit: 20, perRecipient15Min: 4 }, fetcher);
  const signal = new AbortController().signal; const id = crypto.randomUUID();
  strictEqual(await db.claim('a'.repeat(64), 'b'.repeat(64), id, signal), 'reserved');
  strictEqual(await db.finish('a'.repeat(64), id, 'sent', signal), true);
  const broken = postgresStore({ supabaseUrl: domain, serviceRole: 'fake-service-key', hourlyLimit: 10, dailyLimit: 20, perRecipient15Min: 4 }, () => Promise.resolve(new Response('fake diagnostic', { status: 500 })));
  await rejects(broken.claim('a'.repeat(64), 'b'.repeat(64), id, signal), /auth_mail_state_unavailable/);
});
