import test from 'node:test';
import assert from 'node:assert/strict';
import {nextStepSlot,nextStepEligible,israelDate} from '../lib/next-step-schedule.ts';
import {renderNextStepEmail} from '../lib/next-step-email.ts';
import {runNextStepDispatch} from '../lib/next-step-dispatch.ts';
import {gmailRawMessage} from '../lib/job-radar-gmail.ts';
import {runRadarBatch} from '../lib/job-radar-runner.ts';
const TOKEN='123e4567-e89b-42d3-a456-426614174000';
const NOW=new Date('2026-12-03T07:00:00Z'); // 09:00 Israel, Thursday
function fixture(over={},liveEnabled=false){
 const subject={version:'2026-12-01T10:00:00.123456+00:00',language:'he',unsubscribeToken:TOKEN,role:'Recruiter',email:'a@example.com',verified:true,lastSignInAt:'2026-12-02T15:00:00Z',...over};
 const log={claims:0,gates:0,sends:0,finished:[]};let gateOk=true;
 const deps={liveEnabled,now:()=>NOW,
  store:{read:async()=>subject,claim:async()=>{log.claims++;return 'id1';},gate:async()=>{log.gates++;return gateOk;},finish:async(id,s,c)=>{log.finished.push([s,c]);}},
  transport:{verifySender:async()=>'carvio.team@gmail.com',send:async()=>{log.sends++;return 'gm1';}}};
 return {subject,log,deps,setGate:v=>{gateOk=v;},run:(mode='dry-run')=>runNextStepDispatch('u1',deps,mode)};
}
test('slot is 09:00-09:14 Israel time only',()=>{
 assert.equal(nextStepSlot(new Date('2026-12-03T07:00:00Z')),'2026-12-03');
 assert.equal(nextStepSlot(new Date('2026-12-03T07:15:00Z')),null);
 assert.equal(nextStepSlot(new Date('2026-12-03T06:59:00Z')),null);
 assert.equal(nextStepSlot(new Date('NaN')),null);
 assert.equal(israelDate(new Date('2026-12-02T22:30:00Z')),'2026-12-03');
});
test('eligible only when last active on the previous Israel date',()=>{
 assert.ok(nextStepEligible('2026-12-03','2026-12-02T08:00:00Z'));
 assert.ok(nextStepEligible('2026-12-03','2026-12-02T21:30:00Z'));   // 23:30 Israel, still yesterday
 assert.ok(!nextStepEligible('2026-12-03','2026-12-02T22:30:00Z'));  // 00:30 Israel today = already back
 assert.ok(!nextStepEligible('2026-12-03','2026-12-01T08:00:00Z'));
 assert.ok(!nextStepEligible('2026-12-03',null));
});
test('dry run passes the gates for a returning-eligible user and never sends',async()=>{
 const f=fixture();assert.deepEqual(await f.run(),{status:'dry_run_ready'});assert.equal(f.log.sends,0);assert.equal(f.log.gates,1);
});
test('skips: not verified, wrong day, outside schedule',async()=>{
 assert.equal((await fixture({verified:false}).run()).code,'consent_or_verified_account_required');
 assert.equal((await fixture({lastSignInAt:'2026-12-03T05:00:00Z'}).run()).code,'not_a_return_day');
 const f=fixture();f.deps.now=()=>new Date('2026-12-03T10:00:00Z');assert.equal((await f.run()).code,'outside_schedule');assert.equal(f.log.claims,0);
});
test('no consent basis means no read result and no claim',async()=>{
 const f=fixture();f.deps.store.read=async()=>null;assert.equal((await f.run()).status,'skipped');assert.equal(f.log.claims,0);
});
test('live is blocked without the switch or an unsubscribe token; then sends once',async()=>{
 assert.equal((await fixture().run('live')).code,'live_disabled');
 const f=fixture({unsubscribeToken:undefined},true);assert.equal((await f.run('live')).code,'unsubscribe_required');assert.equal(f.log.sends,0);
 const g=fixture({},true);assert.equal((await g.run('live')).status,'sent');assert.equal(g.log.sends,1);
});
test('activity or consent change right before the gate cancels the send',async()=>{
 const f=fixture({},true);let n=0;f.deps.store.read=async()=>({...f.subject,...(n++?{lastSignInAt:'2026-12-03T06:30:00Z'}:{})});
 assert.equal((await f.run('live')).status,'cancelled');assert.equal(f.log.sends,0);
 const g=fixture({},true);g.setGate(false);assert.equal((await g.run('live')).status,'cancelled');assert.equal(g.log.sends,0);
 const h=fixture({},true);let m=0;h.deps.store.read=async()=>({...h.subject,...(m++?{version:'2026-12-03T06:00:00+00:00'}:{})});
 assert.equal((await h.run('live')).status,'cancelled');
});
test('wrong sender stops before any send; a send error is recorded as unknown',async()=>{
 const f=fixture({},true);f.deps.transport.verifySender=async()=>'other@gmail.com';const r=await f.run('live');assert.deepEqual(r,{status:'failed',code:'wrong_sender'});assert.equal(f.log.sends,0);
 const g=fixture({},true);g.deps.transport.send=async()=>{throw new Error('boom');};const x=await g.run('live');assert.deepEqual(x,{status:'unknown',code:'delivery_requires_reconciliation'});
});
test('already claimed (7-day spacing or duplicate) skips without sending',async()=>{
 const f=fixture({},true);f.deps.store.claim=async()=>null;assert.equal((await f.run('live')).code,'duplicate_spacing_or_revoked');assert.equal(f.log.sends,0);
});
test('email renders in both languages with a one-click unsubscribe and no postal address',()=>{
 for(const language of ['he','en']){
  const m=renderNextStepEmail({language,role:'Recruiter <b>',displayName:'Dana',unsubscribeToken:TOKEN});
  assert.match(m.html,new RegExp(`dir="${language==='he'?'rtl':'ltr'}"`));
  assert.ok(m.html.includes(`/radar/unsubscribe?t=${TOKEN}&amp;lang=${language}`)||m.html.includes(`/radar/unsubscribe?t=${TOKEN}&lang=${language}`));
  assert.ok(!m.html.includes('<b>')&&m.html.includes('&lt;b&gt;'));
  assert.equal(m.unsubscribeUrl,`https://carvio-pi.vercel.app/api/radar/unsubscribe?t=${TOKEN}`);
  assert.ok(m.text.includes('/radar/unsubscribe?t='));
  assert.ok(m.subject.includes('CARVIO'));
 }
 assert.ok(renderNextStepEmail({language:'en'}).text.includes('action=stop'));
 assert.throws(()=>renderNextStepEmail({language:'en',origin:'https://evil.example'}));
});
test('message goes through the same Gmail builder with List-Unsubscribe headers',()=>{
 const m=renderNextStepEmail({language:'he',unsubscribeToken:TOKEN});
 const raw=Buffer.from(gmailRawMessage('a@example.com',m,'id1'),'base64url').toString();
 assert.match(raw,/List-Unsubscribe-Post: List-Unsubscribe=One-Click/);assert.match(raw,/From: CARVIO <carvio.team@gmail.com>/);
});
test('batch runner caps sends for reminders too',async()=>{
 const calls=[];const s=await runRadarBatch({userIds:['a','b','c'],maxSends:2,throttleMs:1000,sleep:async()=>{},dispatch:async id=>{calls.push(id);return {status:'sent'};}});
 assert.equal(s.sent,2);assert.equal(s.stopped,'send_cap_reached');
});
import {flushPendingNextStepOptin,setPendingNextStepOptin,hasPendingNextStepOptin} from '../lib/next-step-optin.ts';
const mem=()=>{const m=new Map();return {getItem:k=>m.get(k)??null,setItem:(k,v)=>m.set(k,v),removeItem:k=>m.delete(k)};};
test('opt-in is saved only after a real sign-in, only if the box was ticked, and retries on failure',async()=>{
 const calls=[];const ok={rpc:async(n,a)=>{calls.push([n,a]);return {error:null};}};
 const real={email_confirmed_at:'2026-12-02T10:00:00Z',is_anonymous:false};
 const s=mem();
 assert.equal(await flushPendingNextStepOptin(ok,real,'he',s),'none');assert.equal(calls.length,0);   // never ticked
 setPendingNextStepOptin(s,true);
 assert.equal(await flushPendingNextStepOptin(ok,{...real,is_anonymous:true},'he',s),'none');         // anonymous
 assert.equal(await flushPendingNextStepOptin(ok,{email_confirmed_at:null},'he',s),'none');            // unverified
 assert.equal(calls.length,0);assert.ok(hasPendingNextStepOptin(s));
 assert.equal(await flushPendingNextStepOptin({rpc:async()=>({error:{}})},real,'he',s),'failed');assert.ok(hasPendingNextStepOptin(s));
 assert.equal(await flushPendingNextStepOptin(ok,real,'en',s),'saved');
 assert.deepEqual(calls[0],['save_next_step_optin',{p_enabled:true,p_language:'en'}]);assert.ok(!hasPendingNextStepOptin(s));
 setPendingNextStepOptin(s,true);setPendingNextStepOptin(s,false);assert.ok(!hasPendingNextStepOptin(s));
});
