import test from 'node:test';
import assert from 'node:assert/strict';
import {radarDispatchFixture} from './fixtures/job-radar-dispatch.mjs';

// Sunday 13:00 Jerusalem time: after the 09:00-10:29 send window.
const LATE=new Date('2026-11-29T11:00:00Z');
const clean=()=>{delete process.env.RADAR_FORCE_SLOT_DATE;};
const captureClaim=(f)=>{const claims=[];const orig=f.deps.store.claim.bind(f.deps.store);f.deps.store.claim=async(u,slot,mode,v)=>{claims.push({u,slot,mode,v});return orig(u,slot,mode,v);};return claims;};

test('an after-window run skips outside_schedule without the override',async()=>{
 clean();
 const f=radarDispatchFixture({now:LATE});
 const claims=captureClaim(f);
 const r=await f.run('dry-run');
 assert.deepEqual(r,{status:'skipped',code:'outside_schedule'});
 assert.equal(claims.length,0);
});

test('RADAR_FORCE_SLOT_DATE lets a due user claim the forced slot after the window',async()=>{
 process.env.RADAR_FORCE_SLOT_DATE='2026-11-29';
 try{
  const f=radarDispatchFixture({now:LATE});
  const claims=captureClaim(f);
  const r=await f.run('dry-run');
  assert.equal(claims.length,1);
  assert.equal(claims[0].slot,'2026-11-29');
  assert.notEqual(r.code,'outside_schedule');
 }finally{clean();}
});

test('a malformed override value is ignored',async()=>{
 process.env.RADAR_FORCE_SLOT_DATE='29/11/2026';
 try{
  const f=radarDispatchFixture({now:LATE});
  const claims=captureClaim(f);
  const r=await f.run('dry-run');
  assert.deepEqual(r,{status:'skipped',code:'outside_schedule'});
  assert.equal(claims.length,0);
 }finally{clean();}
});

test('a manual override cannot create a second slot by using another date',async()=>{
 process.env.RADAR_FORCE_SLOT_DATE='2026-11-28';
 try{
  const f=radarDispatchFixture({now:LATE});
  const claims=captureClaim(f);
  assert.deepEqual(await f.run('dry-run'),{status:'skipped',code:'outside_schedule'});
  assert.equal(claims.length,0);
 }finally{clean();}
});

test('the override never dispatches on a day the user is not due',async()=>{
 process.env.RADAR_FORCE_SLOT_DATE='2026-11-30';
 try{
  // Monday 13:00 Jerusalem time; frequency 1 (consent v2) sends on Sundays only.
  const f=radarDispatchFixture({now:new Date('2026-11-30T11:00:00Z'),subscription:{frequency:1,consentVersion:'job-radar-v2'}});
  const claims=captureClaim(f);
  const r=await f.run('dry-run');
  assert.deepEqual(r,{status:'skipped',code:'outside_schedule'});
  assert.equal(claims.length,0);
 }finally{clean();}
});
