import assert from 'node:assert/strict';
import { test } from 'node:test';
import { authContinuation, authFlowMarker, readAuthFlowMarker, safeAuthReturnPath, withAuthReturn } from '../lib/supabase/auth-continuation.ts';

test('a return path keeps only whitelisted public pages and query keys', () => {
  assert.equal(safeAuthReturnPath('/find?q=Product+Manager&country=Israel&lang=he&evil=1'), '/find?lang=he&q=Product+Manager&country=Israel');
  assert.equal(safeAuthReturnPath('/israel-jobs/job/workable%3Aautofleet%3ACE3444E1E7?lang=he&fromSearch=Data+Analyst'), '/israel-jobs/job/workable%3Aautofleet%3ACE3444E1E7?lang=he&fromSearch=Data+Analyst');
  assert.equal(safeAuthReturnPath('https://evil.example/find?q=x'), null);
  assert.equal(safeAuthReturnPath('//evil.example/find'), null);
  assert.equal(safeAuthReturnPath('/admin'), null);
  assert.equal(safeAuthReturnPath('/privacy?lang=he'), null);
  assert.equal(safeAuthReturnPath(null), null);
  assert.equal(safeAuthReturnPath(''), null);
});

test('the search-return flow round-trips through the cookie and returns to the same search', () => {
  const target = safeAuthReturnPath('/find?q=Product+Manager&country=Israel&lang=he');
  const marker = authFlowMarker('he', 'search-return', target);
  assert.ok(marker.startsWith('search-return.he.'));
  const parsed = readAuthFlowMarker(`carvio_auth_flow=${marker}`);
  assert.equal(parsed.flow, 'search-return');
  assert.equal(parsed.lang, 'he');
  assert.equal(parsed.returnPath, target);
  assert.equal(authContinuation(parsed.flow, parsed.lang, 'connected', parsed.returnPath), '/find?lang=he&q=Product+Manager&country=Israel&auth=connected');
  assert.equal(authContinuation(parsed.flow, parsed.lang, 'failed', parsed.returnPath), '/find?lang=he&q=Product+Manager&country=Israel&auth=failed');
});

test('a job page returns to the same job, and no target falls back to the old behaviour', () => {
  const job = '/israel-jobs/job/comeet%3Azeronetworks%3A49.F42?lang=he&fromSearch=Data+Analyst';
  const marker = authFlowMarker('en', 'search-return', job);
  const parsed = readAuthFlowMarker(`carvio_auth_flow=${marker}`);
  assert.equal(parsed.returnPath, job);
  assert.equal(authContinuation(parsed.flow, parsed.lang, 'connected', parsed.returnPath), `${job}&auth=connected`);
  assert.equal(authFlowMarker('he', 'search-return', '/admin'), '');
  assert.equal(authContinuation(null, 'he', 'connected'), '/?workspace=1&cloud=connected');
  assert.equal(authContinuation(null, 'he', 'failed'), '/?auth=failed');
  assert.equal(authContinuation('search-return', 'he', 'connected', 'https://evil.example/find'), '/?workspace=1&cloud=connected');
});

test('alert-review keeps its own continuation and ignores any return path', () => {
  const parsed = readAuthFlowMarker('carvio_auth_flow=alert-review.en');
  assert.deepEqual(parsed, { flow: 'alert-review', lang: 'en', returnPath: null });
  assert.equal(authContinuation('alert-review', 'en', 'connected', '/find?q=x'), '/radar/preferences?action=review&lang=en&auth=connected');
});

test('workspace entry points carry the public page the visitor came from', () => {
  const back = '/find?q=Product+Manager&country=Israel&lang=he';
  assert.equal(withAuthReturn('/?workspace=1&findRole=Product+Manager&captureReview=1', back), '/?workspace=1&findRole=Product+Manager&captureReview=1&return=%2Ffind%3Flang%3Dhe%26q%3DProduct%2BManager%26country%3DIsrael');
  assert.equal(withAuthReturn('/?workspace=1&cvMatch=1&lang=he', '/israel-jobs/job/comeet%3Amize%3A61.772?lang=he&fromSearch=Product+Manager'), '/?workspace=1&cvMatch=1&lang=he&return=%2Fisrael-jobs%2Fjob%2Fcomeet%253Amize%253A61.772%3Flang%3Dhe%26fromSearch%3DProduct%2BManager');
  assert.equal(withAuthReturn('/?workspace=1', '/admin'), '/?workspace=1');
  assert.equal(withAuthReturn('/?workspace=1', 'https://evil.example/find'), '/?workspace=1');
});

test('a save requested before sign-in lands back on the workspace so it can finish there', () => {
  const back = safeAuthReturnPath('/find?q=Product+Manager&country=Israel&lang=he');
  const marker = authFlowMarker('he', 'capture-return', back);
  assert.equal(marker, `capture-return.he.${encodeURIComponent(back)}`);
  const parsed = readAuthFlowMarker(`carvio_auth_flow=${marker}`);
  assert.deepEqual(parsed, { flow: 'capture-return', lang: 'he', returnPath: back });
  assert.equal(authContinuation(parsed.flow, parsed.lang, 'connected', parsed.returnPath), `/?workspace=1&captureReview=1&lang=he&auth=connected&return=${encodeURIComponent(back)}`);
  assert.equal(authContinuation(parsed.flow, parsed.lang, 'failed', parsed.returnPath), `/?workspace=1&captureReview=1&lang=he&auth=failed&return=${encodeURIComponent(back)}`);
});

test('a capture return never becomes an arbitrary redirect or drops the capture flag', () => {
  const marker = authFlowMarker('en', 'capture-return', 'https://evil.example/steal');
  assert.equal(marker, 'capture-return.en');
  const parsed = readAuthFlowMarker(`carvio_auth_flow=${marker}`);
  assert.deepEqual(parsed, { flow: 'capture-return', lang: 'en', returnPath: null });
  assert.equal(authContinuation(parsed.flow, parsed.lang, 'connected', parsed.returnPath), '/?workspace=1&captureReview=1&lang=en&auth=connected');
  assert.equal(authFlowMarker('he', 'search-return', null), '');
});
