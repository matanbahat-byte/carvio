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
 const collect=createRadarSourceCollector(async(url,options)=>{calls++;assert.equal(url,'https://api.lever.co/v0/postings/fixture?mode=json');assert.equal(options.redirect,'manual');return response();},[source]);
 const results=await Promise.all([collect(),collect()]);
 assert.equal(results[0].snapshots.length,1);assert.equal(results[1].snapshots.length,1);
 await collect(); assert.equal(calls,1);
});
test('HTTP errors, malformed JSON payloads and oversized bodies fail closed and back off',async()=>{
 for(const make of [()=>new Response('',{status:429}),()=>response({error:'bad'}),()=>new Response('x'.repeat(12_000_001),{headers:{'content-type':'application/json'}})]) {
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
    assert.equal(url,official);
    assert.equal(options.redirect,'manual');
    return new Response('<!doctype html><p>Apply</p>',{headers:{'content-type':'text/html; charset=utf-8'}});
  }),official);
  for (const response of [new Response(null,{status:404}),new Response(null,{status:410}),Response.redirect('https://employer.example/jobs'),Response.json({}),new Response('Not HTML')]) {
    assert.equal(await verifyRadarApplication(job,async()=>response),null);
  }
  for (const candidate of [{...job,id:'greenhouse:fixture:123:extra'},{...job,id:'lever:fixture:123',provider:'lever'},{...job,provider:'lever'}]) {
    assert.equal(await verifyRadarApplication(candidate,async()=>assert.fail('unexpected remote request')),null);
  }
});

const walkme={board:{provider:'lever',token:'walkme',company:'WalkMe'},permissionReference:'fixture standing in for the existing approved global board'};
const walkmeUrl='https://api.lever.co/v0/postings/walkme?mode=json';
const metric=(collect,stage,event)=>collect.healthSummary().find(row=>row.board==='lever:walkme:global'&&row.stage===stage&&row.event===event)?.count??0;

test('global WalkMe recovers from one transient failure with coalescing, then cannot spend another retry',async()=>{
 const urls=[];
 const collect=createRadarSourceCollector(async(url,options)=>{
  urls.push(url);assert.equal(options.redirect,'manual');assert.equal(options.cache,'no-store');
  return urls.length===2?response([{id:'open'}]):new Response('hidden details',{status:503});
 },[walkme]);
 const results=await Promise.all([collect(),collect()]);
 assert.deepEqual(urls,[walkmeUrl,walkmeUrl]);
 assert.deepEqual(results.map(x=>x.snapshots[0].payload),[[{id:'open'}],[{id:'open'}]]);
 assert.equal(metric(collect,'initial','http_503'),1);
 assert.equal(metric(collect,'initial','retry_scheduled'),1);
 assert.equal(metric(collect,'initial','retry_recovered'),1);
 const revalidated=await collect(['lever:walkme:open']);
 assert.equal(revalidated.snapshots.length,0);
 assert.equal((await collect()).snapshots.length,0,'do not serve the old cache after a failed revalidation');
 assert.equal(metric(collect,'revalidate','http_503'),1);
 assert.equal(metric(collect,'revalidate','retry_scheduled'),0);
 assert.deepEqual(urls,[walkmeUrl,walkmeUrl,walkmeUrl]);
 assert.ok(!JSON.stringify(collect.healthSummary()).includes('hidden details'));
});

test('one extra attempt can protect selected-board revalidation and cannot retain closed jobs',async()=>{
 let calls=0;
 const collect=createRadarSourceCollector(async()=>{
  calls++;
  if(calls===1)return response([{id:'previously-open'}]);
  if(calls===2)throw new TypeError('provider debug detail');
  return response([]);
 },[walkme]);
 assert.deepEqual((await collect()).snapshots[0].payload,[{id:'previously-open'}]);
 assert.deepEqual((await collect(['lever:walkme:previously-open'])).snapshots[0].payload,[]);
 assert.equal(calls,3);
 assert.equal(metric(collect,'revalidate','transport_error'),1);
 assert.equal(metric(collect,'revalidate','retry_recovered'),1);
 assert.ok(!JSON.stringify(collect.healthSummary()).includes('provider debug detail'));
});

test('classifies a deadline as timeout and recovers via one same-board retry',async t=>{
 t.mock.timers.enable({apis:['setTimeout','Date'],now:new Date('2026-12-25T07:45:00Z')});
 let calls=0;
 const collect=createRadarSourceCollector(async(_,options)=>{
  if(++calls===2)return response([{id:'open'}]);
  return new Promise((_,reject)=>options.signal.addEventListener('abort',()=>reject(new DOMException('aborted','AbortError')),{once:true}));
 },[walkme]);
 const outcome=collect();
 t.mock.timers.tick(8_000);
 await new Promise(resolve=>setImmediate(resolve));
 t.mock.timers.tick(250);
 assert.equal((await outcome).snapshots.length,1);
 assert.equal(metric(collect,'initial','timeout'),1);assert.equal(metric(collect,'initial','retry_recovered'),1);
});

