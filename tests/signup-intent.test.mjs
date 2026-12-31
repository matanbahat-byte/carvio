import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { emitSignupStarted, SIGNUP_STARTED_KEY } from '../lib/signup-intent.ts';
import { ANALYTICS_FLUSH_CHANNEL, flushAnalytics, PRODUCT_EVENT_CHANNEL } from '../lib/product-analytics.ts';

// The modules read window at call time, so a tiny fake is enough.
function fakeWindow() {
  const store = new Map();
  const seen = [];
  const window = {
    sessionStorage: {
      getItem: key => (store.has(key) ? store.get(key) : null),
      setItem: (key, value) => store.set(key, String(value)),
    },
    dispatchEvent: event => {
      seen.push(event);
      // Answer a flush request the way the guest queue does.
      if (event.type === ANALYTICS_FLUSH_CHANNEL) event.detail?.resolve?.();
      return true;
    },
  };
  return { window, seen };
}

test('one signup intent per click, whichever component reports it', () => {
  const { window, seen } = fakeWindow();
  globalThis.window = window;
  globalThis.CustomEvent = class {
    constructor(type, init = {}) { this.type = type; this.detail = init.detail; }
  };
  const t0 = 1_000_000;
  assert.equal(emitSignupStarted('find_offer', t0), true);
  // The account panel's own call on the same click is swallowed.
  assert.equal(emitSignupStarted('account_access', t0 + 400), false);
  // A retry after the dedupe window is a new intent.
  assert.equal(emitSignupStarted('account_access', t0 + 20_000), true);
  const intents = seen.filter(event => event.type === PRODUCT_EVENT_CHANNEL && event.detail?.eventName === 'signup_started');
  assert.equal(intents.length, 2);
  assert.deepEqual(intents[0].detail.properties, { screen: 'find_offer' });
  assert.deepEqual(intents[1].detail.properties, { screen: 'account_access' });
  assert.ok(JSON.parse(window.sessionStorage.getItem(SIGNUP_STARTED_KEY)).at === t0 + 20_000);
});

test('a blocked storage area still records the intent', () => {
  const { window, seen } = fakeWindow();
  window.sessionStorage.getItem = () => { throw new Error('blocked'); };
  window.sessionStorage.setItem = () => { throw new Error('blocked'); };
  globalThis.window = window;
  assert.equal(emitSignupStarted('workspace_access', 5), true);
  assert.equal(seen.filter(event => event.detail?.eventName === 'signup_started').length, 1);
});

test('flushAnalytics waits for the queue to answer', async () => {
  const { window, seen } = fakeWindow();
  globalThis.window = window;
  await flushAnalytics(50);
  assert.equal(seen.filter(event => event.type === ANALYTICS_FLUSH_CHANNEL).length, 1);
});

test('flushAnalytics still resolves when nothing answers', async () => {
  globalThis.window = { dispatchEvent: () => true };
  const started = Date.now();
  await flushAnalytics(60);
  assert.ok(Date.now() - started < 400);
});

test('every sign-in entry point reports the intent', async () => {
  const entryPoints = [
    ['components/public-search-signup.tsx', /emitSignupStarted\("find_offer"\)/],
    ['lib/supabase/auth-continuation.ts', /emitSignupStarted\(flow \? `auth_flow_\$\{flow\}` : 'auth_flow'\)/],
    ['components/workspace-access.tsx', /emitSignupStartedAndFlush\("workspace_access"\)/],
  ];
  for (const [file, pattern] of entryPoints) {
    const source = await readFile(new URL(`../${file}`, import.meta.url), 'utf8');
    assert.match(source, pattern, `${file} does not report signup_started`);
  }
  // The intent has to leave the browser before a full-page redirect to the identity provider.
  const continuation = await readFile(new URL('../lib/supabase/auth-continuation.ts', import.meta.url), 'utf8');
  assert.match(continuation, /emitSignupStarted\([^)]*\);\s*flushSignupStarted\(\);/);
  const workspace = await readFile(new URL('../components/workspace-access.tsx', import.meta.url), 'utf8');
  assert.match(workspace, /await emitSignupStartedAndFlush\("workspace_access"\);\s*window\.location\.assign/);
});
