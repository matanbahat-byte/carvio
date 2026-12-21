import assert from 'node:assert/strict';
import test from 'node:test';
import {randomBytes,createHash} from 'node:crypto';
import {readFile} from 'node:fs/promises';
import {createRequire} from 'node:module';
import {createQaOnlineFlow} from '../lib/job-radar-qa-online-flow.ts';
import {radarDispatchFixture} from './fixtures/job-radar-dispatch.mjs';
let PGlite;
try{({PGlite}=createRequire(`${process.env.CARVIO_QA_DB_ROOT||'/tmp/carvio-db-qa'}/package.json`)('@electric-sql/pglite'));}catch{}
const fixtureSql=await readFile(new URL('./sql/radar-qa-online-lease-fixture.sql',import.meta.url),'utf8');
const root='https://pzykndfxenwqnpvrbkby.supabase.co/functions/v1/radar-qa-live-preview',origin=new URL(root).origin;
const user='11111111-1111-4111-8111-111111111111';
const to='carvio.team+qa1@gmail.com';
const runId='fixture-online-proof-001';
const startAt=Date.parse('2026-11-29T06:45:00Z'),tick=Date.parse('2026-11-29T07:00:00Z'),proofStop=tick+180_000;
const scope='openid https://www.googleapis.com/auth/userinfo.email https://www.googleapis.com/auth/gmail.send';
// These strings are local fixture sentinels, never provider or user credentials.
const fixtureToken='fixture-access-token-only';
const nonce='qa-request-fixture-nonce-123456789';
const setupNonce='qa-owner-fixture-marker-1234567890';
const env={RADAR_QA_SETUP_ENABLED:'one-owner-online-setup',RADAR_QA_LIVE_RUN_ID:runId,RADAR_QA_LIVE_TICK_UTC:'2026-11-29T07:00:00Z',RADAR_QA_LIVE_NONCE:nonce,RADAR_QA_LIVE_ENABLED:'one-approved-qa-attempt',RADAR_QA_LIVE_USER_ID:user,RADAR_QA_LIVE_EMAIL:to,RADAR_QA_LIVE_LINK_ORIGIN:'https://carvio-ab12cd345-carvio-matan.vercel.app',SUPABASE_URL:origin,RADAR_SUPABASE_URL:origin,RADAR_EXPECTED_PROJECT_REF:'pzykndfxenwqnpvrbkby',RADAR_SUPABASE_SERVICE_ROLE_KEY:'not-a-project-key'};

function asStore(db){return {
 async putStateOnce(x){return (await db.query('insert into radar_online_fixture.state(run_id,state_hash,browser_hash,proof,expires_at) values($1,$2,$3,$4,$5) on conflict do nothing returning 1',[x.runId,x.stateHash,x.browserHash,x.proof,x.expiresAt])).rows.length===1;},
 async takeState(...a){const x=(await db.query('select * from radar_online_fixture.take_state($1,$2,$3,$4)',a)).rows[0];return x?{runId:x.run_id,stateHash:x.state_hash,browserHash:x.browser_hash,proof:x.proof,expiresAt:Number(x.expires_at)}:null;},
 async putLeaseOnce(x){return (await db.query('insert into radar_online_fixture.lease(run_id,sealed,issued_at,expires_at) values($1,$2,$3,$4) on conflict do nothing returning 1',[x.runId,x.sealed,x.issuedAt,x.expiresAt])).rows.length===1;},
 async takeLease(...a){const x=(await db.query('select * from radar_online_fixture.take_lease($1,$2)',a)).rows[0];return x?{runId:x.run_id,sealed:x.sealed,issuedAt:Number(x.issued_at),expiresAt:Number(x.expires_at)}:null;},
};}
async function harness(db,{grant={},profile={},failedProvider=false,expireDuringIdentity=false}={}){
 await db.exec(fixtureSql);
 let clock=startAt;let challenge='';const calls=[];
 const f=radarDispatchFixture({liveEnabled:true,subscription:{email:to,userId:user,frequency:7,consentVersion:'job-radar-v2'}});
 const config={runId,setupOpens:startAt,setupCloses:tick,proofStop,tick,clientId:'fixture-dev-client',clientSecret:'fixture-only-client-proof',setupNonce,localKey:randomBytes(32),env:k=>env[k]};
 const request=async(input,init)=>{
  const address=String(input);calls.push(address);
  if(address==='https://oauth2.googleapis.com/token'){
   assert.equal(init.body.get('grant_type'),'authorization_code');assert.equal(init.body.has('refresh_token'),false);
   assert.equal(createHash('sha256').update(init.body.get('code_verifier')).digest('base64url'),challenge);
   assert.equal(init.body.get('redirect_uri'),root+'/oauth/callback');
   return Response.json({access_token:fixtureToken,expires_in:3599,token_type:'Bearer',scope,...grant});
  }
  if(address==='https://openidconnect.googleapis.com/v1/userinfo'){
   assert.equal(init.headers.Authorization,`Bearer ${fixtureToken}`);if(expireDuringIdentity)clock=tick;return Response.json({email:'carvio.team@gmail.com',email_verified:true,...profile});
  }
  if(address.endsWith('/messages/send'))return failedProvider?new Response('',{status:503}):Response.json({id:'fixture-accepted'});
  assert.fail('Unexpected provider route');
 };
 const handle=createQaOnlineFlow(config,asStore(db),async (id,guard,preview,transport,now)=>{
  assert.equal(id,user);assert.equal(preview,env.RADAR_QA_LIVE_LINK_ORIGIN);
  f.deps.liveTargetGuard=guard;f.deps.qaPreviewOrigin=preview;f.deps.transport=transport;f.deps.now=now;
  return f.run('live');
 },request,()=>clock);
 const begin=(input={origin,body:new URLSearchParams({owner_setup:setupNonce})})=>handle(new Request(root+'/oauth/start',{method:'POST',headers:{origin:input.origin},body:input.body}));
 const page=()=>handle(new Request(root+'/oauth/setup'));
 const init=async()=>{
  const r=await begin();assert.equal(r.status,303);
  const u=new URL(r.headers.get('location'));challenge=u.searchParams.get('code_challenge');
  assert.equal(u.searchParams.get('access_type'),'online');assert.equal(u.searchParams.get('code_challenge_method'),'S256');
  return {url:root+'/oauth/callback?state='+u.searchParams.get('state')+'&code=fixture-code',binding:r.headers.get('set-cookie').split(';')[0]};
 };
 const callback=(url,binding)=>handle(new Request(url,{headers:{cookie:binding}}));
 const send=(over={})=>handle(new Request(root,{method:'POST',headers:{authorization:`Bearer ${nonce}`,'x-radar-qa-run':runId,...over}}));
 return {init,begin,page,send,callback,calls,f,move:t=>{clock=t;}};
}

