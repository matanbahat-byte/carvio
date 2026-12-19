import assert from 'node:assert/strict';
import test from 'node:test';
import {readFile} from 'node:fs/promises';
import {resolve} from 'node:path';
import {fileURLToPath} from 'node:url';
import {createRequire} from 'node:module';
const repo=fileURLToPath(new URL('../',import.meta.url));
import {createEdgeRun} from '../lib/job-radar-edge-run.ts';
import {createRadarNativePreview} from '../lib/job-radar-native-preview.ts';
let PGlite;
try { ({PGlite}=createRequire(resolve(process.env.CARVIO_QA_NODE_MODULES || '/tmp/carvio-db-qa/node_modules','../package.json'))('@electric-sql/pglite')); } catch { /* Local PostgreSQL proof dependency is optional in repository CI. */ }

test('native Preview rejects unauthenticated, wrong mode, wrong project, forced and late requests before worker',async()=>{
 const nonce='local-synthetic-proof-nonce-123456789',proof='test-proof-001';
 const env={RADAR_NATIVE_PREVIEW_NONCE:nonce,RADAR_NATIVE_PREVIEW_RUN_ID:proof,RADAR_NATIVE_PREVIEW_TICK_UTC:'2026-12-18T07:15:00Z',RADAR_NATIVE_PREVIEW_QA_ID:'11111111-1111-4111-8111-111111111111',SUPABASE_URL:'https://pzykndfxenwqnpvrbkby.supabase.co',SUPABASE_SERVICE_ROLE_KEY:'local-proof-fake-key'};
 const check=async(over={},opts={})=> createRadarNativePreview(k=>({...env,...over})[k],()=>assert.fail('No worker'),()=>new Date(opts.time||'2026-12-18T07:15:00Z'))(new Request(`https://local.invalid${opts.query||''}`,{method:opts.method||'POST',headers:{authorization:`Bearer ${opts.nonce||nonce}`,'x-radar-preview-run':opts.proof||proof}}));
 assert.equal((await check({}, {nonce:'not-valid'})).status,401);
 for(const opts of [{method:'GET'},{proof:'wrong'},{query:'/?mode=live'},{query:'/?mode=dry-run'}]) assert.equal((await check({},opts)).status,403);
 assert.equal((await check({SUPABASE_URL:'https://foreignproject.supabase.co'})).status,403);
 assert.equal((await check({RADAR_FORCE_SLOT_DATE:'2026-12-18'})).status,403);
 assert.equal((await check({}, {time:'2026-12-18T07:18:00Z'})).status,409);
 assert.equal((await check({RADAR_NATIVE_PREVIEW_TICK_UTC:'2026-12-18T08:30:00Z'}, {time:'2026-12-18T08:30:00Z'})).status,409);
});

