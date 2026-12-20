import test from 'node:test';
import assert from 'node:assert/strict';
import { DatabaseSync } from 'node:sqlite';
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { JOA_SYNC_NOT_BEFORE as Jan1, applyIngestTombstones, initializeJoaIntake, runJoaFreeSync, nextMonthUTC } from '../lib/joa-free-sync.ts';
import { createJoaFreeTransport } from '../lib/joa-free-transport.ts';
import { runJoaPreviewHourlyCheck, joaPreviewMayRespond } from '../lib/joa-preview-control.ts';
import { JOA_REMOVAL_FEEDS } from '../lib/joa-removal-proof.ts';

const day=86_400_000, min=60_000; const scope={category:'Operations & Admin',city:'Tel Aviv'};
const id=n=>`21defabc-0000-0000-0000-${String(n).padStart(12,'0')}`;
const job=(n, extra={})=>({id:id(n),company:'Fixture',company_slug:'fixture',country:'IL',status:'live',title:`Role ${n}`,apply_url:`https://careers.example.test/jobs/${n}`,...extra});
const listing=(now,data, options={})=>({status:200,charged:data.length,used:data.length,remaining:1000-data.length,resetAt:nextMonthUTC(now),data:{data,has_more:false,next_cursor:null},...options});
function inMemory(seed){ let state=structuredClone(seed);return {read:async()=>structuredClone(state),replace:async(previous,next)=>{if(state.revision!==previous)return false;state=structuredClone(next);return true;}}; }
function provider(now, rows=[], extra={}) {const calls=[];return {calls,estimate:async q=>{calls.push(['estimate',q]);return {month:new Date(now).toISOString().slice(0,7),used:0,totalEstimate:rows.length,...extra.estimate};},readListings:async q=>{calls.push(['list',q]);return listing(now,rows,extra.listing);}};}
const seed=(now=Jan1+day)=>initializeJoaIntake(scope,now-60*min,now);
const make=()=>{const now=Jan1+day;return {now,state:seed(now),store:inMemory(seed(now))};};

