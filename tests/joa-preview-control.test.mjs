import assert from 'node:assert/strict';
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { DatabaseSync } from 'node:sqlite';
import { test } from 'node:test';
import { JOA_REMOVAL_FEEDS } from '../lib/joa-removal-proof.ts';
import { JOA_HARD_SERVE_WINDOW_MS, JOA_CHECK_DEADLINE_MS, applyJoaPreviewRemovalNotice, joaPreviewMayRespond, runJoaPreviewHourlyCheck } from '../lib/joa-preview-control.ts';
const now = Date.parse('2026-12-16T10:00:00Z');
const seedAt = '2026-12-16T09:40:00.000Z';
const A = {supplierId:'12345678-1111-4111-8111-123456789abc',employerKey:'fixture-employer'};
const B = {supplierId:'12345678-2222-4222-8222-123456789abc',employerKey:'another-employer'};
const C = {supplierId:'12345678-3333-4333-8333-123456789abc',employerKey:'fixture-employer'};
const [withdrawn, expired] = JOA_REMOVAL_FEEDS;
const empty = q => ({data:[], count:0, next_since:q.get('since')});
const valid = {revision:0,phase:'unqualified',seed:{cursors:{[withdrawn]:seedAt,[expired]:seedAt},removed:[]}, startedAt:null,completedAt:null,notices:[]};
function stores(t){
 const dir=mkdtempSync(join(tmpdir(),'joa-proof-'));const file=join(dir,'gates.sqlite');const writer=new DatabaseSync(file), operator=new DatabaseSync(file);
 writer.exec('CREATE TABLE control (id INTEGER PRIMARY KEY, revision INTEGER NOT NULL, payload TEXT NOT NULL)');writer.prepare('INSERT INTO control VALUES (1,?,?)').run(0,JSON.stringify(valid));
 t.after(()=>{writer.close();operator.close();rmSync(dir,{recursive:true,force:true});});
 const adapt = db => ({ read:async()=>JSON.parse(db.prepare('SELECT payload FROM control WHERE id=1').get().payload), replace:async(rev,next)=>db.prepare('UPDATE control SET revision=?,payload=? WHERE id=1 AND revision=?').run(next.revision,JSON.stringify(next),rev).changes===1 });
 return [adapt(writer),adapt(operator)];
}
const notice = (scope={})=>({authority:'operator-verified-joa',account:'carvio',messageId:'simulated-gmail-id',receivedAt:now+100,affectedIds:[],employerKeys:[],...scope});
const allowed = async (store,j,at) => joaPreviewMayRespond(await store.read(),j,at);
test('serves only after both ID feeds drain, never beyond 60 minutes measured from start',async t=>{
 const [store]=stores(t); let nowish=now; const calls=[];
 assert.equal(await allowed(store,A,now),false);
 await runJoaPreviewHourlyCheck(store, async (feed,q)=>{calls.push(feed);assert.equal(q.get('country'),'IL');assert.equal(await allowed(store,A,nowish),false);nowish+=100;return empty(q);},()=>nowish);
 assert.deepEqual(calls.sort(),[...JOA_REMOVAL_FEEDS].sort());
 assert.equal(await allowed(store,A,now+199),false);
 assert.equal(await allowed(store,A,now+200),true);
 assert.equal(await allowed(store,A,now+JOA_HARD_SERVE_WINDOW_MS-1),true);
 assert.equal(await allowed(store,A,now+JOA_HARD_SERVE_WINDOW_MS),false);
});
test('feed failure and lateness hide everything and never renew old checkpoints or cursors',async t=>{
 const [store]=stores(t);
 await runJoaPreviewHourlyCheck(store,async (f,q)=>empty(q),()=>now);
 await assert.rejects(runJoaPreviewHourlyCheck(store,async(f,q)=>{if(f===expired) throw Error('fixture fail');return empty(q);},()=>now+500));
 const failed=await store.read();assert.equal(failed.phase,'failed');assert.deepEqual(failed.seed.cursors,valid.seed.cursors);
 assert.equal(await allowed(store,B,now+501),false);
 let later=now+900;
 await assert.rejects(runJoaPreviewHourlyCheck(store,async(f,q)=>{later+=JOA_CHECK_DEADLINE_MS;return empty(q);},()=>later),/timed out/);
 assert.equal(await allowed(store,A,later),false);
});
test('scoped operator-verified employer removal is immediate, permanent and idempotent across checks',async t=>{
 const [feed,inbox]=stores(t);await runJoaPreviewHourlyCheck(feed,async(f,q)=>empty(q),()=>now);
 const event=notice({employerKeys:[A.employerKey]});
 assert.equal(await applyJoaPreviewRemovalNotice(inbox,event,now+100),true);
 assert.equal(await allowed(feed,A,now+100),false);assert.equal(await allowed(feed,C,now+100),false);assert.equal(await allowed(feed,B,now+100),true);
 assert.equal(await applyJoaPreviewRemovalNotice(inbox,event,now+141),false);
 await runJoaPreviewHourlyCheck(feed,async(f,q)=>empty(q),()=>now+250);
 assert.equal(await allowed(feed,A,now+251),false);assert.equal(await allowed(feed,B,now+251),true);
});
test('email arriving mid-feed cannot be lost to feed CAS; a verified unmapped notice hides everything until scoped',async t=>{
 const [feed,inbox]=stores(t);let release;const waiting=new Promise(r=>{release=r;});let mark;const entered=new Promise(r=>{mark=r;});
 const first=runJoaPreviewHourlyCheck(feed, async(f,q)=>{mark();await waiting;return empty(q);},()=>now);
 await entered;
 await applyJoaPreviewRemovalNotice(inbox,notice(),now+100);
 release();await first;
 assert.equal(await allowed(feed,A,now+120),false);assert.equal(await allowed(feed,B,now+120),false);
 await applyJoaPreviewRemovalNotice(inbox,notice({affectedIds:[A.supplierId]}),now+150);
 assert.equal(await allowed(feed,A,now+150),false);assert.equal(await allowed(feed,B,now+150),true);
});
test('unverified email never changes state; ID-feed withdrawal and expiry remain effective across restart of a reader connection',async t=>{
 const [feed,inbox]=stores(t);
 await assert.rejects(applyJoaPreviewRemovalNotice(inbox,notice({authority:'email-from-header',affectedIds:[A.supplierId]}),now+100));
 assert.equal((await feed.read()).notices.length,0);
 const ids={[withdrawn]:A.supplierId,[expired]:B.supplierId};
 await runJoaPreviewHourlyCheck(feed,async(f,q)=>q.get('since')===seedAt ? {data:[{id:ids[f]}],count:1,next_since:`2026-12-16T09:59:00.000Z|${ids[f]}`} : empty(q),()=>now);
 assert.equal(await allowed(inbox,A,now+1),false);assert.equal(await allowed(inbox,B,now+1),false);assert.equal(await allowed(inbox,C,now+1),true);
});
test('a crashed/superseded run cannot make listings visible again after a newer failure',async t=>{
 const [feed,inbox]=stores(t);let release;const waiting=new Promise(r=>{release=r;});let mark;const entered=new Promise(r=>{mark=r;});let firstClock=now;
 const old=runJoaPreviewHourlyCheck(feed,async(f,q)=>{mark();await waiting;return empty(q);},()=>firstClock);
 const late=now+JOA_CHECK_DEADLINE_MS+1; await entered;
 await assert.rejects(runJoaPreviewHourlyCheck(inbox,async()=>{throw Error('newer transport failure');},()=>late));
 firstClock=late;release();await assert.rejects(old);
 assert.equal((await inbox.read()).startedAt,late);assert.equal((await inbox.read()).phase,'failed');
 assert.equal(await allowed(feed,B,late+1),false);
});
