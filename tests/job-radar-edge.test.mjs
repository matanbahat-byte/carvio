import test from 'node:test';
import assert from 'node:assert/strict';
import {radarEdgeAuthorized, radarEdgeHandle, radarEdgePinnedProject, radarEdgeProbeUsers} from '../lib/job-radar-edge.ts';

const secret = 's'.repeat(32);
const probeId = '11111111-2222-3333-4444-555555555555';
// A fully pinned dev-style env: dedicated bearer, project pin matching the URL host, one probe user.
const pinnedEnv = {
  RADAR_CRON_SECRET: secret,
  RADAR_EXPECTED_PROJECT_REF: 'devprojref1234567890',
  RADAR_SUPABASE_URL: 'https://devprojref1234567890.supabase.co',
  RADAR_SUPABASE_SERVICE_ROLE_KEY: 'service-key',
  RADAR_PROBE_USER_IDS: probeId,
  RADAR_PROBE_EMAIL_PREFIX: 'carvio.team+qa',
};
const env = values => key => values[key];
const okRun = async mode => ({mode, sent: 0});
const get = (headers = {}, qs = '') => new Request('https://fn.test/radar-live' + qs, {headers});
const auth = {authorization: `Bearer ${secret}`};

test('auth needs the exact dedicated bearer secret', () => {
  assert.equal(radarEdgeAuthorized(`Bearer ${secret}`, secret), true);
  assert.equal(radarEdgeAuthorized(`Bearer ${secret}x`, secret), false);
  assert.equal(radarEdgeAuthorized(null, secret), false);
  assert.equal(radarEdgeAuthorized(secret, secret), false);
  assert.equal(radarEdgeAuthorized(`Bearer ${secret}`, undefined), false);
  assert.equal(radarEdgeAuthorized(`Bearer ${'short'}`, 'short'), false);
});

test('unauthorized calls get 401 and never reach the run, including health', async () => {
  let called = 0;
  const run = async () => { called++; return {}; };
  assert.equal((await radarEdgeHandle(get(), env(pinnedEnv), run)).status, 401);
  assert.equal((await radarEdgeHandle(get({}, '?mode=health'), env(pinnedEnv), run)).status, 401);
  assert.equal(called, 0);
});

test('health needs no pin or probe config, never runs, and reports presence booleans only', async () => {
  let called = 0;
  const bare = env({RADAR_CRON_SECRET: secret});
  const r = await radarEdgeHandle(get(auth, '?mode=health'), bare, async () => { called++; return {}; });
  assert.equal(r.status, 200);
  const body = await r.json();
  assert.equal(body.mode, 'health');
  assert.deepEqual(body.env, {cronSecret: true, database: false, projectPinned: false, probeUsers: 0, gmail: false, liveSwitch: false});
  assert.equal(called, 0);
  const full = await radarEdgeHandle(get(auth, '?mode=health'), env(pinnedEnv), okRun);
  const fullBody = await full.json();
  assert.equal(fullBody.env.database, true);
  assert.equal(fullBody.env.projectPinned, true);
  assert.equal(fullBody.env.probeUsers, 1);
  // Presence booleans and a count only: no URL, key, ref or id values in the response.
  assert.equal(JSON.stringify(fullBody).includes(pinnedEnv.RADAR_SUPABASE_SERVICE_ROLE_KEY), false);
  assert.equal(JSON.stringify(fullBody).includes(pinnedEnv.RADAR_EXPECTED_PROJECT_REF), false);
  assert.equal(JSON.stringify(fullBody).includes(probeId), false);
});

test('project pin matches only the exact project host and fails closed', () => {
  assert.equal(radarEdgePinnedProject(env(pinnedEnv)), 'devprojref1234567890');
  assert.equal(radarEdgePinnedProject(env({...pinnedEnv, RADAR_EXPECTED_PROJECT_REF: undefined})), null);
  assert.equal(radarEdgePinnedProject(env({...pinnedEnv, RADAR_EXPECTED_PROJECT_REF: 'otherref987654321'})), null);
  assert.equal(radarEdgePinnedProject(env({...pinnedEnv, RADAR_SUPABASE_URL: 'https://devprojref1234567890.supabase.co.evil.example'})), null);
  assert.equal(radarEdgePinnedProject(env({...pinnedEnv, RADAR_SUPABASE_URL: 'not a url'})), null);
  assert.equal(radarEdgePinnedProject(env({...pinnedEnv, RADAR_SUPABASE_URL: undefined})), null);
});

test('data modes fail closed without a project pin, even with a valid secret', async () => {
  let called = 0;
  const run = async () => { called++; return {}; };
  const noPin = {RADAR_CRON_SECRET: secret, RADAR_PROBE_USER_IDS: probeId};
  for (const mode of ['dry-run', 'watchdog', 'live']) {
    // Live needs its owner switch set so the refusal we observe is the pin check, not the switch.
    const e = env(mode === 'live' ? {...noPin, RADAR_LIVE_ENABLED: 'yes-send-real-email'} : noPin);
    const r = await radarEdgeHandle(get(auth, `?mode=${mode}`), e, run);
    assert.equal(r.status, 403, mode);
    assert.equal((await r.json()).error, 'project_not_pinned', mode);
  }
  assert.equal(called, 0);
});

test('probe users parse only uuid-shaped ids', () => {
  assert.deepEqual(radarEdgeProbeUsers(env({RADAR_PROBE_USER_IDS: `${probeId}, junk ,${probeId.toUpperCase()}`})), [probeId, probeId.toUpperCase()]);
  assert.deepEqual(radarEdgeProbeUsers(env({})), []);
  assert.deepEqual(radarEdgeProbeUsers(env({RADAR_PROBE_USER_IDS: 'not-an-id'})), []);
});

