import test from 'node:test';
import assert from 'node:assert/strict';
import { createRadarSourceCollector, verifyRadarApplication } from '../lib/job-radar-sources.ts';
const source={board:{provider:'lever',token:'fixture',company:'Fixture'},permissionReference:'fixture-only'};
const response=(payload=[])=>Response.json(payload);
test('checks the official ATS path without following a redirect or fetching employer-controlled hosts',async()=>{
 const job={id:'greenhouse:fixture:123',url:'https://employer.example/careers?gh_jid=123'};
 const checked=await verifyRadarApplication(job,async(url,options)=>{
  assert.equal(url,'https://job-boards.greenhouse.io/fixture/jobs/123');
  assert.equal(options.redirect,'manual');
  return new Response('<!doctype html><p>Apply</p>',{headers:{'content-type':'text/html'}});
 });
 assert.equal(checked.url,'https://job-boards.greenhouse.io/fixture/jobs/123');
 const withoutHeader=await verifyRadarApplication(job,async()=>new Response(new TextEncoder().encode('<html><body>Apply</body></html>')));
 assert.equal(withoutHeader.url,checked.url);
 assert.equal(await verifyRadarApplication(job,async()=>Response.redirect('https://example.com')),null);
 assert.equal(await verifyRadarApplication(job,async()=>new Response(null,{status:404})),null);
});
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
 const wide=createRadarSourceCollector(async()=>{wideCalls++;return response();},Array.from({length:31},(_,i)=>({...source,board:{...source.board,token:`wide${i}`}})));
 assert.equal((await wide()).snapshots.length,30);assert.equal(wideCalls,30);
 assert.equal((await createRadarSourceCollector(async()=>{throw Error('must not fetch');},[{...source,permissionReference:''}])()).snapshots.length,0);
});
