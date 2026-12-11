import test from 'node:test';
import assert from 'node:assert/strict';
import {radarEdgeAuthorized, radarEdgeHandle} from '../lib/job-radar-edge.ts';

const secret = 's'.repeat(32);
const env = values => key => values[key];
const okRun = async mode => ({mode, sent: 0});
const get = (headers = {}, qs = '') => new Request('https://fn.test/radar-live' + qs, {headers});

test('auth needs the exact dedicated bearer secret', () => {
  assert.equal(radarEdgeAuthorized(`Bearer ${secret}`, secret), true);
  assert.equal(radarEdgeAuthorized(`Bearer ${secret}x`, secret), false);
  assert.equal(radarEdgeAuthorized(null, secret), false);
  assert.equal(radarEdgeAuthorized(secret, secret), false);
  assert.equal(radarEdgeAuthorized(`Bearer ${secret}`, undefined), false);
  assert.equal(radarEdgeAuthorized(`Bearer ${'short'}`, 'short'), false);
});

test('unauthorized calls get 401 and never reach the run', async () => {
  let called = 0;
  const r = await radarEdgeHandle(get(), env({RADAR_CRON_SECRET: secret}), async () => { called++; return {}; });
  assert.equal(r.status, 401);
  assert.equal(called, 0);
});

test('mode defaults to dry-run and rejects unknown modes', async () => {
  const auth = {authorization: `Bearer ${secret}`};
  const e = env({RADAR_CRON_SECRET: secret});
  const def = await radarEdgeHandle(get(auth), e, okRun);
  assert.equal((await def.json()).mode, 'dry-run');
  const bad = await radarEdgeHandle(get(auth, '?mode=nope'), e, okRun);
  assert.equal(bad.status, 400);
});

test('live is refused without the exact owner switch, even with a valid secret', async () => {
  const auth = {authorization: `Bearer ${secret}`};
  let called = 0;
  const r = await radarEdgeHandle(get(auth, '?mode=live'), env({RADAR_CRON_SECRET: secret}), async () => { called++; return {}; });
  assert.equal(r.status, 403);
  assert.equal((await r.json()).error, 'live_switches_off');
  assert.equal(called, 0);
  const on = await radarEdgeHandle(get(auth, '?mode=live'), env({RADAR_CRON_SECRET: secret, RADAR_LIVE_ENABLED: 'yes-send-real-email'}), okRun);
  assert.equal((await on.json()).mode, 'live');
});

test('watchdog runs without the live switch and run errors map to a sanitized 500', async () => {
  const auth = {authorization: `Bearer ${secret}`};
  const e = env({RADAR_CRON_SECRET: secret});
  const w = await radarEdgeHandle(get(auth, '?mode=watchdog'), e, okRun);
  assert.equal((await w.json()).mode, 'watchdog');
  const boom = await radarEdgeHandle(get(auth), e, async () => { throw new Error('dispatch_read_unavailable!!'); });
  assert.equal(boom.status, 500);
  assert.equal((await boom.json()).error, 'dispatch_read_unavailable');
});
