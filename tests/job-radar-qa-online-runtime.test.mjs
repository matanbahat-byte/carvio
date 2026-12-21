import test from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {createRequire} from 'node:module';
import {createRadarQaOnlineRuntime,prepareRadarQaCatalogEmail} from '../lib/job-radar-qa-online-runtime.ts';
let PGlite;
try{({PGlite}=createRequire(`${process.env.CARVIO_QA_DB_ROOT||'/tmp/carvio-db-qa'}/package.json`)('@electric-sql/pglite'));}catch{}
const dev='https://pzykndfxenwqnpvrbkby.supabase.co';
const u='11111111-1111-4111-8111-111111111111',d='22222222-2222-4222-8222-222222222222';
const run='sample-only-online-attempt';
const records=[1,2,3].map(n=>({id:String(n).repeat(64),source_id:`greenhouse:fixture:${n}`,title:`Fixture ${n}`,company:'Fictional',location:'Tel Aviv',source_url:`https://job-boards.greenhouse.io/fixture/jobs/${n}`,provider:'greenhouse',posted_at:null,expires_at:'2026-12-23T00:00:00Z',is_active:true}));

test('online Edge runtime disabled or wrong project returns 404, never constructs client or requests remote',async()=>{
 for(const config of [{},{SUPABASE_URL:'https://wrong.invalid',RADAR_QA_ONLINE_DEPLOY_ENABLED:'dev-online-only-reviewed'},{SUPABASE_URL:dev,RADAR_SUPABASE_URL:dev,RADAR_EXPECTED_PROJECT_REF:'pzykndfxenwqnpvrbkby',RADAR_QA_ONLINE_DEPLOY_ENABLED:'dev-online-only-reviewed',RADAR_SUPABASE_SERVICE_ROLE_KEY:'local-imposter-custom-key'}]){
  const f=createRadarQaOnlineRuntime(()=>assert.fail('client'),k=>config[k],{request:()=>assert.fail('network')});
  assert.equal((await f(new Request(dev+'/functions/v1/radar-qa-live-preview/oauth/setup'))).status,404);
 }
});

test('QA rendering refuses non-reviewed cohort before catalog or attribution RPC; distinct insert strategy only',async()=>{
 const calls=[];const db={from:()=>assert.fail('QA must never upsert or update catalog'),rpc:(name,args)=>({abortSignal:async()=>{
  calls.push({name,args});return name==='radar_qa_online_insert_catalog'?{data:3,error:null}:{data:calls[0].args.p_records.map(x=>({listing_id:x.id,token:'11111111-1111-4111-8111-111111111111'})),error:null};
 }})};
 const input={jobs:records.map(x=>({id:x.source_id,url:x.source_url,provider:x.provider,title:x.title,company:x.company,location:x.location,postedAt:x.posted_at})),dispatchId:d,language:'en',qaPreviewOrigin:'https://carvio-ab12cd345-carvio-matan.vercel.app'};
 await assert.rejects(()=>prepareRadarQaCatalogEmail(db,run,'greenhouse:fixture:1,greenhouse:fixture:2,greenhouse:fixture:4',input),/qa_reviewed_jobs_refused/);assert.equal(calls.length,0);
 const rendered=await prepareRadarQaCatalogEmail(db,run,records.map(x=>x.source_id).join(','),input);
 assert.deepEqual(calls.map(x=>x.name),['radar_qa_online_insert_catalog','create_radar_attribution_links']);assert.equal(rendered.listingIds.length,3);
});

