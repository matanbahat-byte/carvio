import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {createRequire} from 'node:module';
import {collectManualReceipts} from '../scripts/job-radar-manual-receipts.mjs';
const req=createRequire(`${process.env.CARVIO_QA_NODE_MODULES||'/tmp/carvio-db-qa/node_modules'}/../package.json`);
let PGlite;try{PGlite=req('@electric-sql/pglite').PGlite;}catch{}
const makeUid=n=>`11111111-1111-4111-8111-${String(n).padStart(12,'0')}`;
const slot='2026-12-22';const earlier='2026-12-21'; const stamp='2026-12-20T23:00:00Z';
const migrate=['20261127070436_job_radar_delivery_history','20261127090000_job_radar','20261127090001_job_radar_dispatch_queue','20261127102450_job_radar_pilot_controls','20261201100000_job_alerts_daily_weekly','20261201200000_job_radar_unsubscribe','20261201210000_job_radar_open_release','20261222095500_radar_external_cohort_manual_ledger'];
const priorUrl='https://employer.example/jobs/?gh_jid=123';
async function dbStart(){
 const db=new PGlite(); await db.exec(`create role anon;create role authenticated;create role service_role;create schema auth;
 create table auth.users(id uuid primary key,email text,email_confirmed_at timestamptz,is_anonymous boolean default false,banned_until timestamptz,deleted_at timestamptz);
 create function auth.uid() returns uuid language sql stable as $$select null::uuid$$;`);
 for(const m of migrate){if(m==='20261222095500_radar_external_cohort_manual_ledger')await db.exec(`create table radar_private.account_labels(user_id uuid primary key references auth.users(id),kind text not null);`);await db.exec(readFileSync(new URL(`../supabase/migrations/${m}.sql`,import.meta.url),'utf8'));}
 await db.exec(`update public.job_radar_pilot_control set open_signup=true,enabled=true,daily_limit=25;`);
 return db;
}
async function fixture(db,id,email='test@example.invalid',valid=true){
 await db.query('insert into auth.users(id,email,email_confirmed_at) values($1,$2,case when $3 then now() else null end)',[id,email,valid]);
 await db.query(`insert into public.job_radar_preferences(user_id,enabled,frequency_per_week,language,consent_version,consented_at,updated_at,preferences,unsubscribe_token) values($1,true,7,'en','job-radar-v2',$2,$2,'{}'::jsonb,gen_random_uuid())`,[id,stamp]);
}
const scalar=async(db,s,values=[])=>(await db.query(s,values)).rows[0]?.x;
const ingest=(db,x)=>scalar(db,'select public.record_radar_manual_receipt($1,$2,$3,$4,$5) as x',[x.userId,x.slot,x.providerId,x.acceptedAt,x.urls]);
const claim=(db,id,date=slot)=>scalar(db,`select public.claim_radar_dispatch($1,$2,'live',$3) as x`,[id,date,stamp]);
const gate=(db,id)=>scalar(db,'select public.gate_radar_dispatch($1,$2) as x',[id,stamp]);
const put=(db,id,url)=>scalar(db,'select public.reserve_radar_jobs($1,$2) as x',[id,JSON.stringify([{id:'greenhouse:example:123',url,canonical:url}])]);

test('actual migrations: external cohort, manual receipt idempotence, provider conflicts and racing claims', {skip:!PGlite}, async()=>{
 const db=await dbStart();try{
  await fixture(db,makeUid(1));await fixture(db,makeUid(2),'carvio.team@gmail.com');await fixture(db,makeUid(3),'carvio.team+qa@gmail.com');await fixture(db,makeUid(4),'separately-tagged@example.invalid');await fixture(db,makeUid(5),'pilot@example.invalid');await fixture(db,makeUid(6),'unverified@example.invalid');await db.query('update auth.users set email_confirmed_at=null where id=$1',[makeUid(6)]);await fixture(db,makeUid(7),'another@example.invalid');
  await db.query(`insert into radar_private.account_labels values($1,'test')`,[makeUid(4)]);
  await db.exec(`update public.job_radar_pilot_control set enabled=false;`);await db.query(`update public.job_radar_preferences set frequency_per_week=3,consent_version='job-radar-v1' where user_id=$1`,[makeUid(5)]);await db.query(`insert into public.job_radar_pilot_members(user_id,active) values($1,true)`,[makeUid(5)]);await db.exec(`update public.job_radar_pilot_control set enabled=true;`);
  await db.exec('set role service_role');
  assert.deepEqual((await db.query('select user_id from public.radar_external_cohort() order by user_id')).rows.map(r=>r.user_id),[makeUid(1),makeUid(7)]);
  const r={providerId:'abcdef1234567890',userId:makeUid(1),slot,acceptedAt:null,urls:[priorUrl]};
  assert.equal(await ingest(db,r),'recorded');assert.equal(await ingest(db,r),'already_recorded');
  await assert.rejects(ingest(db,{...r,userId:makeUid(7)}),/conflicts/);
  assert.equal(await claim(db,makeUid(1)),null);
  const internal=await claim(db,makeUid(3));assert.ok(internal);assert.equal(await put(db,internal,'https://job-boards.greenhouse.io/example/jobs/123'),true);assert.equal(await gate(db,internal),false);
  const e=await claim(db,makeUid(7));assert.ok(e);assert.equal(await put(db,e,'https://job-boards.greenhouse.io/example/jobs/123'),true);
  assert.equal(await ingest(db,{...r,providerId:'abcdef1234567891',userId:makeUid(7),slot:earlier}),'recorded');assert.equal(await gate(db,e),false);
  assert.equal(await scalar(db,'select count(*)::int as x from public.radar_manual_slot($1)',[slot]),1);
  assert.equal(await scalar(db,'select count(*)::int as x from public.radar_manual_seen_jobs($1)',[makeUid(7)]),1);
  await db.exec('reset role; set role authenticated');await assert.rejects(db.query('select * from public.radar_external_cohort()'),/permission denied/);
 }finally{await db.close();}
});

test('private receipt maps round-trip through the exact ledger in a disposable database', {skip:!PGlite||!process.env.RADAR_PRIVATE_RECEIPT_MAPS},async()=>{
 const maps=process.env.RADAR_PRIVATE_RECEIPT_MAPS.split(':').map(p=>JSON.parse(readFileSync(p,'utf8')));
 const rows=collectManualReceipts(maps);const db=await dbStart();try{
  for(const id of new Set(rows.map(r=>r.userId)))await fixture(db,id);
  let first=0, overlaps=0, again=0;
  for(const r of rows){const x=await ingest(db,r);if(x==='recorded_review_overlap')overlaps++;assert.match(x,/^recorded/);first++;}
  for(const r of rows){assert.equal(await ingest(db,r),'already_recorded');again++;}
  const total=await scalar(db,'select count(*)::int as x from radar_private.manual_receipts');
  const today=await scalar(db,'select count(*)::int as x from public.radar_manual_slot($1)',[slot]);
  const cards=await scalar(db,'select sum(cardinality(application_urls))::int as x from radar_private.manual_receipts');
  assert.equal(total,56);assert.equal(cards,124);assert.equal(today,10);assert.equal(first,again);
  assert.equal(await scalar(db,`select count(*)::int as x from public.job_radar_dispatches where state='sent'`),0);
  console.log(JSON.stringify({privateReceipts:first,reimportNoops:again,manualDaySuppressions:today,manualCardExposures:cards,overlaps,actualSendRows:0}));
 }finally{await db.close();}
});
