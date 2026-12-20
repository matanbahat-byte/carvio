import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {phase2StageAudience, phase2ObservedStage, phase2GuestStage} from '../lib/growth-phase2-stages.ts';
import {createAnalyticsDelivery} from '../lib/analytics-delivery.ts';
import {emitPhase2ObservedStage,emitProductEvent,PRODUCT_EVENT_CHANNEL} from '../lib/product-analytics.ts';
import {validateGuestEvent} from '../lib/guest-analytics.ts';

const id='eeeeeeee-0000-4000-8000-000000000080';
const privateFixture={channel:'email',method:'email_link',email:'fixture@example.test',search:'private',sessionId:'fixture-token',jobId:'fixture-listing'};

test('TypeScript and SQL use identical stage catalogs and cohort permissions',()=>{
  const sql=readFileSync('supabase/migrations/20261216100000_growth_analytics.sql','utf8');
  const catalog=sql.split('create function carvio_telemetry.phase2_stage_catalog()')[1].split('$$;')[0];
  const inSql=Object.fromEntries([...catalog.matchAll(/\('([a-z0-9_]+)','(both|account)'\)/g)].map(([,n,a])=>[n,a]));
  assert.deepEqual(inSql,phase2StageAudience);
  for (const [n,a] of Object.entries(phase2StageAudience)) {
    const eventName=`phase2_${n}`;
    assert.equal(phase2ObservedStage(eventName),n);
    assert.equal(phase2GuestStage(eventName),a==='both');
    assert.deepEqual(validateGuestEvent({id,eventName,...privateFixture}),a==='both'?{id,eventName}:null);
  }
  for (const eventName of ['phase2_whatsapp_joined','phase2_job_radar_email_job_clicked','phase2_toString','phase2___proto__','phase2_job_saved_success']) {
    assert.equal(phase2ObservedStage(eventName),null);
    assert.equal(validateGuestEvent({id,eventName}),null);
  }
});

test('the existing bridge emits only an allowlisted name and empty properties',()=>{
  const prior=globalThis.window;
  globalThis.window = new EventTarget();
  const seen=[];
  window.addEventListener(PRODUCT_EVENT_CHANNEL,event=>seen.push(event.detail));
  try {
    emitPhase2ObservedStage('whatsapp_channel_clicked');
    emitPhase2ObservedStage('whatsapp_joined');
    emitProductEvent('phase2_contextual_tool_opened',privateFixture);
    assert.deepEqual(seen,[{eventName:'phase2_whatsapp_channel_clicked',properties:{}},{eventName:'phase2_contextual_tool_opened',properties:{}}]);
  } finally { if(prior===undefined) delete globalThis.window; else globalThis.window=prior; }
});

test('authenticated delivery uses the same isolated switch and preserves legacy events',async()=>{
  for (const phase1Enabled of [undefined,false,true]) {
    const rows=[];
    const delivery=createAnalyticsDelivery({phase1Enabled,id:()=>id,send:async batch=>{rows.push(...batch);return {error:null};}});
    delivery.enqueue('phase2_contextual_tool_opened',privateFixture); // no matching account yet
    delivery.setOwner('fixture-account');
    delivery.enqueue('phase2_contextual_tool_opened',privateFixture);
    delivery.enqueue('phase2_whatsapp_joined',privateFixture);
    delivery.enqueue('career_tool_opened',{method:'cv'});
    await delivery.flush();
    assert.deepEqual(rows.map(r=>[r.event_name,r.properties]),phase1Enabled===true?[['phase2_contextual_tool_opened',{}],['career_tool_opened',{method:'cv'}]]:[['career_tool_opened',{method:'cv'}]]);
  }
});
