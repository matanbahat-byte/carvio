import assert from 'node:assert/strict';
import { test } from 'node:test';
import { classifySignupFailure, signupAuthorityEvents } from '../lib/signup-funnel.ts';
import { createSignupTrace, SIGNUP_REHEARSAL_KEY, beginSignup } from '../lib/signup-funnel-browser.ts';
import { readSignupIntent, readSignupResult, SIGNUP_INTENT_COOKIE, SIGNUP_RESULT_COOKIE, signupCallbackSuccess, signupCallbackFailure, signupRehearsalEnabled } from '../lib/signup-funnel-callback.ts';

const token = '1c5fb476-eebe-47f4-88dd-d1c16ea8b608';
const testAccount = 'qa-account@example.test';
const person = 'example-user@example.test';
function fixture() {
  const state = new Map();
  let clock = 17;
  const trace = createSignupTrace({ getItem: key => state.get(key) ?? null, setItem: (key, value) => state.set(key, value) }, () => clock, undefined, email => email === testAccount);
  const read = () => JSON.parse(state.get(SIGNUP_REHEARSAL_KEY) || '{}');
  return { trace, read, raw: () => state.get(SIGNUP_REHEARSAL_KEY), advance: ms => { clock += ms; } };
}
const names = read => read().rows.map(row => row.event);

test('CTA dedup across remounts and independent surfaces, without conflating start', () => {
  const { trace, read } = fixture();
  trace.cta('home', 'signup_cta_viewed');
  trace.cta('home', 'signup_cta_viewed');
  trace.cta('post_save', 'signup_cta_viewed');
  trace.cta('home', 'signup_cta_clicked');
  trace.cta('home', 'signup_cta_clicked');
  assert.deepEqual(names(read), ['signup_cta_viewed', 'signup_cta_viewed', 'signup_cta_clicked']);
});

test('Google request, callback replay and first action are deduplicated; no signup inferred', () => {
  const { trace, read } = fixture();
  const handle = trace.begin('home', 'google');
  assert.equal(trace.begin('home', 'google'), undefined);
  trace.request(handle);
  trace.request(handle);
  trace.wait(handle);
  trace.firstAction();
  trace.callback(token, 'oauth_completed');
  assert.deepEqual(names(read), ['signup_cta_clicked', 'signup_started', 'authentication_method_selected', 'google_oauth_started']);
  trace.callback(handle.id, 'oauth_completed');
  trace.callback(handle.id, 'oauth_completed');
  trace.firstAction();
  trace.firstAction();
  assert.deepEqual(read().rows.slice(-2), [
    { event: 'google_oauth_completed', surface: 'home', method: 'google', cohort: 'unknown' },
    { event: 'first_meaningful_action', action: 'application_saved', cohort: 'unknown' },
  ]);
});

test('email request and verified exchange never imply provider acceptance or first verification', () => {
  const { trace, read, raw } = fixture();
  const handle = trace.begin('post_save', 'email_link', person);
  trace.request(handle);
  trace.wait(handle);
  trace.callback(handle.id, 'oauth_completed'); // unknown hint does not make an exchange
  trace.callback(handle.id, 'email_exchange');
  trace.firstAction();
  assert.deepEqual(names(read), ['signup_cta_clicked', 'signup_started', 'authentication_method_selected', 'confirmation_email_requested', 'first_meaningful_action']);
  assert.ok(!raw().includes(person));
});

test('retry preserves attempt history and rejects outcomes from the prior attempt', () => {
  const { trace, read } = fixture();
  const first = trace.begin('home', 'email_link');
  trace.request(first);
  trace.fail('rate_limited', first);
  trace.fail('rate_limited', first);
  const second = trace.begin('home', 'email_link');
  trace.request(second);
  trace.wait(second);
  trace.callback(first.id, 'expired_link');
  trace.callback(second.id, 'expired_link');
  trace.callback(second.id, 'expired_link');
  assert.deepEqual(read().rows.filter(row => row.event === 'signup_failed').map(row => row.reason), ['rate_limited', 'expired_link']);
});

test('configured internal classification discards the local trace before or after auth', () => {
  for (const after of [false, true]) {
    const { trace, read } = fixture();
    trace.cta('home', 'signup_cta_viewed');
    if (after) {
      const handle = trace.begin('home', 'google');
      trace.request(handle);
      trace.wait(handle);
      trace.callback(handle.id, 'excluded');
    } else {
      trace.begin('post_save', 'email_link', testAccount);
    }
    trace.cta('home', 'signup_cta_clicked');
    assert.deepEqual(read().rows, []);
    assert.equal(read().suppressed, true);
    assert.ok(!JSON.stringify(read()).includes(testAccount));
  }
});

test('expired traces cannot accept old callbacks or save claims', () => {
  const { trace, read, advance } = fixture();
  const first = trace.begin('home', 'google');
  trace.request(first);
  trace.wait(first);
  advance(30 * 60_000);
  trace.callback(first.id, 'oauth_completed');
  trace.firstAction();
  assert.deepEqual(read().rows, []);
});