test('dry-run is refused without probe users or a QA-alias email prefix, even fully pinned', async () => {
  let called = 0;
  const run = async () => { called++; return {}; };
  const noUsers = await radarEdgeHandle(get(auth), env({...pinnedEnv, RADAR_PROBE_USER_IDS: undefined}), run);
  assert.equal(noUsers.status, 403);
  assert.equal((await noUsers.json()).error, 'probe_users_required');
  const noPrefix = await radarEdgeHandle(get(auth), env({...pinnedEnv, RADAR_PROBE_EMAIL_PREFIX: undefined}), run);
  assert.equal(noPrefix.status, 403);
  assert.equal((await noPrefix.json()).error, 'probe_domain_required');
  assert.equal(called, 0);
});

test('mode defaults to dry-run and rejects unknown modes', async () => {
  const e = env(pinnedEnv);
  const def = await radarEdgeHandle(get(auth), e, okRun);
  assert.equal((await def.json()).mode, 'dry-run');
  const bad = await radarEdgeHandle(get(auth, '?mode=nope'), e, okRun);
  assert.equal(bad.status, 400);
});

test('live is refused without the exact owner switch, even with a valid secret', async () => {
  let called = 0;
  const r = await radarEdgeHandle(get(auth, '?mode=live'), env(pinnedEnv), async () => { called++; return {}; });
  assert.equal(r.status, 403);
  assert.equal((await r.json()).error, 'live_switches_off');
  assert.equal(called, 0);
  const on = await radarEdgeHandle(get(auth, '?mode=live'), env({...pinnedEnv, RADAR_LIVE_ENABLED: 'yes-send-real-email'}), okRun);
  assert.equal((await on.json()).mode, 'live');
});

test('watchdog runs without the live switch when pinned, and run errors map to a sanitized 500', async () => {
  const e = env(pinnedEnv);
  const w = await radarEdgeHandle(get(auth, '?mode=watchdog'), e, okRun);
  assert.equal((await w.json()).mode, 'watchdog');
  const boom = await radarEdgeHandle(get(auth), e, async () => { throw new Error('dispatch_read_unavailable!!'); });
  assert.equal(boom.status, 500);
  assert.equal((await boom.json()).error, 'dispatch_read_unavailable');
});

const jwt = payload => `h.${Buffer.from(JSON.stringify(payload)).toString('base64url')}.s`;

test('credential pin: legacy JWT service key must name the pinned project', async () => {
  const matching = env({...pinnedEnv, RADAR_SUPABASE_SERVICE_ROLE_KEY: jwt({ref: 'devprojref1234567890', role: 'service_role'})});
  assert.equal((await radarEdgeHandle(get(auth), matching, okRun)).status, 200);
  let called = 0;
  const run = async () => { called++; return {}; };
  for (const key of [jwt({ref: 'otherref987654321'}), jwt({role: 'service_role'}), 'a.%%%.b', jwt({ref: 'devprojref1234567890'}) + '.extra']) {
    const e = env({...pinnedEnv, RADAR_SUPABASE_SERVICE_ROLE_KEY: key});
    const r = await radarEdgeHandle(get(auth), e, run);
    assert.equal(r.status, 403, key);
    assert.equal((await r.json()).error, 'credential_project_mismatch', key);
  }
  assert.equal(called, 0);
  // New-style opaque keys carry no readable ref: URL host pin applies, no mismatch refusal.
  const opaque = env({...pinnedEnv, RADAR_SUPABASE_SERVICE_ROLE_KEY: 'sb_secret_opaque'});
  assert.equal((await radarEdgeHandle(get(auth), opaque, okRun)).status, 200);
});

test('only an explicit in-window live or post-cutoff watchdog verdict reaches its respective monitor', async () => {
  const pings = [];
  const realFetch = globalThis.fetch;
  globalThis.fetch = async url => { pings.push(String(url)); return {ok: true}; };
  const live = 'https://hc.example/beat/live';
  const daily = 'https://hc.example/beat/daily';
  const settings = {...pinnedEnv, RADAR_LIVE_ENABLED: 'yes-send-real-email', RADAR_HEARTBEAT_URL: live, RADAR_DAILY_HEARTBEAT_URL: daily};
  const call = (mode, verdict, values = settings) => radarEdgeHandle(get(auth, `?mode=${mode}`), env(values), async () => verdict);
  try {
    await call('watchdog', {ok: false, windowState: 'after'});
    await call('dry-run', {ok: true, windowState: 'in'});
    await call('watchdog', {ok: false, windowState: 'in'});
    await call('live', {ok: true, windowState: 'after'});
    await call('live', {ok: true, windowState: 'in'});
    await call('live', {ok: false, windowState: 'in'});
    await call('watchdog', {windowState: 'after'});
    await call('watchdog', {ok: true, windowState: 'after'});
    assert.deepEqual(pings, [daily + '/fail', live, live + '/fail', daily]);

    // If both settings point at the same monitor, only the watchdog owns it.
    await call('live', {ok: true, windowState: 'in'}, {...settings, RADAR_HEARTBEAT_URL: daily + '/'});
    // With no separate daily monitor setting the watchdog does not use the tick fallback.
    await call('watchdog', {ok: true, windowState: 'after'}, {...settings, RADAR_DAILY_HEARTBEAT_URL: undefined});
    const failed = await radarEdgeHandle(get(auth, '?mode=watchdog'), env(settings), async () => { throw new Error('read_failed'); });
    assert.equal(failed.status, 500);
    assert.equal(pings.length, 4);
    globalThis.fetch = async () => { throw new Error('monitor down'); };
    assert.equal((await call('watchdog', {ok: false, windowState: 'after'})).status, 200);
  } finally {
    globalThis.fetch = realFetch;
  }
});
