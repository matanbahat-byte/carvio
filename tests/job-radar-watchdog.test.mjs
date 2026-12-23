import {test} from 'node:test';
import assert from 'node:assert/strict';
import {assessRadarWatchdog} from '../lib/job-radar-watchdog.ts';

const pref = (id, overrides = {}) => ({user_id:id, frequency_per_week:7, consent_version:'job-radar-v2', revoked_at:null, ...overrides});
const row = (id,state,receipt = null) => ({user_id:id,state,provider_id:receipt});
const now = new Date('2026-12-16T08:40:00Z');
const check = (prefs, rows, outcome, time = now) => {
  const result = assessRadarWatchdog(time, prefs, rows);
  assert.equal(result.outcome, outcome);
  assert.equal(result.ok, ['nothing_due_today','dispatches_resolved'].includes(outcome));
  return result;
};

test('Dec 16 early watchdog and the last minute of the window cannot exit green', () => {
  for (const time of ['2026-12-16T03:56:00Z','2026-12-16T08:29:59Z','2026-06-16T07:29:59Z']) {
    check([pref('a')],[], 'watchdog_ran_before_window_closed', new Date(time));
  }
});
test('after close a due cohort and zero rows detects a missed slot, winter and summer', () => {
  for (const time of ['2026-12-16T08:30:00Z','2026-06-16T07:30:00Z']) {
    check([pref('a')],[], 'missed_trigger', new Date(time));
  }
});
test('a receipt for one subscriber cannot conceal a missing different subscriber', () => {
  const result = check([pref('a'),pref('b')], [row('a','sent','provider-secret')], 'delivery_incomplete');
  assert.equal(result.providerAccepted,1);
  assert.equal(result.dueWithoutRow,1);
  assert.ok(!JSON.stringify(result).includes('provider-secret'));
  assert.ok(!JSON.stringify(result).includes('user_id'));
});
test('a green send cannot erase unresolved states, including an in-flight send', () => {
  for (const state of ['claimed','prepared','sending','failed','unknown','dry_run_ready','sent']) {
    const result = check([pref('a'),pref('b')], [row('a','sent','ok'),row('b',state)], 'delivery_incomplete');
    assert.equal(result.unresolvedRows,1);
  }
});
test('all skipped/cancelled is a resolved run but not evidence that anything was sent', () => {
  check([pref('a'),pref('b')],[row('a','skipped'),row('b','cancelled')], 'no_provider_acceptance');
  check([pref('a'),pref('b')],[row('a','skipped'),row('b','sent','ok')], 'dispatches_resolved');
});
test('wrong cadence, unsupported consent and revoked preferences are not expected to send', () => {
  check([pref('a',{frequency_per_week:1}),pref('b',{consent_version:'job-radar-v1'}),pref('c',{revoked_at:'2026-12-15'})], [], 'nothing_due_today');
  check([], [row('c','unknown')], 'delivery_incomplete');
});

test('manual Gmail receipt resolves only its own slot, post-cutoff signup is not expected, and verified no-match can explain zero',()=>{
 const date=new Date('2026-12-22T09:00:00Z');
 const p={user_id:'due',frequency_per_week:7,consent_version:'job-radar-v2',revoked_at:null,consented_at:'2026-12-20T09:00:00Z'};
 const late={...p,user_id:'late',consented_at:'2026-12-22T09:01:29Z'};
 const receipt={user_id:'due',state:'sent',provider_id:'exact-stub'};
 assert.equal(assessRadarWatchdog(date,[p,late],[],[receipt]).outcome,'dispatches_resolved');
 assert.equal(assessRadarWatchdog(date,[p,late],[],[receipt]).postCutoffEnrollments,1);
 assert.equal(assessRadarWatchdog(date,[p],[{user_id:'due',state:'skipped',provider_id:null,reason:'only_close_matches'}]).outcome,'explained_zero_no_matches');
 assert.equal(assessRadarWatchdog(date,[p],[{user_id:'due',state:'skipped',provider_id:null,reason:'fresh_snapshot_required'}]).ok,false);
});
