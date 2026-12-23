import test from 'node:test';
import assert from 'node:assert/strict';
import {radarScheduleSlot,radarConsentCovers} from '../lib/job-radar-schedule.ts';
import {radarDispatchFixture} from './fixtures/job-radar-dispatch.mjs';
import {renderRadarEmail} from '../lib/job-radar-email.ts';
import {gmailRawMessage} from '../lib/job-radar-gmail.ts';
import {runRadarBatch} from '../lib/job-radar-runner.ts';
const TOKEN='123e4567-e89b-42d3-a456-426614174000';
test('consent versions cover only their own frequencies',()=>{
 assert.ok(radarConsentCovers('job-radar-v1',2)&&radarConsentCovers('job-radar-v1',3)&&radarConsentCovers('job-radar-v2',7)&&radarConsentCovers('job-radar-v2',1));
 assert.ok(!radarConsentCovers('job-radar-v1',7)&&!radarConsentCovers('job-radar-v2',3)&&!radarConsentCovers('job-radar-v3',7));
});
test('daily sends 09:00 Israel time every day; weekly only on Sunday',()=>{
 for(const day of ['2026-11-29','2026-11-30','2026-12-01','2026-12-02','2026-12-03','2026-12-04','2026-12-05'])assert.ok(radarScheduleSlot(new Date(day+'T07:00:00Z'),7),day);
 assert.equal(radarScheduleSlot(new Date('2026-11-29T08:30:00Z'),7),null);
 assert.ok(radarScheduleSlot(new Date('2026-11-29T07:00:00Z'),1));
 assert.equal(radarScheduleSlot(new Date('2026-11-30T07:00:00Z'),1),null);
});
test('v2 daily subscriber passes the dry-run gates; v2 with a v1 frequency is skipped',async()=>{
 const f=radarDispatchFixture();Object.assign(f.subscription,{consentVersion:'job-radar-v2',frequency:7});
 assert.equal((await f.run()).status,'dry_run_ready');
 const g=radarDispatchFixture();Object.assign(g.subscription,{consentVersion:'job-radar-v2',frequency:3});
 assert.deepEqual(await g.run(),{status:'skipped',code:'consent_or_verified_account_required'});
});
test('live mode is blocked without the live switch or an unsubscribe token',async()=>{
 const off=radarDispatchFixture();assert.equal((await off.run('live')).code,'live_disabled');
 const f=radarDispatchFixture({liveEnabled:true});Object.assign(f.subscription,{consentVersion:'job-radar-v2',frequency:7,unsubscribeToken:undefined});
 assert.equal((await f.run('live')).code,'unsubscribe_required');
 assert.equal(f.counts().sends,0);
 f.subscription.unsubscribeToken=TOKEN;assert.equal((await f.run('live')).status,'sent');assert.equal(f.counts().sends,1);
});
test('email footer: why they got it, reply invite, change-frequency and one-click unsubscribe links, no address by default; token is validated',()=>{
 const jobs=[{id:'greenhouse:fixture:1',title:'Recruitment Manager',company:'Example company',location:'Tel Aviv, Israel',url:'https://boards.greenhouse.io/fixture/jobs/1',provider:'greenhouse',postedAt:'2026-11-26T00:00:00Z'}];
 const m=renderRadarEmail({jobs,language:'en',unsubscribeToken:TOKEN,closeMatchIds:[jobs[0].id]});
 assert.match(m.text,/Close match/);assert.match(m.html,/Close match/);
 assert.match(renderRadarEmail({jobs,language:'he',closeMatchIds:[jobs[0].id]}).text,/התאמה קרובה/);
 assert.match(m.text,new RegExp('/radar/unsubscribe\\?t='+TOKEN));assert.match(m.html,/radar\/unsubscribe\?t=/);assert.match(m.text,/set up job alerts on CARVIO/);assert.match(m.text,/reply to this email/);assert.match(m.text,/Change frequency or search/);assert.match(m.text,/Unsubscribe in one click/);assert.doesNotMatch(m.text,/Fictional St/);
 assert.match(renderRadarEmail({jobs,language:'he',unsubscribeToken:TOKEN}).text,/הגדרת התראות משרות ב־CARVIO/);
 assert.match(m.unsubscribeUrl,new RegExp('^https://.+/api/radar/unsubscribe\\?t='+TOKEN+'$'));
 const bad=renderRadarEmail({jobs,language:'en',unsubscribeToken:'x"><script>'});assert.equal(bad.unsubscribeUrl,undefined);assert.doesNotMatch(bad.html,/script>/);
});
test('Gmail MIME has one-click List-Unsubscribe headers and rejects unsafe URLs',()=>{
 const msg={subject:'Hi',text:'t',html:'<p>t</p>',unsubscribeUrl:'https://carvio.example/api/radar/unsubscribe?t='+TOKEN};
 const raw=Buffer.from(gmailRawMessage('fixture@example.test',msg,'d'),'base64url').toString();
 assert.match(raw,/\r\nList-Unsubscribe: <https:\/\/carvio\.example\/api\/radar\/unsubscribe\?t=/);assert.match(raw,/\r\nList-Unsubscribe-Post: List-Unsubscribe=One-Click\r\n/);
 for(const url of ['http://x.test/u','https://x.test/u\r\nBcc: a@b.test','javascript:alert(1)'])assert.throws(()=>gmailRawMessage('fixture@example.test',{...msg,unsubscribeUrl:url},'d'),/invalid_unsubscribe_url/);
 assert.doesNotMatch(Buffer.from(gmailRawMessage('fixture@example.test',{subject:'Hi',text:'t',html:'t'},'d'),'base64url').toString(),/List-Unsubscribe/);
});
test('runner enforces send cap, throttle, and stops on unknown or fatal outcomes',async()=>{
 const sleeps=[];const sleep=async ms=>{sleeps.push(ms);};
 const ids=Array.from({length:10},(_,i)=>'u'+i);
 let s=await runRadarBatch({userIds:ids,dispatch:async()=>({status:'sent'}),maxSends:3,throttleMs:5,sleep});
 assert.equal(s.sent,3);assert.equal(s.stopped,'send_cap_reached');assert.deepEqual(sleeps,[1000,1000,1000]);
 s=await runRadarBatch({userIds:ids,dispatch:async()=>({status:'sent'}),maxSends:9999,sleep});assert.equal(s.sent,10);
 const big=Array.from({length:150},(_,i)=>'u'+i);s=await runRadarBatch({userIds:big,dispatch:async()=>({status:'sent'}),maxSends:9999,sleep});assert.equal(s.sent,100);
 // A single unknown (Gmail may have accepted for that user) no longer starves the rest of the batch.
 let n=0;s=await runRadarBatch({userIds:ids,dispatch:async()=>({status:++n===2?'unknown':'sent'}),sleep});assert.equal(s.stopped,'');assert.equal(s.checked,10);assert.equal(s.results.unknown,1);assert.equal(s.sent,9);
 // Consecutive unknowns still stop the run via the failure cap (systemic Gmail outage protection).
 s=await runRadarBatch({userIds:ids,dispatch:async()=>({status:'unknown'}),sleep});assert.equal(s.stopped,'consecutive_failures');assert.equal(s.checked,3);
 // A sent user resets the unknown/failure counter.
 n=0;s=await runRadarBatch({userIds:ids,dispatch:async()=>({status:(++n%3===0?'sent':'unknown')}),sleep});assert.equal(s.stopped,'');assert.equal(s.checked,10);
 s=await runRadarBatch({userIds:ids,dispatch:async()=>({status:'failed',code:'wrong_sender'}),sleep});assert.equal(s.stopped,'fatal_wrong_sender');assert.equal(s.checked,1);
 s=await runRadarBatch({userIds:ids,dispatch:async()=>({status:'failed',code:'preparation_failed'}),sleep});assert.equal(s.stopped,'consecutive_failures');assert.equal(s.checked,3);
 s=await runRadarBatch({userIds:ids,dispatch:async()=>({status:'skipped'}),sleep});assert.equal(s.checked,10);assert.equal(s.stopped,'');
 // Wall-clock guardrail: a slow provider can never blow the host budget; unprocessed users stay unclaimed for the next tick.
 let t=0;s=await runRadarBatch({userIds:ids,dispatch:async()=>{t+=30000;return {status:'sent'};},maxRunMs:60000,now:()=>t,sleep});assert.equal(s.stopped,'time_budget_reached');assert.equal(s.checked,2);
 s=await runRadarBatch({userIds:ids,dispatch:async()=>({status:'sent'}),maxSends:3,maxRunMs:999999,sleep});assert.equal(s.stopped,'send_cap_reached');
});
