import test from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
const {PGlite}=await import(process.env.CARVIO_PGLITE_MODULE||'@electric-sql/pglite');
const ddl=async name=>readFile(new URL(name,import.meta.url),'utf8');

test('server registration capture is forward-only, once-only, private, independently counted and fails open',async()=>{
 const db=new PGlite();
 const insert=(id,email,complete=false,anon=false)=>db.query('insert into auth.users(id,email,email_confirmed_at,is_anonymous) values($1,$2,case when $3::boolean then now() end,$4)',[id,email,complete,anon]);
 const uuid=i=>`81000000-0000-4100-8000-${String(i).padStart(12,'0')}`;
 const confirm=id=>db.query('update auth.users set email_confirmed_at=now() where id=$1',[id]);
 const count=async()=>Number((await db.query('select count(*) from carvio_telemetry.registration_events where completed_day is not null')).rows[0].count);
 try {
  await db.exec(`create role anon;create role authenticated;create role service_role;
   create schema auth;create schema carvio_telemetry;
   grant usage on schema carvio_telemetry to anon,authenticated,service_role;
   alter default privileges in schema carvio_telemetry grant select on tables to anon,authenticated,service_role;
   alter default privileges in schema carvio_telemetry grant execute on functions to anon,authenticated,service_role;
   create table auth.users(id uuid primary key,email text,email_confirmed_at timestamptz,is_anonymous boolean,last_sign_in_at timestamptz);`);
  await db.exec(await ddl('./search-report-candidate.sql'));
  await db.exec(await ddl('./registration-event-candidate.sql'));
  await insert(uuid(1),'earlier@example.test',true);
  await insert(uuid(2),'earlier-pending@example.test');
  assert.equal(await count(),0);
  await db.exec(`update carvio_telemetry.registration_settings set active_from=now()-interval '3 days'`);
  await confirm(uuid(2));
  await db.query('update auth.users set last_sign_in_at=now() where id=$1',[uuid(1)]);
  assert.equal(await count(),0);
  await insert(uuid(3),'new-otp@example.test');
  assert.equal(await count(),0);
  await confirm(uuid(3)); await confirm(uuid(3));
  await db.query('update auth.users set email_confirmed_at=null where id=$1',[uuid(3)]);await confirm(uuid(3));
  await insert(uuid(4),'new-oauth@example.test',true);
  await insert(uuid(5),'carvio.team+fixture@gmail.com',true);
  await insert(uuid(6),'anon@example.test',true,true);
  await insert(uuid(7),null,true);
  assert.equal(await count(),2);
  await db.query('delete from auth.users where id=$1',[uuid(4)]);
  assert.equal(await count(),2);
  assert.equal(Number((await db.query('select count(*) from carvio_telemetry.registration_events where user_id is null and completed_day is not null')).rows[0].count),1);
  assert.deepEqual((await db.query('select * from carvio_telemetry.registration_daily_counts')).rows,[]);
  await db.exec(`insert into carvio_telemetry.advanced_coverage(report_day,stream,is_test) values
   ((now() at time zone 'Asia/Jerusalem')::date,'signup',false),((now() at time zone 'Asia/Jerusalem')::date-1,'signup',false),
   ((now() at time zone 'Asia/Jerusalem')::date-3,'signup',false);`);
  assert.deepEqual((await db.query('select completed_signups::int from carvio_telemetry.registration_daily_counts order by report_day')).rows.map(x=>x.completed_signups),[0,2]);
  for(const role of ['anon','authenticated','service_role']){
   await db.exec(`set role ${role}`);
   for(const table of ['registration_daily_counts','registration_events','registration_settings']) await assert.rejects(()=>db.query(`select * from carvio_telemetry.${table}`),{code:'42501'});
   assert.equal((await db.query(`select has_function_privilege(current_user,'carvio_telemetry.capture_registration_transition()','EXECUTE') as allowed`)).rows[0].allowed,false);
   await db.exec('reset role');
  }
  await db.exec(`alter table carvio_telemetry.registration_events add constraint injected_pipeline_fault check(id<0) not valid`);
  await insert(uuid(8),'not-blocked-at-signup@example.test',true);
  assert.equal((await db.query('select count(*)::int as users from auth.users where id=$1',[uuid(8)])).rows[0].users,1);
  assert.equal(await count(),2);
  assert.deepEqual((await db.query('select completed_signups::int from carvio_telemetry.registration_daily_counts order by report_day')).rows.map(x=>x.completed_signups),[0]);
 }finally{await db.close();}
});