test('real disposable SQL fixture: exact callback, one online lease, and concurrent send clears lease once', {skip:!PGlite},async()=>{
 const db=new PGlite();try{
  const h=await harness(db);const page=await h.page();assert.equal(page.status,200);const html=await page.text();assert.match(html,/type="password"/);assert.doesNotMatch(html,/fixture-(?:marker|client)/);
  assert.equal((await h.begin({origin:'https://wrong.example.invalid',body:new URLSearchParams({owner_setup:setupNonce})})).status,403);
  assert.equal((await h.begin({origin,body:new URLSearchParams({owner_setup:'x'.repeat(1100)})})).status,413);
  const {url,binding}=await h.init();
  assert.equal((await h.callback(url,binding.replace(/=.*/,`=${'x'.repeat(43)}`))).status,409);assert.equal(h.calls.length,0);
  assert.equal((await h.callback(url+'&state=duplicate',binding)).status,403);
  assert.equal((await h.send()).status,409);
  const replies=await Promise.all([h.callback(url,binding),h.callback(url,binding)]);
  assert.deepEqual(replies.map(x=>x.status).sort(),[204,409]);
  const lease=(await db.query('select sealed,spent,expires_at from radar_online_fixture.lease')).rows[0];
  assert.equal(lease.spent,false);assert.equal(Number(lease.expires_at),proofStop);assert.doesNotMatch(lease.sealed,/fixture-access-token/);
  assert.deepEqual((await db.query('select proof,spent from radar_online_fixture.state')).rows,[{proof:null,spent:true}]);
  h.move(tick);assert.equal((await h.send({'x-radar-qa-run':'incorrect-run'})).status,403);
  const responses=await Promise.all([h.send(),h.send()]);assert.deepEqual(responses.map(x=>x.status).sort(),[200,500]);
  assert.deepEqual((await db.query('select sealed,spent from radar_online_fixture.lease')).rows,[{sealed:null,spent:true}]);
  assert.equal(h.calls.filter(x=>x.endsWith('/token')).length,1);assert.equal(h.calls.filter(x=>x.endsWith('/messages/send')).length,1);
  assert.equal((await h.send()).status,500);assert.ok(h.f.events.some(x=>x.providerId==='fixture-accepted'));
 }finally{await db.close();}
});

test('fixture fails closed on refresh/broad scope/wrong identity/expiry and never retries uncertain send',{skip:!PGlite},async()=>{
 for(const scenario of [{grant:{refresh_token:'rejected-fixture'}},{grant:{scope:scope+' https://mail.google.com/'}},{grant:{expires_in:30}},{profile:{email:'someone@example.invalid'}},{expireDuringIdentity:true},{failedProvider:true},{}]){
  const db=new PGlite();try{
   const h=await harness(db,scenario);const {url,binding}=await h.init();
   if(!Object.keys(scenario).length)h.move(tick);
   const r=await h.callback(url,binding);
   if(scenario.failedProvider){assert.equal(r.status,204);h.move(tick);assert.equal((await (await h.send()).json()).outcome,'unknown');assert.equal((await h.send()).status,500);assert.equal(h.calls.filter(x=>x.endsWith('/messages/send')).length,1);}
   else {assert.notEqual(r.status,204);assert.equal((await db.query('select count(*)::int as n from radar_online_fixture.lease')).rows[0].n,0);assert.ok(!h.calls.some(x=>x.endsWith('/messages/send')));}
  }finally{await db.close();}
 }
});


test('mismatched project, run, force-date or backend pin fail before store or outbound calls',()=>{
 for (const over of [{SUPABASE_URL:'https://wrong.example.invalid'},{RADAR_EXPECTED_PROJECT_REF:'different'},{RADAR_FORCE_SLOT_DATE:'2026-11-29'},{RADAR_QA_LIVE_RUN_ID:'different-fixture-111'},{RADAR_QA_LIVE_TICK_UTC:'2026-11-29T07:01:00Z'}]){
  const opts={runId,setupOpens:startAt,setupCloses:tick,tick,proofStop,clientId:'fixture-client',clientSecret:'fixture-client-proof',setupNonce,localKey:randomBytes(32),env:key=>({...env,...over})[key]};
  assert.throws(()=>createQaOnlineFlow(opts,{},()=>assert.fail('dispatch'),()=>assert.fail('outbound'),()=>startAt),/qa_online_config_refused/);
 }
});
