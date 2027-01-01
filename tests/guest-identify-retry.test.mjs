import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import {
  GUEST_IDENTIFY_KEY, GUEST_IDENTIFY_MAX_ATTEMPTS, GUEST_IDENTIFY_WINDOW_MS,
  guestIdentifyDelayMs, guestIdentifyOutcome, readGuestIdentifyBudget,
  recordGuestIdentifyAttempt, shouldRetryGuestIdentify,
} from '../lib/guest-identify-retry.ts';

// The identify call fires once, from a component effect, and the route refuses to link without the
// visitor cookie. A call that lands too early used to be lost for good: the signup kept no channel.

const store = (value) => ({ getItem: () => value });

test('a fresh device has a budget and is allowed to try', () => {
  const budget = readGuestIdentifyBudget(store(null));
  assert.deepEqual(budget, { attempts: 0, at: 0, done: false });
  assert.equal(shouldRetryGuestIdentify(budget), true);
});

test('a confirmed link stops the retries', () => {
  const linked = recordGuestIdentifyAttempt({ attempts: 0, at: 0, done: false }, 'linked', 1_000);
  assert.equal(linked.done, true);
  assert.equal(shouldRetryGuestIdentify(linked, 1_001), false);
});

test('a failed attempt is retried a bounded number of times', () => {
  let budget = { attempts: 0, at: 0, done: false };
  for (let i = 0; i < GUEST_IDENTIFY_MAX_ATTEMPTS; i++) {
    assert.equal(shouldRetryGuestIdentify(budget, 1_000 + i), true, `attempt ${i} should still be allowed`);
    budget = recordGuestIdentifyAttempt(budget, 'retry', 1_000 + i);
  }
  assert.equal(budget.attempts, GUEST_IDENTIFY_MAX_ATTEMPTS);
  assert.equal(shouldRetryGuestIdentify(budget, 1_010), false, 'the budget is spent');
});

test('a definite refusal is not retried', () => {
  const refused = recordGuestIdentifyAttempt({ attempts: 0, at: 0, done: false }, 'final', 1_000);
  assert.equal(shouldRetryGuestIdentify(refused, 1_001), false);
});

test('a budget from another day does not follow the visitor around', () => {
  const stored = JSON.stringify({ attempts: 2, at: 1_000, done: false });
  assert.deepEqual(readGuestIdentifyBudget(store(stored), 1_000 + GUEST_IDENTIFY_WINDOW_MS + 1), { attempts: 0, at: 0, done: false });
  assert.equal(readGuestIdentifyBudget(store(stored), 1_000 + 60_000).attempts, 2);
});

test('a corrupt or oversized value is ignored rather than trusted', () => {
  assert.deepEqual(readGuestIdentifyBudget(store('{not json')), { attempts: 0, at: 0, done: false });
  assert.deepEqual(readGuestIdentifyBudget(store('x'.repeat(400))), { attempts: 0, at: 0, done: false });
  // A timestamp in the future is not evidence of anything.
  assert.deepEqual(readGuestIdentifyBudget(store(JSON.stringify({ attempts: 1, at: 9_999_999, done: false })), 1_000), { attempts: 0, at: 0, done: false });
});

test('the route answer decides the outcome', () => {
  assert.equal(guestIdentifyOutcome({ ok: true, status: 200, body: { linked: true } }), 'linked');
  assert.equal(guestIdentifyOutcome({ ok: true, status: 200, body: { linked: false, skipped: 'no-guest-cookie' } }), 'retry');
  assert.equal(guestIdentifyOutcome({ ok: false, status: 403, body: null }), 'retry');
  assert.equal(guestIdentifyOutcome({ ok: false, status: 429, body: null }), 'final');
  assert.equal(guestIdentifyOutcome({ ok: false, status: 404, body: null }), 'retry');
  assert.equal(guestIdentifyOutcome({ ok: true, status: 200, body: { linked: false, collector: { rotate: true } } }), 'final');
});

test('the first retry waits for the auth callback, the next waits longer', () => {
  assert.equal(guestIdentifyDelayMs(0), 0);
  assert.ok(guestIdentifyDelayMs(1) >= 2_000);
  assert.ok(guestIdentifyDelayMs(2) > guestIdentifyDelayMs(1));
});

test('the component asks the budget before every call and records the answer', async () => {
  const component = await readFile(new URL('../components/guest-analytics.tsx', import.meta.url), 'utf8');
  assert.match(component, /shouldRetryGuestIdentify\(budget\)/);
  assert.match(component, /window\.localStorage\.setItem\(GUEST_IDENTIFY_KEY/);
  assert.match(component, /guestIdentifyOutcome\(\{ok:response\.ok,status:response\.status/);
  // The retry is also offered on a plain signed-in load, not only on the transition itself.
  assert.match(component, /if\(signedIn&&!linking\)identify\(\);/);
  assert.match(component, /clearTimeout\(identifyTimer\)/);
});
