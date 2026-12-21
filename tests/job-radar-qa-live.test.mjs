import test from 'node:test';
import assert from 'node:assert/strict';
import {createRadarQaLiveHandler} from '../lib/job-radar-qa-live.ts';
import {radarDispatchFixture} from './fixtures/job-radar-dispatch.mjs';

const id='11111111-1111-4111-8111-111111111111';
const otherId='22222222-2222-4222-8222-222222222222';
const email='carvio.team+qa-local-fixture@gmail.com';
const runId='synthetic-qa-run-01';
const nonce='test-only-bound-qa-nonce-not-a-secret';
const tick='2026-11-29T07:00:00Z';
const preview='https://carvio-ab12c3d4e-carvio-matan.vercel.app';
const dev='https://pzykndfxenwqnpvrbkby.supabase.co';
const base={SUPABASE_URL:dev,RADAR_SUPABASE_URL:dev,RADAR_EXPECTED_PROJECT_REF:'pzykndfxenwqnpvrbkby',RADAR_SUPABASE_SERVICE_ROLE_KEY:'fake-local-key',RADAR_QA_LIVE_ENABLED:'one-approved-qa-attempt',RADAR_QA_LIVE_USER_ID:id,RADAR_QA_LIVE_EMAIL:email,RADAR_QA_LIVE_NONCE:nonce,RADAR_QA_LIVE_RUN_ID:runId,RADAR_QA_LIVE_TICK_UTC:tick,RADAR_QA_LIVE_LINK_ORIGIN:preview};
const req=(method='POST',token=nonce,query='')=>new Request(`https://test.invalid/radar-qa-live-preview${query}`,{method,headers:{Authorization:`Bearer ${token}`,'X-Radar-QA-Run':runId}});
function harness(patch={},options={}) {
 const f=radarDispatchFixture({liveEnabled:true,...patch,subscription:{userId:id,email,...patch.subscription}});
 let t=new Date(options.time||tick);
 const env={...base,...options.env};
 const handle=createRadarQaLiveHandler(k=>env[k],(u,guard,now,origin)=>{
  assert.equal(u,id);assert.equal(origin,preview);f.deps.liveTargetGuard=guard;f.deps.now=now;f.deps.qaPreviewOrigin=origin;
  return f.run('live');
 },()=>t);
 return {...f,handle,setTime:value=>{t=new Date(value);}};
}

test('refuses wrong method, credential, query, project, pin, time, force, alias or missing config before any worker invocation',async()=>{
 for (const [status,patch={},request=req(),stamp=tick] of [
  [405,{},req('GET')],[401,{},req('POST','not-the-nonce')],[400,{},req('POST',nonce,'?to=nobody%40example.invalid')],
  [403,{RADAR_QA_LIVE_ENABLED:undefined}],[403,{RADAR_FORCE_SLOT_DATE:'2026-11-29'}],[403,{SUPABASE_URL:'https://foreign-project.supabase.co'}],
  [403,{RADAR_SUPABASE_URL:`${dev}/proxy`}],[403,{RADAR_SUPABASE_URL:dev.replace('https:','http:')}],[403,{RADAR_EXPECTED_PROJECT_REF:'incorrect'}],
  [403,{RADAR_SUPABASE_SERVICE_ROLE_KEY:`test.${Buffer.from(JSON.stringify({ref:'different'})).toString('base64url')}.mock`}],
  [403,{RADAR_QA_LIVE_USER_ID:`${id},${otherId}`}],[403,{RADAR_QA_LIVE_EMAIL:'person@gmail.com'}],
  [403,{RADAR_QA_LIVE_EMAIL:`${email},person@gmail.com`}],[403,{RADAR_QA_LIVE_TICK_UTC:'2026-11-31T07:00:00Z'}],
  [403,{RADAR_QA_LIVE_RUN_ID:'other-qa-run'}],[403,{RADAR_QA_LIVE_LINK_ORIGIN:undefined}],[403,{RADAR_QA_LIVE_LINK_ORIGIN:'https://carvio-pi.vercel.app'}],[403,{RADAR_QA_LIVE_LINK_ORIGIN:`${preview}/path`}],
  [409,{},req(),'2026-11-29T06:59:59Z'],[409,{},req(),'2026-11-29T07:03:00Z'],
  [409,{RADAR_QA_LIVE_TICK_UTC:'2026-11-29T08:30:00Z'},req(),'2026-11-29T08:30:00Z'],
 ]) {
  const cfg={...base,...patch};
  const handle=createRadarQaLiveHandler(k=>cfg[k],()=>assert.fail('unexpected worker invocation'),()=>new Date(stamp));
  const res=await handle(request);
  assert.equal(res.status,status,JSON.stringify(patch));assert.equal((await res.json()).sent,0);
 }
});