test('December no-op does not read state, make requests, publish or change ordinary data',async()=>{
 const fail=()=>{throw Error('unexpected external work');};
 const r=await runJoaFreeSync({read:fail,replace:fail},{estimate:fail,readListings:fail},scope,()=>Jan1-1);
 assert.equal(r.status,'not_due');assert.equal(r.recordsUsed,0);assert.equal(r.jobsAdded,0);assert.equal(r.providerRemaining,0);
});
test('bounded incremental query, append held jobs only, linked duplicates use one candidate and later-day replays do not create jobs',async()=>{
 const {now,state,store}=make();const p=provider(now,[job(1),job(1,{apply_url:'https://careers.example.test/renamed'}),job(2,{apply_url:'https://careers.example.test/jobs/1?utm_source=x'}),job(3,{apply_url:null})]);
 const r=await runJoaFreeSync(store,p,scope,()=>now);assert.equal(r.status,'done');assert.equal(r.recordsUsed,4);assert.equal(r.recordsReserved,34);assert.equal(r.candidatesAdded,1);assert.equal(r.duplicateRows,2);assert.equal(r.candidatesRejected,1);assert.equal(r.jobsAdded,0);
 const q=p.calls.find(([k])=>k==='list')[1]; assert.deepEqual(Object.fromEntries(q),{country:'IL',category:scope.category,city:scope.city,listed_after:new Date(state.checkpoint-2*min).toISOString(),listed_before:new Date(now-5*min).toISOString(),limit:'34'});
 const again=await runJoaFreeSync(store,p,scope,()=>now+5*min);assert.equal(again.status,'not_due');assert.equal(p.calls.length,2);
 const tomorrow=provider(now+day,[job(1),job(4)],{estimate:{used:4},listing:{used:6,remaining:994}});const r2=await runJoaFreeSync(store,tomorrow,scope,()=>now+day);assert.equal(r2.duplicateRows,1);assert.equal(r2.candidatesAdded,1);assert.equal(r2.upperUsed,6);assert.deepEqual((await store.read()).jobs.map(j=>j.status),['held','held']);
});
test('two durable SQLite connections share one atomic daily reservation before metered I/O',async()=>{
 const {now,state}=make();const dir=mkdtempSync(join(tmpdir(),'joa-free-sync-')),file=join(dir,'test.sqlite');const a=new DatabaseSync(file),b=new DatabaseSync(file);
 try{
  a.exec('create table sync(id integer primary key, rev integer not null, payload text not null)');a.prepare('insert into sync values(1,?,?)').run(0,JSON.stringify(state));
  function wrap(db){return {read:async()=>JSON.parse(db.prepare('select payload from sync where id=1').get().payload),replace:async(rev,next)=>db.prepare('update sync set rev=?,payload=? where id=1 and rev=?').run(next.revision,JSON.stringify(next),rev).changes===1};}
  const one=wrap(a),two=wrap(b),p=provider(now,[job(1)]);const base=p.readListings;p.readListings=async q=>{assert.equal((await two.read()).reports.at(-1).status,'reserved');await new Promise(r=>setTimeout(r,12));return base(q);};
  const results=await Promise.allSettled([runJoaFreeSync(one,p,scope,()=>now),runJoaFreeSync(two,p,scope,()=>now)]);
  assert.equal(results.filter(r=>r.status==='fulfilled'&&r.value.status==='done').length,1);assert.equal(p.calls.filter(x=>x[0]==='list').length,1);assert.equal((await two.read()).jobs.length,1);
 }finally{a.close();b.close();rmSync(dir,{recursive:true,force:true});}
});
test('at 999 or exhausted no metered request; estimate can raise 80% alert without spending',async()=>{
 for(const used of [999,1000]){const {now,state,store}=make();const p=provider(now,[job(1)],{estimate:{used}});const r=await runJoaFreeSync(store,p,scope,()=>now);assert.equal(r.status,'budget_stop');assert.equal(r.alert80,true);assert.equal(r.remainingBeforeCeiling,0);assert.equal(p.calls.filter(x=>x[0]==='list').length,0);assert.equal((await store.read()).checkpoint,state.checkpoint);}
 const {now,store}=make();const p=provider(now,[job(1)],{estimate:{used:800},listing:{used:801,remaining:199}});assert.equal((await runJoaFreeSync(store,p,scope,()=>now)).alert80,true);
});
test('a lost response spends no second request and preserves worst-case reservation and old checkpoint',async()=>{
 const {now,state,store}=make();const p=provider(now,[job(1)]);p.readListings=async()=>{throw Error('Connection dropped after provider received it');};
 const r=await runJoaFreeSync(store,p,scope,()=>now);assert.equal(r.status,'uncertain');assert.equal(r.recordsUsed,null);assert.equal(r.upperUsed,r.recordsReserved);assert.equal((await store.read()).checkpoint,state.checkpoint);
 const same=await runJoaFreeSync(store,p,scope,()=>now+min);assert.equal(same.status,'not_due');
 const p2=provider(now+day,[]);const next=await runJoaFreeSync(store,p2,scope,()=>now+day);assert.equal(next.status,'operator_hold');assert.equal(next.upperUsed,r.upperUsed);assert.equal(p2.calls.length,0);
});
test('stale and out-of-scope starts, rolling 24h UTC midnight, and previous-month counters',async()=>{
 const {now,state,store}=make();await assert.rejects(()=>runJoaFreeSync(store,provider(now),{category:'Retail'},()=>now),/scope/);
 await assert.rejects(()=>runJoaFreeSync(store,provider(now+9*day),scope,()=>now+9*day),/stale/);
 const at=Jan1+30*day+20*60*min;const edge={...seed(at),meterMonth:'2027-01',meterUpperUsed:999,lastRunAt:at,attemptDay:'2027-01-31'};const shared=inMemory(edge);
 const next=at+6*60*min;assert.equal((await runJoaFreeSync(shared,provider(next),scope,()=>next)).status,'not_due');
 const feb=at+day;assert.equal((await runJoaFreeSync(shared,provider(feb),scope,()=>feb)).upperUsed,0);assert.ok((await store.read()).checkpoint===state.checkpoint);
});
test('a denser interval is narrowed with zero-record estimates; partial or malformed response never advances checkpoint',async()=>{
 for(const bad of ['partial','wrong country','unverified usage']){
  const {now,state,store}=make(),p=provider(now);
  let i=0; p.estimate=async q=>{p.calls.push(['estimate',q]);return {month:'2027-01',used:0,totalEstimate:i++===0?90:2};};
  p.readListings=async q=>{p.calls.push(['list',q]);return listing(now,[job(1,{country:bad==='wrong country'?'US':'IL'})],bad==='partial'?{data:{data:[job(1)],has_more:true,next_cursor:'a-next-opaque'}}:bad==='unverified usage'?{used:null}:{});};
  const r=await runJoaFreeSync(store,p,scope,()=>now);assert.equal(r.status,bad==='partial'?'partial':'invalid_response');assert.equal((await store.read()).checkpoint,state.checkpoint);assert.equal((await store.read()).jobs.length,0);assert.equal(p.calls.length,3);assert.ok(p.calls[2][1].get('listed_before')<p.calls[0][1].get('listed_before'));
 }
});
test('source adapter accepts only active Explore and official provider routes; never permits full country, redirects, paid closure or changes',async()=>{
 const {now,store}=make();const calls=[];
 const providerFetch=async(u,options)=>{const url=new URL(u);calls.push([url,options]);const reply=(x,h={})=>Response.json(x,{headers:h});
  if(url.pathname==='/v1/me')return reply({plan:'explore',status:'active'});
  if(url.pathname==='/v1/me/export-estimate')return reply({remaining_unlimited:false,remaining_this_month:1000,estimated_rows:1});
  if(url.pathname==='/v1/jobs')return reply({data:[job(1)],next_cursor:null,has_more:false},{'X-JOA-Records-Charged':'1','X-RateLimit-Records-Limit':'1000','X-RateLimit-Records-Used':'1','X-RateLimit-Records-Remaining':'999','X-RateLimit-Records-Reset':String(nextMonthUTC(now)/1000)});
  throw Error('Unexpected route');
 };
 const transport=createJoaFreeTransport('sk_live_explicit_fixture_only',providerFetch,()=>now);
 await assert.rejects(()=>transport.readListings(new URLSearchParams({country:'IL'})),/invalid bounded/);
 await assert.rejects(()=>transport.readRemovals('/v1/jobs/closed',new URLSearchParams({country:'IL',limit:'200',since:new Date(now).toISOString()}),new AbortController().signal),/Unsupported/);
 const report=await runJoaFreeSync(store,transport,scope,()=>now);assert.equal(report.recordsUsed,1);assert.deepEqual(calls.map(([u])=>u.pathname),['/v1/me','/v1/me/export-estimate','/v1/jobs']);
 assert.ok(calls.every(([u,o])=>u.origin==='https://api.jobopportunitiesapi.org'&&o.redirect==='error'&&o.cache==='no-store'&&o.headers.Authorization.startsWith('Bearer ')));
});
test('independent authenticated ID feeds remove known candidates with no row spend; deadline and unavailable feed deny publication',async()=>{
 const {now,store}=make();await runJoaFreeSync(store,provider(now,[job(1),job(2),job(3)]),scope,()=>now);
 const base=new Date(now-20*min).toISOString(), stamp=new Date(now-min).toISOString(),cursors=Object.fromEntries(JOA_REMOVAL_FEEDS.map(f=>[f,base]));
 const control=inMemory({revision:0,phase:'unqualified',seed:{removed:[],cursors},notices:[{messageId:'fixture000',receivedAt:now-min,affectedIds:[],employerKeys:['other-fixture']}],startedAt:null,completedAt:null});
 const seen=[];const transport=createJoaFreeTransport('sk_live_explicit_fixture_only',async(u,o)=>{const url=new URL(u);seen.push([url,o]);const n=url.pathname.endsWith('withdrawn')?1:2;const since=url.searchParams.get('since');return Response.json(since===base?{data:[{id:id(n)}],count:1,next_since:`${stamp}|${id(n)}`}:{data:[],count:0,next_since:since});},()=>now);
 await runJoaPreviewHourlyCheck(control,transport.readRemovals,()=>now);const ready=await control.read();assert.equal(await applyIngestTombstones(store,ready),2);assert.equal(await applyIngestTombstones(store,ready),0);assert.equal(seen.length,4);assert.ok(seen.every(([u,o])=>u.searchParams.get('country')==='IL'&&o.headers.Authorization.startsWith('Bearer ')));
 assert.deepEqual((await store.read()).jobs.map(j=>[j.status,!!j.url]),[['removed',false],['removed',false],['held',true]]);
 assert.equal(joaPreviewMayRespond(ready,{supplierId:id(3),employerKey:'fixture'},now+60*min),false);
 await assert.rejects(()=>runJoaPreviewHourlyCheck(control,async()=>{throw Error('Fixture unavailable');},()=>now+45*min),/unavailable/);
 assert.equal(joaPreviewMayRespond(await control.read(),{supplierId:id(3),employerKey:'fixture'},now+45*min),false);
});

