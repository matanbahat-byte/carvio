// Synthetic end-to-end runs of the REAL edge path (handler -> run composition -> real worker,
// real dispatch store over a fake supabase client, real runner). Faked: the supabase-js client
// surface (tables/rpc/auth.admin), outbound fetch (job board + Gmail), the clock, env.
// Nothing touches a network, a database, credentials or subscriber data.
import test from 'node:test';
import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {radarEdgeHandle} from '../lib/job-radar-edge.ts';
import {createEdgeRun} from '../lib/job-radar-edge-run.ts';

const secret = 's'.repeat(32);
const auth = {authorization: `Bearer ${secret}`};
const board = {provider: 'greenhouse', token: 'fixture', company: 'Fictional company'};
const boards = [{board, permissionReference: 'fixture-only'}];
const JOBS = Array.from({length: 6}, (_, i) => ({id: i + 1, title: 'Recruitment Manager', location: {name: 'Tel Aviv, Israel'}, absolute_url: `https://boards.greenhouse.io/fixture/jobs/${i + 1}`, first_published: '2026-11-28T00:00:00Z'}));

// Frozen clock shared by the collector, dispatch and runner (all read Date).
const RealDate = globalThis.Date;
let fakeNow = new RealDate('2026-11-29T07:30:00Z').getTime(); // 09:30 Jerusalem, inside the window
class FakeDate extends RealDate {
  constructor(...a) { super(...(a.length ? a : [fakeNow])); }
  static now() { return fakeNow; }
}
function withFakeTime(iso, fn) {
  return async () => {
    fakeNow = new RealDate(iso).getTime();
    globalThis.Date = FakeDate;
    try {
      await fn();
    } finally {
      globalThis.Date = RealDate;
    }
  };
}

const uid = n => `11111111-1111-4111-8111-${String(n).padStart(12, '0')}`;
function user(id, patch = {}) {
  return {user_id: id, enabled: true, revoked_at:null, preferences: {role: 'Recruitment Manager', country: 'Israel', city: 'Tel Aviv', seniority: ''}, frequency_per_week: 3, language: 'he', consent_version: 'job-radar-v1', updated_at: '2026-11-29T06:00:00Z', unsubscribe_token: 'tok-' + id, ...patch};
}
const external=(id,patch={})=>({...user(id,patch),email_addr:`fixture-${id}@example.invalid`,verified:true});
const qa = (id, patch = {}) => ({...user(id, patch), email_addr: `carvio.team+qa-${id.slice(0, 8)}@gmail.com`, verified: patch.verified !== false});

const baseEnv = {RADAR_CRON_SECRET: secret, RADAR_EXPECTED_PROJECT_REF: 'devref123456789', RADAR_SUPABASE_URL: 'https://devref123456789.supabase.co', RADAR_SUPABASE_SERVICE_ROLE_KEY: 'k'};
const envOf = extra => key => ({...baseEnv, ...extra})[key];
const jsonResponse = payload => new Response(JSON.stringify(payload), {headers: {'content-type': 'application/json'}});
const detailResponse=id=>jsonResponse({id,questions:[{fields:[{name:'email'}]}]});
const boardFetch = async () => jsonResponse({jobs: JOBS});