test('native clock enqueue to exact Preview worker to durable dry_run_ready, replay blocked', {skip: !PGlite}, async()=>{
const db=new PGlite();
const ID='11111111-1111-4111-8111-111111111111', slot='2026-12-18', probe='carvio.team+qa-fixture@example.invalid';
const secret='mock-local-no-send-scheduler-secret';
assert.equal(process.env.RADAR_FORCE_SLOT_DATE,undefined);
const RealDate=globalThis.Date, clock=RealDate.parse('2026-12-18T07:15:00Z');
class Frozen extends RealDate {constructor(...a){super(...(a.length?a:[clock]));}static now(){return clock;}}
const sources=[{board:{provider:'greenhouse',token:'fixture',company:'Fictional Board'},permissionReference:'fixture-only'}];
const fakeJobs=Array.from({length:3},(_,i)=>({id:i+1,title:'Recruitment Manager',location:{name:'Tel Aviv, Israel'},absolute_url:`https://boards.greenhouse.io/fixture/jobs/${i+1}`,first_published:'2026-12-17T00:00:00Z'}));
const requests=[];
const mockOutbound=async u=>{
  const url=new URL(String(u)); requests.push(url.hostname);
  assert.equal(url.hostname,'boards-api.greenhouse.io');assert.match(url.pathname,/\/fixture\/jobs/);
  return new Response(JSON.stringify({jobs:fakeJobs}),{headers:{'content-type':'application/json'}});
};
const env=k=>({SUPABASE_URL:'https://pzykndfxenwqnpvrbkby.supabase.co',SUPABASE_SERVICE_ROLE_KEY:'local-simulation-not-a-secret',RADAR_NATIVE_PREVIEW_NONCE:secret,RADAR_NATIVE_PREVIEW_RUN_ID:'fixture-one',RADAR_NATIVE_PREVIEW_TICK_UTC:'2026-12-18T07:15:00Z',RADAR_NATIVE_PREVIEW_QA_ID:ID,RADAR_LIVE_ENABLED:'yes-send-real-email'})[k];
const ledger=[];
const tables=new Set(['job_radar_preferences','job_radar_deliveries','job_radar_reservations','job_radar_dispatches']);
const allowed=new Set('user_id enabled preferences frequency_per_week language consent_version updated_at unsubscribe_token job_id job_url mode slot_date state provider_id'.split(' '));
function checkCol(s){assert.ok(allowed.has(s),s);return s;}
function client(){
 return {
  from(table){
   assert.ok(tables.has(table),table);
   const filters=[],params=[];let cols,limit,offset,sort;
   const run=async()=>{
    const query=`select ${cols} from public.${table}${filters.length?' where '+filters.join(' and '):''}${sort?' order by '+sort:''}${limit===undefined?'':` limit ${limit} offset ${offset}`}`;
    const {rows}=await db.query(query,params).catch(e=>{console.error('fixture SQL read',table,e.code,e.message);throw e;}); for(const row of rows){for(const k of ['updated_at','email_confirmed_at'])if(row[k] instanceof RealDate)row[k]=row[k].toISOString();}
    return {data:rows,count:rows.length,error:null};
   };
   const o={select(s){cols=s.split(',').map(checkCol).join(',');return o;},eq(k,v){params.push(v);filters.push(`${checkCol(k)}=$${params.length}`);return o;},in(k,vs){assert.deepEqual(vs,[ID]);return o.eq(k,vs[0]);},order(k){sort=checkCol(k);return o;},range(s,e){assert.ok(Number.isInteger(s)&&Number.isInteger(e)&&e>=s);limit=e-s+1;offset=s;return o;},abortSignal(){return o;},async maybeSingle(){const r=await run();return {...r,data:r.data[0]??null};},then(r,j){return run().then(r,j);}};
   return o;
  },
  auth:{admin:{async getUserById(i){assert.equal(i,ID);const {rows:[user]}=await db.query('select email,email_confirmed_at,is_anonymous from auth.users where id=$1',[i]);return {data:{user},error:null};}}},
  rpc(name,args){return {async abortSignal(){
   const ops={claim_radar_dispatch:['p_user','p_slot','p_mode','p_version'],reserve_radar_jobs:['p_dispatch','p_jobs'],gate_radar_dispatch:['p_dispatch','p_version'],finish_radar_dispatch:['p_dispatch','p_state','p_code','p_provider']};
   assert.ok(Object.hasOwn(ops,name),name);if('p_mode'in args)assert.equal(args.p_mode,'dry-run');if('p_state'in args)assert.equal(args.p_state,'dry_run_ready');
   const vs=ops[name].map(k=>k==='p_jobs'?JSON.stringify(args[k]):args[k]);
   await db.exec('set role service_role');
   try{const {rows:[r]}=await db.query(`select public.${name}(${vs.map((_,i)=>'$'+(i+1)).join(',')}) as v`,vs);ledger.push([name,r.v]);return {data:r.v,error:null};}
   catch(e){console.error('fixture SQL RPC',name,e.code,e.message);throw e;}finally{await db.exec('reset role');}
  }};},
 };
}
try{
 await db.exec(`create role anon;create role authenticated;create role service_role bypassrls;create schema auth;create table auth.users(id uuid primary key,email text,email_confirmed_at timestamptz,is_anonymous boolean default false); create function auth.uid() returns uuid language sql stable as $$select null::uuid$$; alter default privileges in schema public grant all on tables to service_role;`);
 for(const f of ['20261127070436_job_radar_delivery_history','20261127090000_job_radar','20261127090001_job_radar_dispatch_queue','20261127102450_job_radar_pilot_controls','20261127105630_job_radar_two_participant_pilot','20261201100000_job_alerts_daily_weekly','20261201200000_job_radar_unsubscribe','20261201210000_job_radar_open_release']) await db.exec(await readFile(resolve(repo,'supabase/migrations',f+'.sql'),'utf8'));
 await db.query('insert into auth.users(id,email,email_confirmed_at) values($1,$2,now())',[ID,probe]);
 await db.query(`insert into public.job_radar_preferences(user_id,enabled,preferences,frequency_per_week,language,consent_version,consented_at) values($1,true,'{"role":"Recruitment Manager","country":"Israel","city":"Tel Aviv","seniority":""}',7,'he','job-radar-v2',now())`,[ID]);
 // Simulated separately hosted Cron and HTTP transport, from the repo SQL's exact command body.
 await db.exec(`create schema net;create table net.requests(id integer generated always as identity primary key,url text,headers jsonb);create function net.http_post(url text,headers jsonb) returns bigint language sql as $$insert into net.requests(url,headers) values(url,headers) returning id$$;create schema cron;create function cron.unschedule(text) returns boolean language sql as $$select true$$;create schema radar_native_preview;create table radar_native_preview.receipt(proof text primary key,request_id bigint,queued_at timestamptz);create schema vault;create table vault.decrypted_secrets(name text primary key,decrypted_secret text);`);
 await db.query('insert into vault.decrypted_secrets values($1,$2)',['radar_native_preview_nonce',secret]);
 const trigger=await readFile(resolve(repo,'scripts/radar-native-preview-once.sql'),'utf8');
 const template=trigger.match(/\$cmd\$([\s\S]*?)\$cmd\$/)[1];
 // The exact hosted hard minute and Jerusalem send window are independently checked above;
 // inject only clocks here so the SQL command remains deterministic whenever tests run.
 const body=template.replaceAll('<PROOF_ID>','fixture-one').replace("timestamptz '<TICK_UTC>'","(clock_timestamp()-interval '1 minute')").replaceAll("timestamptz '<NEXT_MINUTE_UTC>'","(clock_timestamp()+interval '1 minute')").replaceAll("(clock_timestamp() at time zone 'Asia/Jerusalem')::time","time '09:15'");
 assert.ok(!/<[A-Z_]+>/.test(body)); await db.exec(body);await db.exec(body);
 const queued=(await db.query('select r.* from net.requests r join radar_native_preview.receipt g on g.request_id=r.id')).rows;
 assert.equal(queued.length,1);
 globalThis.Date=Frozen;
 globalThis.fetch=()=>assert.fail('No non-fixture external traffic');
 const handle=createRadarNativePreview(env,allowed=>createEdgeRun(()=>client(),allowed,{now:()=>new Date(),request:mockOutbound,approvedBoards:sources}));
 const req=()=>new Request(queued[0].url,{method:'POST',headers:queued[0].headers});
 const r=await handle(req());const s=await r.json();
 assert.equal(r.status,200);assert.equal(s.proof,'fixture-one'); assert.equal(s.results.dry_run_ready,1,JSON.stringify({s,rpcNames:ledger.map(x=>x[0]),requests}));assert.equal(s.sent,0);
 const {rows}=await db.query('select user_id,slot_date::text,state,provider_id,sent_at from public.job_radar_dispatches');
 assert.deepEqual(rows,[{user_id:ID,slot_date:slot,state:'dry_run_ready',provider_id:null,sent_at:null}]);
 assert.deepEqual(ledger.map(x=>x[0]),['claim_radar_dispatch','reserve_radar_jobs','gate_radar_dispatch','finish_radar_dispatch']);
 const s2=await (await handle(req())).json();assert.equal(s2.codes.duplicate_or_revoked,1);assert.equal(s2.sent,0);
 assert.deepEqual((await db.query('select count(*)::int as n from public.job_radar_deliveries')).rows,[{n:0}]);
 assert.deepEqual((await db.query('select event from public.job_radar_dispatch_events order by id')).rows.map(r=>r.event),['claimed','prepared','authorised','dry_run_ready']);
 assert.deepEqual([...new Set(requests)],['boards-api.greenhouse.io']);
}finally{globalThis.Date=RealDate;await db.close();}
});
