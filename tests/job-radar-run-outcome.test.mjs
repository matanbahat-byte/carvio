import test from 'node:test';
import assert from 'node:assert/strict';
import {classifyRadarRun} from '../lib/job-radar-run-outcome.ts';
import {radarDueToday,radarWindowState,radarJerusalemDate,radarLaterDispatchTickRemains} from '../lib/job-radar-schedule.ts';
const base={eligible:2,dueToday:2,windowState:'in'};
const sum=(o={})=>({sent:0,results:{},codes:{},stopped:'',...o});
test('run outcomes are told apart',()=>{
 assert.equal(classifyRadarRun({...base,summary:sum({sent:1,results:{sent:1}})}),'sent');
 assert.equal(classifyRadarRun({...base,summary:sum({results:{failed:1},codes:{gmail_oauth_failed:1}})}),'send_failed');
 assert.equal(classifyRadarRun({...base,summary:sum({stopped:'unknown_outcome',results:{unknown:1}})}),'send_failed');
 assert.equal(classifyRadarRun({...base,eligible:0,dueToday:0,summary:sum()}),'no_eligible_recipients');
 assert.equal(classifyRadarRun({...base,dueToday:0,summary:sum({results:{skipped:2},codes:{outside_schedule:2}})}),'nothing_due_today');
 assert.equal(classifyRadarRun({...base,windowState:'after',summary:sum({results:{skipped:2},codes:{outside_schedule:2}})}),'missed_window');
 assert.equal(classifyRadarRun({...base,summary:sum({results:{skipped:2},codes:{no_new_jobs:2}})}),'no_matches');
 assert.equal(classifyRadarRun({...base,summary:sum({results:{skipped:2},codes:{duplicate_or_revoked:2}})}),'already_sent_today');
 assert.equal(classifyRadarRun({...base,summary:sum({results:{skipped:1},codes:{some_other:1}})}),'other_skip');
});
test('window and due-day helpers use Jerusalem time',()=>{
 assert.equal(radarWindowState(new Date('2026-12-06T06:59:00Z')),'before');
 assert.equal(radarWindowState(new Date('2026-12-06T07:00:00Z')),'in');
 assert.equal(radarWindowState(new Date('2026-12-06T08:29:00Z')),'in');
 assert.equal(radarWindowState(new Date('2026-12-06T08:30:00Z')),'after');
 assert.equal(radarWindowState(new Date('2026-07-06T06:00:00Z')),'in');
 assert.equal(radarDueToday(new Date('2026-12-06T07:00:00Z'),1),true);
 assert.equal(radarDueToday(new Date('2026-12-07T07:00:00Z'),1),false);
 assert.equal(radarDueToday(new Date('2026-12-07T07:00:00Z'),7),true);
 assert.equal(radarJerusalemDate(new Date('2026-12-06T22:30:00Z')),'2026-12-07');
});

test('a budget stop is not a failure while a later tick can still finish the cohort', () => {
  // 31 Dec: the 07:02 tick sent 6 of 17 and stopped on its 120s budget; the 07:12 tick finished the rest.
  const budgetStop = sum({sent:6, results:{sent:6, skipped:4}, codes:{no_new_jobs:2, no_active_relevant_jobs:1}, stopped:'time_budget_reached'});
  assert.equal(classifyRadarRun({...base, laterTickRemains:true, summary:budgetStop}), 'partial_awaiting_next_tick');
  // The last tick of the morning has nothing after it, so a budget stop there stays red.
  assert.equal(classifyRadarRun({...base, laterTickRemains:false, summary:budgetStop}), 'send_failed');
  assert.equal(classifyRadarRun({...base, summary:budgetStop}), 'send_failed');
  // A real send failure is never excused by the budget, and other stop reasons stay fatal.
  const withFailure = sum({sent:5, results:{sent:5, failed:1}, codes:{gmail_send_failed:1}, stopped:'time_budget_reached'});
  assert.equal(classifyRadarRun({...base, laterTickRemains:true, summary:withFailure}), 'send_failed');
  assert.equal(classifyRadarRun({...base, laterTickRemains:true, summary:sum({sent:1, results:{sent:1}, stopped:'consecutive_failures'})}), 'send_failed');
  assert.equal(classifyRadarRun({...base, laterTickRemains:true, summary:sum({stopped:'send_cap_reached', results:{sent:25}})}), 'send_failed');
});

test('a later dispatch tick remains until the last tick of the morning', () => {
  assert.equal(radarLaterDispatchTickRemains(new Date('2026-12-31T07:02:00Z')), true);  // 09:02 Jerusalem
  assert.equal(radarLaterDispatchTickRemains(new Date('2026-12-31T07:12:00Z')), true);  // 09:12
  assert.equal(radarLaterDispatchTickRemains(new Date('2026-12-31T07:19:59Z')), true);  // just before the last tick
  assert.equal(radarLaterDispatchTickRemains(new Date('2026-12-31T07:20:00Z')), false); // 09:20, nothing later
  assert.equal(radarLaterDispatchTickRemains(new Date('2026-12-31T08:00:00Z')), false); // 10:00, after the last tick
  assert.equal(radarLaterDispatchTickRemains(new Date('2026-07-31T06:12:00Z')), true);  // 09:12 summer time
  assert.equal(radarLaterDispatchTickRemains(new Date('2026-07-31T06:20:00Z')), false); // 09:20 summer time
});
