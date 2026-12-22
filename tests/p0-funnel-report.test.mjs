import test from 'node:test';
import assert from 'node:assert/strict';
import {P0_FUNNEL_EVENTS,summarizeP0Funnel} from '../lib/p0-funnel-report.ts';
const coverage=Object.fromEntries(P0_FUNNEL_EVENTS.map(event=>[event,true]));
const entry='2026-12-01';
const config={coverage,cohortStartDay:entry,cohortEndDay:'2026-12-08',observedThroughDay:'2026-12-08'};
const row=(actor,event,offset=0,extra={})=>({id:`${actor}:${event}:${offset}`,actor,visit:`${actor}-first`,event,at:Date.parse(`${entry}T08:00:00Z`)+offset,day:entry,...extra});
test('retries, duplicate search/open signals and excluded accounts cannot inflate conversion',()=>{
 const submit=row('a','search_submitted',1000,{attempt:'one'});
 const data=[row('a','landing_view',0,{source:'linkedin',device:'mobile'}),submit,submit,row('a','search_submitted',2000,{attempt:'one'}),row('a','job_opened',3000,{attempt:'one'}),row('a','job_opened',3100,{attempt:'one'}),row('a','job_opened',3300,{attempt:'external-only'}),row('a','signup_clicked',3400),row('a','signup_started',3700),row('a','signup_completed',5200),row('a','email_verified',5300),row('a','job_alert_consent_saved',7200),row('b','landing_view'),row('b','search_submitted',900,{attempt:'two'}),row('b','job_opened',800,{attempt:'two'}),row('c','landing_view'),row('c','job_opened',3000,{excluded:'internal'}),row('x','landing_view',0,{excluded:'test'}),row('z','landing_view',0,{excluded:'automated'})];
 const report=summarizeP0Funnel(data,config);
 assert.deepEqual(report.visitorToSearch,{numerator:2,denominator:2,rate:1});
 assert.deepEqual(report.searchToJob,{numerator:1,denominator:2,rate:.5});
 assert.deepEqual(report.visitorToSignup,{numerator:1,denominator:2,rate:.5});
 assert.deepEqual(report.signupToConsent,{numerator:1,denominator:1,rate:1});
 assert.deepEqual(report.signupStages.map(e=>e.count),[2,1,1,1,1]);
 assert.equal(report.dimensions.find(e=>e.value==='linkedin').visitorToSignup.rate,1);
});
test('mature cohorts only, and results cannot assert missing signup observer coverage',()=>{
 const report=summarizeP0Funnel([
  row('a','landing_view'),row('a','return_visit',86_400_000,{day:'2026-12-02',visit:'next-day'}),
  row('a','return_visit',7*86_400_000,{day:'2026-12-08',visit:'next-week'}),
  row('b','landing_view',7*86_400_000,{day:'2026-12-08'}),
  row('a','signup_completed',6000),row('a','search_submitted',2000),
 ],{...config,coverage:{...coverage,signup_completed:false,email_verified:false}});
 assert.deepEqual(report.retention.map(e=>e.result), [{numerator:1,denominator:1,rate:1},{numerator:1,denominator:1,rate:1}]);
 assert.equal(report.visitorToSignup,null);assert.equal(report.signupToConsent,null);
 assert.equal(report.searchToJob,null);assert.equal(report.unpairedSubmissions,1);
 assert.equal(report.dimensions.find(e=>e.dimension==='device').visitorToSignup,null);
});