// Minimal supabase-js surface over in-memory tables; the real dispatch store runs against it.
function fakeClient(state) {
  let seq = 0;
  function rpcImpl(name, args) {
    if (name === 'claim_radar_dispatch') {
      const key = [args.p_user, args.p_slot, args.p_mode].join(':');
      const pref = state.prefs.find(p => p.user_id === args.p_user);
      if (!pref || pref.updated_at !== args.p_version) return null;
      if (state.dispatches.some(d => d.key === key)) return null;
      const id = 'd' + (++seq);
      state.dispatches.push({id, key, user_id: args.p_user, slot_date: args.p_slot, mode: args.p_mode, state: 'claimed'});
      return id;
    }
    if (name === 'reserve_radar_jobs') {
      const d = state.dispatches.find(x => x.id === args.p_dispatch);
      if (!d) return false;
      state.reservations.push(...args.p_jobs.map(j => ({user_id: d.user_id, mode: d.mode, job_id: j.id, job_url: j.url})));
      return true;
    }
    if (name === 'gate_radar_dispatch') {
      const d = state.dispatches.find(x => x.id === args.p_dispatch);
      const pref = d && state.prefs.find(p => p.user_id === d.user_id);
      return !!pref && pref.updated_at === args.p_version;
    }
    if (name === 'finish_radar_dispatch') {
      const d = state.dispatches.find(x => x.id === args.p_dispatch);
      if (d) {
        d.state = args.p_state;
        d.provider_id = args.p_provider;
        if (['sent', 'unknown', 'dry_run_ready'].includes(args.p_state)) {
          state.deliveries.push(...state.reservations.filter(r => r.user_id === d.user_id).map(r => ({user_id: r.user_id, job_id: r.job_id, job_url: r.job_url})));
        }
      }
      return null;
    }
    if (name === 'create_radar_attribution_links') {
      const d = state.dispatches.find(x => x.id === args.p_dispatch);
      if (!d) return [];
      return state.reservations.filter(r => r.user_id === d.user_id).map(r => {
        const h = createHash('sha256').update('tok-' + r.job_id).digest('hex');
        return {listing_id: createHash('sha256').update(r.job_id).digest('hex'), token: `${h.slice(0, 8)}-${h.slice(8, 12)}-${h.slice(12, 16)}-${h.slice(16, 20)}-${h.slice(20, 32)}`};
      });
    }
    return null;
  }
  const TABLES = {job_radar_preferences: 'prefs', job_radar_dispatches: 'dispatches', job_radar_deliveries: 'deliveries', job_radar_reservations: 'reservations', job_radar_listings: 'listings'};
  function table(name) {
    const key = TABLES[name];
    const q = {
      filters: [], rangeN: null,
      select() { return q; },
      eq(c, v) { q.filters.push(r => r[c] === v); return q; },
      in(c, vs) { q.filters.push(r => vs.includes(r[c])); return q; },
      order() { return q; },
      range(a, b) { q.rangeN = [a, b]; return q; },
      abortSignal() { return q; },
      upsert(recs) { state[key].push(...recs); return q; },
      exec() {
        let rows = (state[key] || []).filter(r => q.filters.every(f => f(r)));
        const count = rows.length;
        if (q.rangeN) rows = rows.slice(q.rangeN[0], q.rangeN[1] + 1);
        return {data: rows, error: null, count};
      },
      maybeSingle() { return Promise.resolve({data: q.exec().data[0] || null, error: null}); },
      then(res) { return Promise.resolve(q.exec()).then(res); },
    };
    return q;
  }
  return {
    from: t => table(t),
    auth: {admin: {getUserById: async id => {
      const u = state.accounts[id];
      return u ? {data: {user: u}, error: null} : {data: {user: null}, error: new Error('not_found')};
    }}},
    rpc: (name,args) => {
      if (['radar_external_cohort','radar_manual_slot','radar_manual_seen_jobs'].includes(name)){
        const data=name==='radar_external_cohort'?state.prefs.filter(p=>p.enabled&&state.accounts[p.user_id]?.email_confirmed_at&&!state.accounts[p.user_id]?.email?.startsWith('carvio.team+')):[];
        const q={order:()=>q,range:()=>q,abortSignal:()=>Promise.resolve({data,error:null,count:data.length})};return q;
      }
      return {abortSignal:()=>Promise.resolve({data:rpcImpl(name,args),error:null})};
    },
  };
}

function freshState(users) {
  return {
    prefs: users,
    accounts: Object.fromEntries(users.map(u => [u.user_id, {email: u.email_addr, email_confirmed_at: u.verified ? 'yes' : null, is_anonymous: false}])),
    deliveries: [], reservations: [], dispatches: [], listings: [],
  };
}

