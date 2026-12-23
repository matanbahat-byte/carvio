import assert from 'node:assert/strict';
import test from 'node:test';
import { readFile } from 'node:fs/promises';
const {PGlite}=await import(process.env.CARVIO_PGLITE_MODULE||'@electric-sql/pglite');
const load=async file=>readFile(new URL(file,import.meta.url),'utf8');
const uuid=i=>`f3000000-0000-4100-9000-${String(i).padStart(12,'0')}`;

test('existing Radar rows can be read as covered, private cohort aggregates without writing to Radar',async()=>{
 const db=new PGlite();
 try{
  await db.exec(`create role anon;create role authenticated;create role service_role;
   create schema auth;create schema carvio_telemetry;
   create table auth.users(id uuid primary key,email_confirmed_at timestamptz,is_anonymous boolean);
   create function auth.uid() returns uuid language sql as $$select null::uuid$$;
   alter default privileges in schema carvio_telemetry grant select on tables to anon,authenticated,service_role;`);
  for(const name of ['20261127071710_job_radar_email_listings','20261127090000_job_radar','20261127090001_job_radar_dispatch_queue','20261127090002_job_radar_attribution_reports','20261127102450_job_radar_pilot_controls','20261127115642_job_radar_admin_control'])
   await db.exec(await load(`../../supabase/migrations/${name}.sql`));
  for(const name of ['search-report','registration-event','visit-report','funnel-email','radar-readthrough']) await db.exec(await load(`./${name}-candidate.sql`));
  for(const i of [1,2,3,4])await db.query('insert into auth.users(id) values($1)',[uuid(i)]);
  for(const [i,kind] of [[1,'real'],[2,'test'],[4,'real']])await db.query('insert into radar_private.account_labels(user_id,kind) values($1,$2)',[uuid(i),kind]);
  for(const [i,when,enabled] of [[1,'2026-12-19T23:30:00Z',true],[1,'2026-12-20T10:30:00Z',false],[1,'2026-12-21T07:30:00Z',true],[2,'2026-12-20T09:00:00Z',true],[3,'2026-12-20T09:00:00Z',true]])
   await db.query(`insert into public.job_radar_consent_events(user_id,enabled,preferences,frequency_per_week,language,consent_version,recorded_at) values($1,$2,'{"role":"product manager","country":"ישראל"}',2,'he','job-radar-v1',$3)`,[uuid(i),enabled,when]);
  for(const [i,mode,state,day] of [[1,'dry-run','dry_run_ready','2026-12-20'],[1,'live','sent','2026-12-20'],[4,'live','failed','2026-12-20'],[1,'live','unknown','2026-12-21'],[2,'live','sent','2026-12-20']])
   await db.query(`insert into public.job_radar_dispatches(user_id,mode,state,slot_date,preference_version,finished_at,sent_at)
    values($1,$2,$3,$4,now(),$4::date::timestamp at time zone 'Asia/Jerusalem',case when $3='sent' then $4::date::timestamp at time zone 'Asia/Jerusalem' end)`,[uuid(i),mode,state,day]);
  assert.deepEqual((await db.query('select * from carvio_telemetry.email_subscription_metrics')).rows,[]);
  await db.exec(`insert into carvio_telemetry.advanced_coverage(report_day,stream,is_test) values ('2026-12-20','email',false),('2026-12-21','email',false),('2026-12-22','email',true)`);
  const actual=(await db.query(`select report_day::text,consent_joined,sent,failed,skipped from carvio_telemetry.email_subscription_metrics order by report_day`)).rows;
  assert.deepEqual(actual,[{report_day:'2026-12-20',consent_joined:1,sent:1,failed:1,skipped:0},{report_day:'2026-12-21',consent_joined:0,sent:0,failed:0,skipped:0}]);
  assert.equal((await db.query(`select new_alert_subscribers::int as n from carvio_telemetry.daily_growth_summary where report_day='2026-12-20'`)).rows[0].n,1);
  const demand=(await db.query('select canonical_role,search_country,new_subscriptions::int from carvio_telemetry.email_alert_role_country')).rows;
  assert.deepEqual(demand,[{canonical_role:'product manager',search_country:'IL',new_subscriptions:1}]);
  for(const role of ['anon','authenticated','service_role']){
   await db.exec(`set role ${role}`);
   await assert.rejects(()=>db.query('select * from carvio_telemetry.email_subscription_metrics'),{code:'42501'});
   await db.exec('reset role');
  }
 }finally{await db.close();}
});