test('no retry of redirects, wrong board, bad JSON, permanent status or throttling requiring a longer wait',async()=>{
 let cancelled=false;
 const cases=[
  ['redirect_rejected',()=>Response.redirect('https://untrusted.example/elsewhere')],
  ['http_403',()=>new Response(null,{status:403})],
  ['http_404',()=>new Response(null,{status:404})],
  ['http_429',()=>new Response(null,{status:429})],
  ['http_429',()=>new Response(null,{status:429,headers:{'Retry-After':'60'}})],
  ['http_429',()=>new Response(null,{status:429,headers:{'Retry-After':'-1'}})],
  ['http_503',()=>new Response(null,{status:503,headers:{'Retry-After':'30'}})],
  ['bad_content_type',()=>new Response('<html>bad</html>',{headers:{'Content-Type':'text/html'}})],
  ['invalid_json',()=>new Response('not json',{headers:{'Content-Type':'application/json'}})],
  ['invalid_payload',()=>response({jobs:[]})],
  ['oversized_body',()=>new Response('[]',{headers:{'Content-Type':'application/json','Content-Length':'12000001'}})],
  ['oversized_body',()=>new Response(new ReadableStream({start(c){c.enqueue(new Uint8Array(12_000_001));},cancel(){cancelled=true;}}),{headers:{'Content-Type':'application/json'}})],
 ];
 for(const [code,make] of cases){
  let calls=0;const collect=createRadarSourceCollector(async url=>{calls++;assert.equal(url,walkmeUrl);return make();},[walkme]);
  assert.deepEqual((await collect()).blockers,['source_unavailable:walkme']);
  assert.deepEqual((await collect()).blockers,['source_backoff:walkme']);
  assert.equal(calls,1,code);assert.equal(metric(collect,'initial',code),1);
 }
 assert.equal(cancelled,true,'cancel the oversized response even without Content-Length');
 let other=0;
 const collect=createRadarSourceCollector(async()=>{other++;return new Response(null,{status:503});},[source,{...walkme,permissionReference:''}]);
 await collect();await collect();assert.equal(other,1,'other approved board and missing scope do not get the extra request');
 assert.deepEqual(collect.healthSummary(),[{board:'lever:fixture:global',stage:'initial',event:'http_503',count:1}]);
});

test('429 retries only when Retry-After is short enough to honor',async()=>{
 let calls=0;
 const collect=createRadarSourceCollector(async()=>++calls===1?new Response(null,{status:429,headers:{'retry-after':'0'}}):response(),[walkme]);
 assert.equal((await collect()).snapshots.length,1);assert.equal(calls,2);
 assert.equal(metric(collect,'initial','http_429'),1);assert.equal(metric(collect,'initial','retry_recovered'),1);
});

test('transient WalkMe loss no longer blocks an otherwise eligible fixture in the no-send dispatcher',async t=>{
 const {radarDispatchFixture}=await import('./fixtures/job-radar-dispatch.mjs');
 const now=new Date('2026-12-25T07:45:00Z');
 t.mock.timers.enable({apis:['Date'],now});
 const f=radarDispatchFixture({now,subscription:{frequency:7,consentVersion:'job-radar-v2',preferences:{role:'Recruitment Manager',country:'Israel',city:'Tel Aviv',seniority:''}}});
 const jobs=['mock-job-a','mock-job-b'].map(id=>({id,text:'Recruitment Manager',categories:{location:'Tel Aviv, Israel'},createdAt:Date.parse('2026-12-24T07:00:00Z'),hostedUrl:`https://jobs.lever.co/walkme/${id}`}));
 let calls=0;
 f.deps.approvedBoards=[walkme];
 f.deps.collectFresh=createRadarSourceCollector(async url=>{
  assert.equal(url,walkmeUrl);return ++calls===1?new Response(null,{status:503}):response(jobs);
 },[walkme]);
 assert.deepEqual(await f.run(),{status:'dry_run_ready',jobs:2});
 assert.equal(calls,3,'initial, retry, independent revalidation');
 assert.deepEqual(f.counts(),{collections:0,sends:0,publishes:0,verifyCalls:0});
 assert.equal(f.events.at(-1).state,'dry_run_ready');
});
