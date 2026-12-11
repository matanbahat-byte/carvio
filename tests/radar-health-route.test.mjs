// Health probe endpoint: fixed build ID and bearer-presence only, no data access.
import test from 'node:test';
import assert from 'node:assert/strict';
import {GET} from '../app/api/radar-health/route.ts';

test('health probe returns the fixed build ID and only bearer presence, never the value', async () => {
  const bare = await GET(new Request('https://preview.test/api/radar-health'));
  const bareBody = await bare.json();
  assert.equal(bare.status, 200);
  assert.equal(bareBody.probe, 'health-only');
  assert.equal(bareBody.build, 'radar-health-probe-2026-12-11T19:30Z-v1');
  assert.equal(bareBody.authHeaderPresent, false);

  const withAuth = await GET(new Request('https://preview.test/api/radar-health', {headers: {authorization: 'Bearer ' + 'x'.repeat(30)}}));
  assert.equal((await withAuth.json()).authHeaderPresent, true);

  const short = await GET(new Request('https://preview.test/api/radar-health', {headers: {authorization: 'Bearer x'}}));
  assert.equal((await short.json()).authHeaderPresent, false);

  const wrongScheme = await GET(new Request('https://preview.test/api/radar-health', {headers: {authorization: 'Basic ' + 'x'.repeat(30)}}));
  assert.equal((await wrongScheme.json()).authHeaderPresent, false);
});
