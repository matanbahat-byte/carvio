import test from 'node:test';
import assert from 'node:assert/strict';
import {createRadarRecoverySlot,radarRecoveryCandidates} from '../lib/job-radar-recovery-preview.ts';
import {radarDispatchFixture} from './fixtures/job-radar-dispatch.mjs';

const who='fixture-user';
const day='2026-11-29'; // local Sunday; winter Jerusalem time is UTC+2.
const late='2026-11-29T10:15:00Z';
// 13:00 is a fixture value only, never an adopted cutoff.
const setup=(over={})=>createRadarRecoverySlot({enabled:true,day,cutoffLocal:'13:00',verifiedHistoryUserIds:[who],...over});
const at=(stamp=late)=>new Date(stamp);
const users=[{userId:who,frequency:7},{userId:who,frequency:7},{userId:'unverified-history',frequency:7}];
function fixture(over={}) {
 const f=radarDispatchFixture({liveEnabled:true,...over});
 f.deps.recoverySlot=setup();
 // Keep catalogue snapshot freshness relative to the fixture's current time.
 const collect=f.deps.collectFresh;
 f.deps.now=()=>at();
 f.deps.collectFresh=async(...args)=>{const r=await collect(...args);r.snapshots.forEach(s=>s.fetchedAt=f.deps.now().toISOString());return r;};
 return f;
}

test('unconfigured and invalid policies fail closed; exact Israel day, due schedules and exclusive cutoff',()=>{
 assert.equal(createRadarRecoverySlot()(at(),who,7),null);
 for (const cutoffLocal of ['','10:30','09:30','24:00','13:60'])assert.equal(setup({cutoffLocal})(at(),who,7),null);
 const p=setup();
 assert.equal(p(at('2026-11-29T08:29:59Z'),who,7),null);
 assert.equal(p(at('2026-11-29T08:30:00Z'),who,2),day);
 assert.equal(p(at('2026-11-29T10:59:59Z'),who,7),day);
 assert.equal(p(at('2026-11-29T11:00:00Z'),who,7),null);
 assert.equal(p(at('2026-11-30T10:15:00Z'),who,7),null);
 assert.equal(p(at(),'unverified-history',7),null);
 assert.equal(setup({day:'2026-11-30'})(at('2026-11-30T10:15:00Z'),who,3),null);
 const summer=setup({day:'2026-07-05'});
 assert.equal(summer(at('2026-07-05T07:30:00Z'),who,7),'2026-07-05');
 assert.equal(summer(at('2026-07-05T10:00:00Z'),who,7),null);
});

test('incomplete snapshot or an existing claim excludes the user, not just a sent receipt',()=>{
 const p=setup();
 assert.deepEqual(radarRecoveryCandidates(at(),p,users,new Set(),false),[]);
 assert.deepEqual(radarRecoveryCandidates(at(),p,users,new Set([who]),true),[]);
 assert.deepEqual(radarRecoveryCandidates(at(),p,users,new Set(),true),[users[0]]);
});

test('production default still refuses late; explicitly bound fixture enforces consent, due, links, no-repeat and no-empty',async()=>{
 const unconfigured=fixture();delete unconfigured.deps.recoverySlot;
 assert.equal((await unconfigured.run('live')).code,'outside_schedule');assert.equal(unconfigured.counts().sends,0);
 for(const over of [{subscription:{enabled:false}},{subscription:{verified:false}},{subscription:{frequency:7,consentVersion:'job-radar-v1'}},{jobs:[]},{sent:Array.from({length:6},(_,i)=>({id:`greenhouse:fixture:${i+1}`,url:`https://boards.greenhouse.io/fixture/jobs/${i+1}`}))},{verifyApplication:()=>null}]) {
  const f=fixture(over);assert.notEqual((await f.run('live')).status,'sent');assert.equal(f.counts().sends,0);
 }
 const f=fixture({subscription:{frequency:7,consentVersion:'job-radar-v2'}});
 assert.deepEqual(await f.run('live'),{status:'sent',jobs:3}); assert.equal(f.counts().sends,1);
});

test('morning and recovery share the same live claim; concurrent recovery never resends unknown',async()=>{
 const f=radarDispatchFixture({liveEnabled:true,uncertain:true});
 assert.equal((await f.run('live')).status,'unknown');
 f.deps.now=()=>at();f.deps.recoverySlot=setup();
 const attempts=await Promise.all([f.run('live'),f.run('live')]);
 assert.deepEqual(attempts.map(r=>r.code),['duplicate_or_revoked','duplicate_or_revoked']);assert.equal(f.counts().sends,1);
 const g=fixture();
 const results=await Promise.all([g.run('live'),g.run('live')]);
 assert.equal(results.filter(r=>r.status==='sent').length,1); assert.equal(g.counts().sends,1);
});

test('revoked after preparation or closed while awaiting SQL never reaches the provider',async()=>{
 const revoked=fixture({latest:{enabled:false}});assert.equal((await revoked.run('live')).status,'cancelled');assert.equal(revoked.counts().sends,0);
 const expired=fixture();expired.deps.store.gate=async()=>{expired.deps.now=()=>at('2026-11-29T11:00:00Z');return true;};
 assert.equal((await expired.run('live')).code,'recovery_window_closed');assert.equal(expired.counts().sends,0);
});

test('75 synthetic due accounts make disjoint progress across waves without revisiting unknown or no-match',async()=>{
 const {runRadarBatch}=await import('../lib/job-radar-runner.ts');
 const people=Array.from({length:75},(_,i)=>({userId:`synthetic-${String(i).padStart(2,'0')}`,frequency:7}));
 const policy=setup({verifiedHistoryUserIds:people.map(p=>p.userId)});
 const claims=new Map();const attempted=[];
 for(let wave=0;wave<5&&claims.size<75;wave++){
  let elapsed=0;
  const next=radarRecoveryCandidates(at(),policy,people,new Set(claims.keys()),true);
  await runRadarBatch({userIds:next.map(x=>x.userId),maxSends:25,maxRunMs:120000,now:()=>elapsed,sleep:async()=>{},dispatch:async id=>{
   assert.ok(!claims.has(id));attempted.push(id);elapsed+=5000;
   const status=id==='synthetic-02'?'unknown':id==='synthetic-05'?'skipped':'sent';claims.set(id,status);return {status};
  }});
 }
 assert.equal(claims.size,75);assert.equal(new Set(attempted).size,75);assert.equal(attempted.length,75);
 assert.equal([...claims.values()].filter(x=>x==='sent').length,73);
});