test('configured alias prefix is not enough; exact address and account must match, consent still required',async()=>{
 for(const patch of [{email:'carvio.team+qa-alternate@gmail.com'},{email:'person@example.invalid'},{userId:otherId},{enabled:false},{verified:false}]) {
  const h=harness({subscription:patch});
  const r=await h.handle(req());assert.equal(r.status,422);assert.equal((await r.json()).sent,0);
  assert.deepEqual(h.counts(),{collections:0,sends:0,publishes:0,verifyCalls:0});
 }
});

test('one exact mocked provider acceptance across concurrent requests and replay, without leaking destination',async()=>{
 const h=harness();
 const answers=await Promise.all([h.handle(req()),h.handle(req())]);
 assert.deepEqual(answers.map(x=>x.status).sort(),[200,422]);
 for(const answer of answers){const result=await answer.json();assert.deepEqual(Object.keys(result),['mode','outcome','sent']);}
 const replay=await h.handle(req());assert.equal((await replay.json()).sent,0);
 assert.equal(h.counts().sends,1);
 assert.ok(h.events.some(x=>x.state==='sent'&&x.providerId==='mock-provider-id'));
});

test('email change, revocation, or expiry while SQL gate resolves refuses provider; uncertain transport is never retried',async()=>{
 for(const latest of [{email:'carvio.team+qa-alternate@gmail.com'},{enabled:false}]){
  const h=harness({latest});const r=await h.handle(req());assert.equal((await r.json()).outcome,'cancelled');assert.equal(h.counts().sends,0);
 }
 const h=harness();h.deps.store.gate=async()=>{h.setTime('2026-11-29T07:03:00Z');return true;};
 assert.equal((await (await h.handle(req())).json()).outcome,'cancelled');assert.equal(h.counts().sends,0);
 const uncertain=harness({uncertain:true});assert.equal((await (await uncertain.handle(req())).json()).outcome,'unknown');
 assert.equal((await (await uncertain.handle(req())).json()).sent,0);assert.equal(uncertain.counts().sends,1);
});

test('QA rendered job, preference and both unsubscribe links bind to the exact Preview; never fall back to Production',async()=>{
 const {renderRadarEmail}=await import('../lib/job-radar-email.ts');
 const jobs=[{id:'greenhouse:fixture:1',provider:'greenhouse',url:'https://job-boards.greenhouse.io/fixture/jobs/1',title:'Recruitment Manager',company:'Fictional',location:'Tel Aviv',postedAt:'2026-11-28T00:00:00Z'}];
 const input={jobs,unsubscribeToken:'a1a1a1a1-1111-4111-8111-111111111111',qaPreviewOrigin:preview};
 for(const language of ['he','en']){
  const rendered=renderRadarEmail({...input,language});
  assert.equal(rendered.listingIds.length,1);
  for(const body of [rendered.html,rendered.text]){
   assert.match(body,new RegExp(`${preview}/radar/jobs/`));
   assert.match(body,new RegExp(`${preview}/radar/unsubscribe`));
   assert.match(body,new RegExp(`${preview}/radar/preferences`));
   assert.doesNotMatch(body,/carvio-pi\.vercel\.app/);
  }
  assert.equal(new URL(rendered.unsubscribeUrl).origin,preview);
 }
 for(const origin of ['https://carvio-pi.vercel.app',`${preview}/`,'https://other-team.vercel.app','https://carvio-branch-git-name-carvio-matan.vercel.app'])assert.throws(()=>renderRadarEmail({...input,language:'en',qaPreviewOrigin:origin}),/Unapproved QA link origin/);
 assert.throws(()=>renderRadarEmail({...input,language:'en',origin:'https://carvio-pi.vercel.app'}),/Unapproved QA link origin/);
});

test('QA does not send below a full three verified-card fixture',async()=>{
 const h=harness({verifyApplication:job=>job.id.endsWith(':1')||job.id.endsWith(':2')?job.url:null});
 const response=await h.handle(req());
 assert.equal((await response.json()).outcome,'skipped');assert.equal(h.counts().sends,0);
});
