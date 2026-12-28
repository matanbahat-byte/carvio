import test from 'node:test';
import assert from 'node:assert/strict';
import {radarLiveOnlyUsers} from '../lib/job-radar-live-scope.ts';
import {radarEdgeHandle} from '../lib/job-radar-edge.ts';
import {createEdgeRun} from '../lib/job-radar-edge-run.ts';

const secret = 's'.repeat(32);
const auth = {authorization: `Bearer ${secret}`};
const uid = n => `11111111-1111-4111-8111-${String(n).padStart(12, '0')}`;
const env = values => key => values[key];
const base = {
  RADAR_CRON_SECRET: secret,
  RADAR_EXPECTED_PROJECT_REF: 'devprojref1234567890',
  RADAR_SUPABASE_URL: 'https://devprojref1234567890.supabase.co',
  RADAR_SUPABASE_SERVICE_ROLE_KEY: 'service-key',
  RADAR_LIVE_ENABLED: 'yes-send-real-email',
  RADAR_GMAIL_CLIENT_ID: 'id',
  RADAR_GMAIL_CLIENT_SECRET: 'secret',
  RADAR_GMAIL_REFRESH_TOKEN: 'refresh',
};
const post = (qs = '') => new Request('https://fn.test/radar-live' + qs, {headers: auth});

test('scope parsing: unset means everyone, one valid id means one user', () => {
  assert.deepEqual(radarLiveOnlyUsers(env({})), {users: [], invalid: false});
  assert.deepEqual(radarLiveOnlyUsers(env({RADAR_LIVE_ONLY_USER_IDS: '  '})), {users: [], invalid: false});
  assert.deepEqual(radarLiveOnlyUsers(env({RADAR_LIVE_ONLY_USER_IDS: uid(1)})), {users: [uid(1)], invalid: false});
  assert.deepEqual(
    radarLiveOnlyUsers(env({RADAR_LIVE_ONLY_USER_IDS: `${uid(1)}, ${uid(2)}`})),
    {users: [uid(1), uid(2)], invalid: false},
  );
});

test('scope parsing fails closed on a typo instead of widening to everyone', () => {
  assert.deepEqual(radarLiveOnlyUsers(env({RADAR_LIVE_ONLY_USER_IDS: 'not-a-uuid'})), {users: [], invalid: true});
  assert.deepEqual(radarLiveOnlyUsers(env({RADAR_LIVE_ONLY_USER_IDS: `${uid(1)},oops`})), {users: [uid(1)], invalid: true});
  assert.deepEqual(radarLiveOnlyUsers(env({RADAR_LIVE_ONLY_USER_IDS: ',,,'})), {users: [], invalid: true});
});

test('live refuses a malformed scope with 403 and never reaches the run', async () => {
  let called = 0;
  const run = async () => { called++; return {}; };
  const r = await radarEdgeHandle(post('?mode=live'), env({...base, RADAR_LIVE_ONLY_USER_IDS: 'oops'}), run);
  assert.equal(r.status, 403);
  assert.equal((await r.json()).error, 'live_scope_invalid');
  assert.equal(called, 0);
});

test('dry-run and watchdog ignore the live scope', async () => {
  let called = 0;
  const run = async mode => { called++; return {mode, ok: true}; };
  const e = env({...base, RADAR_LIVE_ONLY_USER_IDS: 'oops', RADAR_PROBE_USER_IDS: uid(9), RADAR_PROBE_EMAIL_PREFIX: 'carvio.team+qa'});
  assert.equal((await radarEdgeHandle(post('?mode=dry-run'), e, run)).status, 200);
  assert.equal((await radarEdgeHandle(post('?mode=watchdog'), e, run)).status, 200);
  assert.equal(called, 2);
});

test('health reports how many users the live scope narrows to', async () => {
  const r = await radarEdgeHandle(post('?mode=health'), env({...base, RADAR_LIVE_ONLY_USER_IDS: uid(1)}), async () => ({}));
  const body = await r.json();
  assert.equal(body.env.liveScope, 1);
  assert.equal(body.env.liveSwitch, true);
});

// A recording fake of the supabase-js surface used by the enumeration only.
function recordingClient(rows = []) {
  const calls = [];
  const chain = {
    select() { return chain; },
    eq(col, value) { calls.push(['eq', col, value]); return chain; },
    in(col, value) { calls.push(['in', col, value]); return chain; },
    order() { return chain; },
    range() { return chain; },
    abortSignal() { return chain; },
    then(resolve) { return Promise.resolve({data: rows, error: null}).then(resolve); },
  };
  return {calls, from: table => { calls.push(['from', table]); return chain; }};
}

test('a scoped live run filters the subscription query to the owner id', async () => {
  const client = recordingClient([]);
  const run = createEdgeRun(() => client, env({...base, RADAR_LIVE_ONLY_USER_IDS: uid(3), RADAR_SUPABASE_URL: base.RADAR_SUPABASE_URL}), {
    now: () => new Date('2026-12-28T07:30:00Z'),
  });
  const summary = await run('live');
  const filters = client.calls.filter(c => c[0] === 'in');
  assert.deepEqual(filters, [['in', 'user_id', [uid(3)]]]);
  assert.equal(summary.eligible, 0);
});

test('an unscoped live run applies no user filter', async () => {
  const client = recordingClient([]);
  const run = createEdgeRun(() => client, env({...base}), {now: () => new Date('2026-12-28T07:30:00Z')});
  await run('live');
  assert.deepEqual(client.calls.filter(c => c[0] === 'in'), []);
});