test('one global CAS suppresses a withdrawn row even if daily intake and removal interleave',async()=>{
 const {now,state}=make();const start=new Date(now-30*min).toISOString();const cursor={removed:[],cursors:Object.fromEntries(JOA_REMOVAL_FEEDS.map(f=>[f,start]))};
 const {splitJoaStore,openJoaPreviewStore}=await import('../ops/joa-preview/free-sync-store.ts');
 let atom={slot:'joa-free-israel-preview-v1',version:0,intake:state,removal:{revision:0,phase:'unqualified',seed:cursor,startedAt:null,completedAt:null,notices:[]}};
 const split=splitJoaStore({load:async()=>structuredClone(atom),cas:async(v,n)=>{if(atom.version!==v)return false;atom=structuredClone(n);return true;}});
 const api=provider(now,[job(1),job(2)]);const give=api.readListings;
 api.readListings=async(q)=>{
  const old=await split.removal.read();assert.equal(await split.removal.replace(old.revision,{...old,revision:old.revision+1,seed:{...cursor,removed:[id(1)]}}),true);
  return give(q);
 };
 const r=await runJoaFreeSync(split.intake,api,scope,()=>now);assert.equal(r.recordsUsed,2);assert.equal(r.candidatesAdded,1);assert.equal(r.jobsAdded,0);
 assert.deepEqual(atom.intake.jobs.map(x=>[x.status,!!x.url]),[['removed',false],['held',true]]);
 const ref='abcdefghijklmnopqrst';const env={VERCEL_ENV:'preview',JOA_FREE_PREVIEW_ENABLED:'1',JOA_ISOLATED_PROJECT_REF:ref,JOA_ISOLATED_STORE_URL:`https://${ref}.supabase.co`,JOA_ISOLATED_STORE_KEY:'fixture-secret-value-never-used-777'};
 const fail=()=>{throw Error('network is not allowed in this test');};
 assert.equal(openJoaPreviewStore({...env,VERCEL_ENV:'production'},fail),null);
 assert.equal(openJoaPreviewStore({...env,RADAR_SUPABASE_URL:env.JOA_ISOLATED_STORE_URL},fail),null);
 assert.ok(openJoaPreviewStore(env,fail));
});
