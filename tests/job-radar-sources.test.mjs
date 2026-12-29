import test from 'node:test';
import assert from 'node:assert/strict';
import { createRadarSourceCollector, verifyRadarApplication } from '../lib/job-radar-sources.ts';
const source={board:{provider:'lever',token:'fixture',company:'Fixture'},permissionReference:'fixture-only'};
const response=(payload=[])=>Response.json(payload);
test('an empty source list makes no requests',async()=>{
 let calls=0; const result=await createRadarSourceCollector(async()=>{calls++;return response();},[])();
 assert.equal(calls,0); assert.deepEqual(result.blockers,['no_authorized_source']);
});
test('reuses cache and coalesces concurrent collections without exposing user preferences',async()=>{
 let calls=0;
 const collect=createRadarSourceCollector(async(url,options)=>{calls++;assert.equal(url,'https://api.lever.co/v0/postings/fixture?mode=json');assert.equal(options.redirect,'error');return response();},[source]);
 const results=await Promise.all([collect(),collect()]);
 assert.equal(results[0].snapshots.length,1);assert.equal(results[1].snapshots.length,1);
 await collect(); assert.equal(calls,1);
});
test('HTTP errors, malformed JSON payloads and oversized bodies fail closed, retry once, then back off',async()=>{
 for(const make of [()=>new Response('',{status:429}),()=>response({error:'bad'}),()=>new Response('x'.repeat(2_000_001),{headers:{'content-type':'application/json'}})]) {
  let calls=0;const collect=createRadarSourceCollector(async()=>{calls++;return make();},[source]);
  assert.equal((await collect()).snapshots.length,0);assert.equal((await collect()).snapshots.length,0);assert.equal(calls,2);
 }
});
test('missing permissions are skipped and per-run request budget is bounded',async()=>{
 let calls=0;
 const collect=createRadarSourceCollector(async()=>{calls++;return response();},Array.from({length:9},(_,i)=>({...source,board:{...source.board,token:`fixture${i}`}})));
 assert.equal((await collect()).snapshots.length,9);assert.equal(calls,9);
 let wideCalls=0;
 const wide=createRadarSourceCollector(async()=>{wideCalls++;return response();},Array.from({length:25},(_,i)=>({...source,board:{...source.board,token:`wide${i}`}})));
 assert.equal((await wide()).snapshots.length,20);assert.equal(wideCalls,20);
 assert.equal((await createRadarSourceCollector(async()=>{throw Error('must not fetch');},[{...source,permissionReference:''}])()).snapshots.length,0);
});
test('refreshes only the selected boards and excludes jobs that disappeared',async()=>{
 const other={...source,board:{...source.board,token:'other'}};
 const calls=[];
 const collect=createRadarSourceCollector(async url=>{
  const token=new URL(url).pathname.split('/').at(-1);
  calls.push(token);
  return response(calls.length<=2?[{id:'open-at-first'}]:[]);
 },[source,other]);
 assert.equal((await collect()).snapshots.length,2);
 const refreshed=await collect(['lever:fixture:open-at-first']);
 assert.deepEqual(calls,['fixture','other','fixture']);
 assert.deepEqual(refreshed.snapshots.map(snapshot=>snapshot.payload),[[]]);
});


test('link verification pins provider and identity, follows the ATS redirect to the employer posting and rejects dead landings',async()=>{
  const job={id:'greenhouse:fixture:123',provider:'greenhouse',url:'https://employer.example/careers?gh_jid=123'};
  const official='https://job-boards.greenhouse.io/fixture/jobs/123';
  const employer='https://employer.example/jobs/position/123?gh_jid=123';
  assert.equal(await verifyRadarApplication(job,async(url,options)=>{
    assert.equal(url,official);
    assert.equal(options.redirect,'manual');
    return new Response('<!doctype html><p>Apply</p>',{headers:{'content-type':'text/html; charset=utf-8'}});
  }),official);
  // Greenhouse answers 302 to the company careers domain; the final posting URL is the one we hand out.
  let hops=0;
  assert.equal(await verifyRadarApplication(job,async(url)=>{
    hops++;
    if(url===official)return new Response(null,{status:302,headers:{location:employer}});
    assert.equal(url,employer);
    return new Response('<!doctype html><p>Apply</p>',{headers:{'content-type':'text/html; charset=utf-8'}});
  }),employer);
  assert.equal(hops,2);
  // A redirect that lands on a generic careers page without the job id is a dead posting.
  assert.equal(await verifyRadarApplication(job,async(url)=>url===official
    ?new Response(null,{status:302,headers:{location:'https://employer.example/careers'}})
    :new Response('<!doctype html><p>All jobs</p>',{headers:{'content-type':'text/html; charset=utf-8'}})),null);
  // More than three redirects fails closed.
  assert.equal(await verifyRadarApplication(job,async url=>new Response(null,{status:302,headers:{location:`${url}?hop=1`}})),null);
  for (const response of [new Response(null,{status:404}),new Response(null,{status:410}),Response.json({}),new Response('Not HTML')]) {
    assert.equal(await verifyRadarApplication(job,async()=>response),null);
  }
  for (const candidate of [{...job,id:'greenhouse:fixture:123:extra'},{...job,id:'lever:fixture:123',provider:'lever'},{...job,provider:'lever'}]) {
    assert.equal(await verifyRadarApplication(candidate,async()=>assert.fail('unexpected remote request')),null);
  }
});
test('an explicit revalidation retries a board that is still inside its failure backoff',async()=>{
 let calls=0;let fail=true;
 const collect=createRadarSourceCollector(async()=>{calls++;return fail?new Response('',{status:503}):response([{id:'1'}]);},[source]);
 assert.equal((await collect()).snapshots.length,0);
 assert.equal(calls,2);
 fail=false;
 const retried=await collect(['lever:fixture:retry']);
 assert.equal(retried.snapshots.length,1);
 assert.equal(calls,3);
});