test('disposable runtime SQL: existing catalog row refuses whole QA batch; cleanup retains modified rows and unrelated listings', {skip:!PGlite},async()=>{
 const db=new PGlite();
 try{
  await db.exec(`create role anon; create role authenticated; create role service_role; create schema qa_test_clock; create table qa_test_clock.t(n timestamptz); insert into qa_test_clock.t values('2026-12-22T06:49:00Z'); create function qa_test_clock.read() returns timestamptz language sql volatile as $$select n from qa_test_clock.t$$;
   create table public.job_radar_dispatches(id uuid primary key,user_id uuid,slot_date date,state text,mode text); create table public.job_radar_reservations(dispatch_id uuid,job_id text,mode text);`);
  await db.exec(await readFile(new URL('../supabase/migrations/20261127071710_job_radar_email_listings.sql',import.meta.url),'utf8'));
  await db.exec(`create table public.job_radar_attribution_links(listing_id text references public.job_radar_listings(id) on delete cascade,user_id uuid not null); create table public.job_radar_action_events(listing_id text references public.job_radar_listings(id) on delete cascade,dispatch_id uuid references public.job_radar_dispatches(id) on delete cascade);`);
  const sql=await readFile(new URL('../scripts/radar-qa-online-runtime.review.sql',import.meta.url),'utf8');
  await db.exec(sql.replaceAll('clock_timestamp()','qa_test_clock.read()'));
  await db.query("insert into radar_qa_live_oauth.run values($1,$2,'2026-12-22T06:45:00Z','2026-12-22T07:00:00Z','2026-12-22T07:00:00Z','2026-12-22T07:03:00Z')",[run,u]);
  await db.query("insert into public.job_radar_dispatches values($1,$2,'2026-12-22','prepared','live')",[d,u]);
  for(const x of records)await db.query("insert into public.job_radar_reservations values($1,$2,'live')",[d,x.source_id]);
  await db.exec('set role anon');await assert.rejects(()=>db.query('select public.radar_qa_online_take_lease($1)',[run]),/permission denied/);await db.exec('reset role');
  await db.exec('set role service_role');await assert.rejects(()=>db.query('select * from radar_qa_live_oauth.lease'),/permission denied/);
  assert.equal((await db.query('select public.radar_qa_online_put_state($1,$2,$3,$4,$5) as ok',[run,'a'.repeat(64),'b'.repeat(64),'mock-only-encrypted-state',Date.parse('2026-12-22T06:59:00Z')])).rows[0].ok,true);
  assert.equal((await db.query('select * from public.radar_qa_online_take_state($1,$2,$3)',[run,'a'.repeat(64),'b'.repeat(64)])).rows.length,1);
  assert.equal((await db.query('select public.radar_qa_online_put_lease($1,$2,$3,$4) as ok',[run,'mock-only-encrypted-access',Date.parse('2026-12-22T06:49:00Z'),Date.parse('2026-12-22T07:03:00Z')])).rows[0].ok,true);
  assert.equal((await db.query('select * from public.radar_qa_online_take_lease($1)',[run])).rows.length,0);
  await db.exec('reset role');await db.exec("update qa_test_clock.t set n='2026-12-22T07:00:01Z'");
  await db.exec('set role service_role');assert.equal((await db.query('select * from public.radar_qa_online_take_lease($1)',[run])).rows.length,1);await db.exec('reset role');
  const insert=async row=>db.query('insert into public.job_radar_listings select (jsonb_populate_record(null::public.job_radar_listings,$1::jsonb)).*',[JSON.stringify(row)]);
  const collision={...records[1],title:'Pre-existing title'};
  const unrelated={...records[0],id:'f'.repeat(64),source_id:'greenhouse:unrelated:1',title:'Unrelated title'};
  await insert(collision);await insert(unrelated);
  const all=async()=> (await db.query('select id,title from public.job_radar_listings order by id')).rows;
  const before=await all();
  await db.exec('set role service_role');
  await assert.rejects(()=>db.query('select public.radar_qa_online_insert_catalog($1,$2,$3::jsonb)',[run,d,JSON.stringify(records)]),/duplicate key/);await db.exec('reset role');
  assert.deepEqual(await all(),before);assert.equal((await db.query('select count(*)::int as n from radar_qa_live_oauth.catalog_ownership')).rows[0].n,0);
  await db.query('delete from public.job_radar_listings where id=$1',[collision.id]);
  await db.exec('set role service_role');assert.equal((await db.query('select public.radar_qa_online_insert_catalog($1,$2,$3::jsonb) as n',[run,d,JSON.stringify(records)])).rows[0].n,3);await db.exec('reset role');
  await db.query("update public.job_radar_listings set title='Later reviewed update' where id=$1",[records[0].id]);
  await assert.rejects(()=>db.query('select radar_qa_live_oauth.remove_owned_catalog($1)',[run]),/qa_catalog_cleanup_conflict/);assert.equal((await all()).length,4);
  await db.query('update public.job_radar_listings set title=$2 where id=$1',[records[0].id,records[0].title]);
  await db.query('insert into public.job_radar_attribution_links values($1,$2)',[records[2].id,'33333333-3333-4333-8333-333333333333']);
  await assert.rejects(()=>db.query('select radar_qa_live_oauth.remove_owned_catalog($1)',[run]),/qa_catalog_cleanup_conflict/);assert.equal((await all()).length,4);
  await db.exec('delete from public.job_radar_attribution_links');
  const other='44444444-4444-4444-8444-444444444444';
  await db.query("insert into public.job_radar_dispatches values($1,$2,'2026-12-22','sent','live')",[other,'33333333-3333-4333-8333-333333333333']);
  await db.query('insert into public.job_radar_action_events values($1,$2)',[records[1].id,other]);
  await assert.rejects(()=>db.query('select radar_qa_live_oauth.remove_owned_catalog($1)',[run]),/qa_catalog_cleanup_conflict/);
  await db.exec('delete from public.job_radar_action_events');
  assert.equal((await db.query('select radar_qa_live_oauth.remove_owned_catalog($1) as n',[run])).rows[0].n,3);
  assert.deepEqual(await all(),[{id:unrelated.id,title:unrelated.title}]);
 }finally{await db.close();}
});