test('classified failure values are allowlisted and never include raw errors', () => {
  assert.equal(classifySignupFailure({ status: 429, message: person }), 'rate_limited');
  assert.equal(classifySignupFailure({ code: 'email_address_invalid', message: person }), 'invalid_email');
  assert.equal(classifySignupFailure({ code: 'otp_expired' }), 'expired_link');
  assert.equal(classifySignupFailure({ name: 'TypeError' }), 'network');
  assert.equal(classifySignupFailure({ status: 503 }), 'auth_unavailable');
  assert.equal(classifySignupFailure({ code: person }), 'unknown');
  assert.equal(signupCallbackFailure({ code: 'access_denied' }), 'cancelled');
  assert.equal(signupCallbackFailure({ code: person }), 'callback_failed');
});

test('callback hint only accepts opaque ID and allowlisted outcomes; eligibility is checked server-side', () => {
  assert.deepEqual(readSignupIntent(`other=1; ${SIGNUP_INTENT_COOKIE}=${token}.google`), { id: token, method: 'google' });
  assert.equal(readSignupIntent(`${SIGNUP_INTENT_COOKIE}=${token}.${person}`), null);
  assert.deepEqual(readSignupResult(`${SIGNUP_RESULT_COOKIE}=${token}.oauth_completed`), { id: token, outcome: 'oauth_completed' });
  assert.equal(readSignupResult(`${SIGNUP_RESULT_COOKIE}=${token}.signup_completed`), null);
  assert.equal(signupCallbackSuccess('google', { email: person, identities: [{ provider: 'google' }] }), 'oauth_completed');
  assert.equal(signupCallbackSuccess('google', { email: person, identities: [{ provider: 'email' }] }), 'unclassified_exchange');
  assert.equal(signupCallbackSuccess('email_link', { email: person }), 'email_exchange');
  assert.equal(signupCallbackSuccess('google', { email: person, is_anonymous: true }), 'excluded');
});

test('new vs existing/unknown needs verified registration evidence and provider acceptance is independent', () => {
  const registration = { source: 'auth_registration', method: 'email_link', transition: 'first_email_verification' };
  assert.deepEqual(signupAuthorityEvents({ ...registration, cohort: 'new' }, true), ['email_verified', 'signup_completed']);
  for (const cohort of ['existing', 'unknown']) assert.deepEqual(signupAuthorityEvents({ ...registration, cohort }, true), []);
  assert.deepEqual(signupAuthorityEvents({ ...registration, cohort: 'new' }, false), []);
  assert.deepEqual(signupAuthorityEvents({ ...registration, transition: 'sign_in', cohort: 'new' }, true), []);
  assert.deepEqual(signupAuthorityEvents({ ...registration, method: 'google', transition: 'created_verified', cohort: 'new' }, true), ['signup_completed']);
  assert.deepEqual(signupAuthorityEvents({ source: 'oauth_exchange', exchanged: true, method: 'google', cohort: 'existing' }, true), ['google_oauth_completed']);
  for (const [accepted, purpose, expected] of [[true,'confirmation',['confirmation_email_accepted_by_provider']], [false,'confirmation',[]], [true,'login',[]], [true,'other',[]]]) {
    assert.deepEqual(signupAuthorityEvents({ source: 'mail_provider', accepted, purpose }, true), expected);
  }
});

test('OFF flags, non-local host, and deployed builds never opt into rehearsal', () => {
  const keys = ['NODE_ENV', 'NEXT_PUBLIC_CARVIO_ADVANCED_SEARCH_ANALYTICS_ENABLED', 'NEXT_PUBLIC_COUNTRY_ACTIVITY_ENABLED'];
  const before = keys.map(key => process.env[key]);
  try {
    keys.forEach((key, i) => { process.env[key] = ['development', 'true', 'true'][i]; });
    assert.equal(signupRehearsalEnabled('localhost'), true);
    assert.equal(signupRehearsalEnabled('preview.example.test'), false);
    process.env.NODE_ENV = 'production';
    assert.equal(signupRehearsalEnabled('localhost'), false);
    process.env.NODE_ENV = 'development';
    for (const key of keys.slice(1)) {
      delete process.env[key];
      assert.equal(signupRehearsalEnabled('localhost'), false);
      process.env[key] = 'true';
    }
    assert.equal(beginSignup('home', 'google'), undefined); // server render, no window/storage
  } finally {
    keys.forEach((key, i) => { if (before[i] === undefined) delete process.env[key]; else process.env[key] = before[i]; });
  }
});

test('storage denial and torn records never affect product flow', () => {
  const denied = createSignupTrace({ getItem() { throw Error('denied'); }, setItem() { throw Error('denied'); } });
  assert.doesNotThrow(() => denied.cta('home', 'signup_cta_viewed'));
  assert.equal(denied.begin('home', 'google'), undefined);
});