test('e2e dry-run: eligible/revoked/unmatched, duplicate tick never re-delivers', withFakeTime('2026-11-29T07:30:00Z', async () => {
  const users = [
    qa(uid(1)),
    qa(uid(2), {consent_version: 'old'}),
    qa(uid(3), {verified: false}),
    qa(uid(4), {preferences: {role: 'Underwater Basket Weaver', country: 'Israel', city: 'Tel Aviv', seniority: ''}}),
  ];
  const state = freshState(users);
  const env = envOf({RADAR_PROBE_USER_IDS: users.map(u => u.user_id).join(','), RADAR_PROBE_EMAIL_PREFIX: 'carvio.team+qa'});
  const run = createEdgeRun(() => fakeClient(state), env, {now: () => new Date(), request: boardFetch, approvedBoards: boards});
  const call = () => radarEdgeHandle(new Request('https://fn.test/radar-live', {headers: auth}), env, run);

  const r1 = await call();
  const s1 = await r1.json();
  assert.equal(r1.status, 200);
  assert.equal(s1.mode, 'dry-run');
  assert.equal(s1.results.dry_run_ready, 1);
  assert.equal(s1.results.skipped, 3);
  assert.equal(s1.sent, 0);
  assert.equal(s1.ok, true);
  assert.equal(s1.codes.consent_or_verified_account_required, 2);
  assert.equal(s1.codes.no_new_jobs, 1);

  const s2 = await (await call()).json();
  assert.equal(s2.results.dry_run_ready, undefined);
  assert.equal(s2.codes.duplicate_or_revoked, 2); // the ready user and the claimed-then-skipped unmatched user
  assert.equal(s2.sent, 0);
  assert.equal(s2.ok, true);
  assert.equal(state.dispatches.filter(d => d.state === 'dry_run_ready').length, 1);
}));

// Mirrors the dev G2 proof fixture: a daily (7/week, consent v2) QA account is due EVERY day, so a
// single in-window tick must reach dry_run_ready, and any repeat tick the same day must skip as
// duplicate_or_revoked. This is the hosted scenario the Dec 11 run could not reach (its 3/week v1
// fixture was not due on a Friday), proven here against the real path with a synthetic store.
test('e2e dry-run daily fixture: in-window tick prepares exactly once, repeat tick skips', withFakeTime('2026-11-29T07:30:00Z', async () => {
  const users = [qa(uid(20), {frequency_per_week: 7, consent_version: 'job-radar-v2'})];
  const state = freshState(users);
  const env = envOf({RADAR_PROBE_USER_IDS: users.map(u => u.user_id).join(','), RADAR_PROBE_EMAIL_PREFIX: 'carvio.team+qa'});
  const run = createEdgeRun(() => fakeClient(state), env, {now: () => new Date(), request: boardFetch, approvedBoards: boards});
  const call = () => radarEdgeHandle(new Request('https://fn.test/radar-live', {headers: auth}), env, run);

  const r1 = await call();
  const s1 = await r1.json();
  assert.equal(r1.status, 200);
  assert.equal(s1.windowState, 'in');
  assert.equal(s1.dueToday, 1);
  assert.equal(s1.results.dry_run_ready, 1);
  assert.equal(s1.sent, 0);

  const s2 = await (await call()).json();
  assert.equal(s2.results.dry_run_ready, undefined);
  assert.equal(s2.codes.duplicate_or_revoked, 1);
  assert.equal(s2.sent, 0);
  assert.equal(state.dispatches.filter(d => d.state === 'dry_run_ready').length, 1);
}));

test('e2e live: ambiguous send is never resent and the heartbeat marks the run failed', withFakeTime('2026-11-29T07:30:00Z', async () => {
  const users = [external(uid(10)), external(uid(11)), qa(uid(19))];
  const state = freshState(users);
  let sends = 0;
  const liveFetch = async url => {
    const u = String(url);
    if (u.includes('oauth2.googleapis.com')) return jsonResponse({access_token: 't', expires_in: 3600});
    if (u.includes('openidconnect')) return jsonResponse({email: 'carvio.team@gmail.com', email_verified: true});
    if (u.includes('gmail.googleapis.com')) {
      sends++;
      if (sends === 1) throw new Error('socket hangup');
      return jsonResponse({id: 'gmail-' + sends});
    }
    if (u.includes('questions=true')) return detailResponse(Number(new URL(u).pathname.split('/').at(-1)));
    return jsonResponse({jobs: JOBS});
  };
  const pings = [];
  const realFetch = globalThis.fetch;
  globalThis.fetch = async u => { pings.push(String(u)); return new Response('ok'); };
  try {
    const env = envOf({RADAR_LIVE_ENABLED: 'yes-send-real-email', RADAR_GMAIL_CLIENT_ID: 'id', RADAR_GMAIL_CLIENT_SECRET: 'sec', RADAR_GMAIL_REFRESH_TOKEN: 'rt', RADAR_HEARTBEAT_URL: 'https://hc.example/beat/x', RADAR_THROTTLE_MS: '1000'});
    const run = createEdgeRun(() => fakeClient(state), env, {now: () => new Date(), request: liveFetch, approvedBoards: boards});
    const call = () => radarEdgeHandle(new Request('https://fn.test/radar-live?mode=live', {headers: auth}), env, run);

    const s1 = await (await call()).json();
    assert.equal(s1.results.unknown, 1);
    assert.equal(s1.results.sent, 1);
    assert.equal(s1.ok, false);
    assert.deepEqual(pings, ['https://hc.example/beat/x/fail']);

    pings.length = 0;
    const s2 = await (await call()).json();
    assert.equal(s2.sent, 0);
    assert.equal(sends, 2); // the ambiguous user is never retried
    assert.equal(s2.codes.duplicate_or_revoked, 2);
    assert.equal(s2.ok, true);
    assert.deepEqual(pings, ['https://hc.example/beat/x']);
  } finally {
    globalThis.fetch = realFetch;
  }
}));

