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

test('a signup after the window closed is not a missed delivery', () => {
  // 29 Dec: a 10:39 Jerusalem signup was counted as due and failed the watchdog for a send it
  // could never have been part of.
  const afterClose = new Date('2026-12-29T09:33:52Z');
  const late = pref('late', {consented_at:'2026-12-29T08:39:53Z'});
  const onTime = pref('onTime', {consented_at:'2026-12-29T07:00:00Z'});
  check([late], [], 'nothing_due_today', afterClose);
  check([onTime], [], 'missed_trigger', afterClose);
  check([late, onTime], [], 'missed_trigger', afterClose);
  check([late, pref('older', {consented_at:'2026-12-20T09:00:00Z'})], [row('older','sent','ok')], 'dispatches_resolved', afterClose);
  check([pref('legacy')], [], 'missed_trigger', afterClose);
});

test('a signup between the last sender tick and the window close is not a missed delivery', () => {
  // The sender's last tick is 09:20 Jerusalem; the window itself closes at 10:30. A signup at 10:00
  // could not have been served, so the watchdog must not call it a miss.
  const afterClose = new Date('2026-12-29T09:33:52Z');
  const midWindow = pref('mid', {consented_at:'2026-12-29T08:00:00Z'});
  const beforeTick = pref('early', {consented_at:'2026-12-29T07:10:00Z'});
  check([midWindow], [], 'nothing_due_today', afterClose);
  check([beforeTick], [], 'missed_trigger', afterClose);
  check([midWindow, pref('older', {consented_at:'2026-12-20T09:00:00Z'})], [row('older','sent','ok')], 'dispatches_resolved', afterClose);
  // Same rule on summer time, when 09:20 Jerusalem is 06:20 UTC.
  const summer = new Date('2026-06-16T07:30:00Z');
  check([pref('s1', {consented_at:'2026-06-16T07:00:00Z'})], [], 'nothing_due_today', summer);
  check([pref('s2', {consented_at:'2026-06-16T06:00:00Z'})], [], 'missed_trigger', summer);
});
