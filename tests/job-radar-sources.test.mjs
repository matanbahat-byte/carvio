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
test('HTTP errors, malformed JSON payloads and oversized bodies fail closed and back off',async()=>{
 for(const make of [()=>new Response('',{status:429}),()=>response({error:'bad'}),()=>new Response('x'.repeat(2_000_001),{headers:{'content-type':'application/json'}})]) {
  let calls=0;const collect=createRadarSourceCollector(async()=>{calls++;return make();},[source]);
  assert.equal((await collect()).snapshots.length,0);assert.equal((await collect()).snapshots.length,0);assert.equal(calls,1);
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


test('link verification pins provider and identity, fails closed on redirected or broken ATS responses',async()=>{
  const job={id:'greenhouse:fixture:123',provider:'greenhouse',url:'https://employer.example/careers?gh_jid=123'};
  const official='https://job-boards.greenhouse.io/fixture/jobs/123';
  assert.equal(await verifyRadarApplication(job,async(url,options)=>{
    assert.equal(url,'https://boards-api.greenhouse.io/v1/boards/fixture/jobs/123?questions=true');
    assert.equal(options.redirect,'manual');
    return Response.json({id:123,questions:[{fields:[{name:'email'}]}]});
  }),official);
  for (const response of [new Response(null,{status:404}),new Response(null,{status:410}),Response.redirect('https://employer.example/jobs'),Response.json({}),new Response('Not HTML')]) {
    assert.equal(await verifyRadarApplication(job,async()=>response),null);
  }
  for (const candidate of [{...job,id:'greenhouse:fixture:123:extra'},{...job,id:'lever:fixture:123',provider:'lever'},{...job,provider:'lever'}]) {
    assert.equal(await verifyRadarApplication(candidate,async()=>assert.fail('unexpected remote request')),null);
  }
});

test('Lever returns an exact form with an email input, not a generic 200 HTML page',async()=>{
 const j={id:'lever:fixture:one',provider:'lever',url:'https://jobs.lever.co/fixture/one'};
 assert.equal(await verifyRadarApplication(j,async u=>{assert.equal(u,j.url+'/apply');return new Response('<!doctype html><form id="application-form"><input name="email"></form>',{headers:{'content-type':'text/html'}});}),j.url);
 assert.equal(await verifyRadarApplication(j,async()=>new Response('<!doctype html><p>Back to jobs</p>',{headers:{'content-type':'text/html'}})),null);
});
