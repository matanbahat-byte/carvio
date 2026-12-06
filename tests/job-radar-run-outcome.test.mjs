import test from 'node:test';
import assert from 'node:assert/strict';
import {classifyRadarRun} from '../lib/job-radar-run-outcome.ts';
import {radarDueToday,radarWindowState,radarJerusalemDate} from '../lib/job-radar-schedule.ts';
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