test('e2e budget cutoff: wall-clock stop defers unclaimed users to the next tick', withFakeTime('2026-11-29T07:30:00Z', async () => {
  const users = [qa(uid(20)), qa(uid(21)), qa(uid(22)), qa(uid(23))];
  const state = freshState(users);
  const client = fakeClient(state);
  const origRpc = client.rpc;
  client.rpc = (name, args) => { if (name === 'finish_radar_dispatch') fakeNow += 30000; return origRpc(name, args); };
  const env = envOf({RADAR_PROBE_USER_IDS: users.map(u => u.user_id).join(','), RADAR_PROBE_EMAIL_PREFIX: 'carvio.team+qa', RADAR_MAX_RUN_MS: '60000', RADAR_THROTTLE_MS: '1000'});
  const run = createEdgeRun(() => client, env, {now: () => new Date(), request: boardFetch, approvedBoards: boards});
  const call = () => radarEdgeHandle(new Request('https://fn.test/radar-live', {headers: auth}), env, run);

  const s1 = await (await call()).json();
  assert.equal(s1.stopped, 'time_budget_reached');
  assert.equal(s1.checked, 2);
  assert.equal(s1.ok, true); // per-tick liveness only: the day is NOT resolved yet (see watchdog test)

  const s2 = await (await call()).json();
  assert.equal(s2.checked, 4); // the two already-claimed users skip fast, then the remaining two run
  assert.equal(s2.results.dry_run_ready, 2);
  assert.equal(s2.codes.duplicate_or_revoked, 2);
  assert.equal(s2.ok, true);
  assert.equal(state.dispatches.filter(d => d.state === 'dry_run_ready').length, 4);
  assert.equal(new Set(state.dispatches.map(d => d.key)).size, 4);
}));

test('e2e watchdog: a missed trigger pings /fail, an observed trigger pings ok', withFakeTime('2026-11-29T08:40:00Z', async () => {
  const users = [external(uid(30))];
  const state = freshState(users);
  const pings = [];
  const realFetch = globalThis.fetch;
  globalThis.fetch = async u => { pings.push(String(u)); return new Response('ok'); };
  try {
    const env = envOf({RADAR_HEARTBEAT_URL: 'https://hc.example/beat/w'});
    const run = createEdgeRun(() => fakeClient(state), env, {now: () => new Date()});
    const call = () => radarEdgeHandle(new Request('https://fn.test/radar-live?mode=watchdog', {headers: auth}), env, run);

    const s1 = await (await call()).json();
    assert.equal(s1.outcome, 'missed_trigger');
    assert.equal(s1.ok, false);
    assert.deepEqual(pings, ['https://hc.example/beat/w/fail']);

    state.dispatches.push({id: 'x', key: 'k', user_id: users[0].user_id, slot_date: '2026-11-29', mode: 'live', state: 'sent',provider_id:'stub-accepted'});
    pings.length = 0;
    const s2 = await (await call()).json();
    assert.equal(s2.outcome, 'dispatches_resolved');
    assert.equal(s2.ok, true);
    assert.deepEqual(pings, ['https://hc.example/beat/w']);

    // After the window, a due user with no resolved row fails the day verdict (incomplete != missed).
    const users2 = [external(uid(31))];
    state.prefs.push(...users2);
    state.accounts[users2[0].user_id] = {email: users2[0].email_addr, email_confirmed_at: 'yes', is_anonymous: false};
    fakeNow = new RealDate('2026-11-29T08:40:00Z').getTime(); // 10:40 Jerusalem, after the window
    pings.length = 0;
    const s3 = await (await call()).json();
    assert.equal(s3.outcome, 'delivery_incomplete');
    assert.equal(s3.ok, false);
    assert.deepEqual(pings, ['https://hc.example/beat/w/fail']);

    // A later success must not erase an unresolved unknown: verdict stays failed until reconciled.
    state.dispatches.push({id: 'y', key: 'k2', user_id: users2[0].user_id, slot_date: '2026-11-29', mode: 'live', state: 'unknown'});
    state.dispatches.find(d => d.id === 'x').state = 'sent'; // still resolved for user 1
    pings.length = 0;
    const s4 = await (await call()).json();
    assert.equal(s4.outcome, 'delivery_incomplete');
    assert.equal(s4.ok, false);
    assert.deepEqual(pings, ['https://hc.example/beat/w/fail']);

    // Reconciliation (unknown -> resolved) heals the day verdict.
    Object.assign(state.dispatches.find(d=>d.id==='y'),{state:'sent',provider_id:'stub-accepted-y'});
    pings.length = 0;
    const s5 = await (await call()).json();
    assert.equal(s5.outcome, 'dispatches_resolved');
    assert.equal(s5.ok, true);
    assert.deepEqual(pings, ['https://hc.example/beat/w']);
  } finally {
    globalThis.fetch = realFetch;
  }
}));

