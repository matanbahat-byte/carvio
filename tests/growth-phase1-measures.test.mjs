import test from 'node:test';
import assert from 'node:assert/strict';
import {phase1RateDelta, phase1StageRate} from '../lib/growth-phase1-measures.ts';
const cohort = (eligible, progressed, covered = true) => ({covered,eligible,progressed});

test('missing and immature coverage are not zeros; covered empty cohorts have no rate', () => {
  assert.equal(phase1StageRate(cohort(100,0,false)),null);
  assert.equal(phase1StageRate(cohort(100,null)),null);
  assert.deepEqual(phase1StageRate(cohort(0,0)),{eligible:0,progressed:0,progressionRate:null,dropOffRate:null});
  assert.deepEqual(phase1StageRate(cohort(10,0)),{eligible:10,progressed:0,progressionRate:0,dropOffRate:1});
});

test('refuses inconsistent counts and rates across different definitions or incomplete windows', () => {
  for (const row of [cohort(4,5),cohort(-1,0),cohort(3,0.5),cohort(Infinity,0)]) assert.equal(phase1StageRate(row),null);
  assert.equal(phase1RateDelta(cohort(20,5), cohort(20,10), false),null);
  assert.equal(phase1RateDelta(cohort(20,5), cohort(20,10,false), true),null);
  assert.deepEqual(phase1RateDelta(cohort(20,5), cohort(20,10), true),{percentagePoints:25,relativeChange:1});
  assert.deepEqual(phase1RateDelta(cohort(20,0), cohort(20,10), true),{percentagePoints:50,relativeChange:null});
});

import {createAnalyticsDelivery} from '../lib/analytics-delivery.ts';
import {validateGuestEvent} from '../lib/guest-analytics.ts';
const id = 'eeeeeeee-0000-4000-8000-000000000001';
const sensitive = {email:'fixture@example.test',token:'fixture',sessionId:'fixture',screen:'fixture',elapsedSeconds:1};

test('Phase 1 observations keep only ID and stage and fail closed outside the signed collector gate', async () => {
  assert.deepEqual(validateGuestEvent({...sensitive,id,eventName:'auth_prompt_viewed'}),{id,eventName:'auth_prompt_viewed'});
  for (const eventName of ['auth_completed','job_saved_success','job_saved_failed']) assert.equal(validateGuestEvent({id,eventName}),null);
  const rows=[];
  const config={id:()=>id,send:async batch=>{ rows.push(...batch); return {error:null}; }};
  const off = createAnalyticsDelivery(config);
  off.setOwner('fixture-a'); off.enqueue('save_clicked',sensitive); await off.flush();
  assert.deepEqual(rows,[]);
  const on = createAnalyticsDelivery({...config,phase1Enabled:true});
  on.setOwner('fixture-a'); on.enqueue('save_clicked',sensitive); await on.flush();
  assert.equal(rows.length,1);
  assert.deepEqual(rows[0].properties,{});
});