// Keep this isolated QA fixture network-free even if a production-style mode is selected.
test('a disappearing feed candidate and a broken ATS link cannot reach the one QA provider receipt', withFakeTime('2026-11-29T07:30:00Z', async () => {
  const account = {...qa(uid(84), {frequency_per_week: 7, consent_version: 'job-radar-v2'}), email_addr: 'radar-fixture@example.invalid'};
  const state = freshState([account]);
  // Distinct key: a previously sent candidate, a disappearing candidate, a 404,
  // and three still-open candidates. No fixture address can receive mail.
  state.deliveries.push({user_id: account.user_id, job_id: 'greenhouse:fixture:6', job_url: 'https://boards.greenhouse.io/fixture/jobs/6'});
  let feeds = 0;
  let sends = 0;
  const verified = [];
  const liveFetch = async (url, options = {}) => {
    const u = new URL(url);
    if (u.hostname === 'boards-api.greenhouse.io'&&!u.searchParams.has('questions')) return jsonResponse({jobs: ++feeds === 1 ? JOBS : JOBS.filter(j => j.id !== 1)});
    if (u.hostname === 'boards-api.greenhouse.io'&&u.searchParams.has('questions')) {
      const id = Number(u.pathname.split('/').at(-1));
      verified.push(id);
      return id === 2 ? new Response(null, {status: 404}) : detailResponse(id);
    }
    if (u.hostname === 'oauth2.googleapis.com') return jsonResponse({access_token: 'isolated-token', expires_in: 3600});
    if (u.hostname === 'openidconnect.googleapis.com') return jsonResponse({email: 'carvio.team@gmail.com', email_verified: true});
    if (u.hostname === 'gmail.googleapis.com' && u.pathname === '/gmail/v1/users/me/messages/send') {
      assert.equal(options.method, 'POST');
      const mime = Buffer.from(JSON.parse(options.body).raw, 'base64url').toString();
      assert.match(mime, /^To: radar-fixture@example\.invalid$/m);
      sends++;
      return jsonResponse({id: 'isolated-receipt-1'});
    }
    assert.fail('Unexpected fixture request');
  };
  const env = envOf({RADAR_LIVE_ENABLED:'yes-send-real-email', RADAR_GMAIL_CLIENT_ID:'fixture-id', RADAR_GMAIL_CLIENT_SECRET:'fixture-secret', RADAR_GMAIL_REFRESH_TOKEN:'fixture-refresh'});
  const run = createEdgeRun(() => fakeClient(state), env, {now: () => new Date(), request: liveFetch, approvedBoards: boards});
  const call = () => radarEdgeHandle(new Request('https://fn.test/radar-live?mode=live', {headers: auth}), env, run);
  assert.equal((await (await call()).json()).sent, 1);
  assert.equal(feeds, 2);
  assert.deepEqual(verified.sort(), [2,3,4,5]);
  assert.deepEqual(state.reservations.map(x => x.job_id).sort(), ['greenhouse:fixture:3','greenhouse:fixture:4','greenhouse:fixture:5']);
  assert.equal(state.dispatches[0].provider_id, 'isolated-receipt-1');
  assert.equal((await (await call()).json()).sent, 0);
  assert.equal(sends, 1);
}));
