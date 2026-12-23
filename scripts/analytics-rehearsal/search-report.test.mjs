import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { APPROVED_ANALYTICS_CAMPAIGNS } from '../../lib/advanced-analytics-dimensions.ts';
import { CANONICAL_SEARCH_ROLES, classifySearchRole } from '../../lib/search-intent-analytics.ts';

// Rehearsal only. Run explicitly with disposable PGlite installed; not app runtime or hosted credentials.
const {PGlite}=await import(process.env.CARVIO_PGLITE_MODULE || '@electric-sql/pglite');
const ddl=await readFile(new URL('./search-report-candidate.sql',import.meta.url),'utf8');

test('private search views preserve date, eligibility, coverage, retry and unknown semantics',async()=>{
 const db=new PGlite();
 try {
  await db.exec(`create role anon; create role authenticated; create role service_role;
   create schema carvio_telemetry;
   create schema auth;
   create table auth.users(id uuid primary key,email text,email_confirmed_at timestamptz,is_anonymous boolean);
   grant usage on schema carvio_telemetry to anon,authenticated,service_role;
   alter default privileges in schema carvio_telemetry grant select on tables to anon, authenticated, service_role;
   alter default privileges in schema public grant execute on functions to service_role;
   create function carvio_telemetry.require_country_gateway(p_key text) returns void language plpgsql as $$ begin
     if p_key is distinct from 'fixture-verified-gateway' then raise insufficient_privilege; end if;
   end $$;`);
  await db.exec(ddl);
  for(const name of ['registration-event-candidate.sql','visit-report-candidate.sql','funnel-email-candidate.sql','search-actions-candidate.sql','admin-reader-candidate.sql']) await db.exec(await readFile(new URL('./'+name,import.meta.url),'utf8'));
  const dict=(await db.query(`select canonical_role,family from carvio_telemetry.advanced_search_roles order by role_key`)).rows;
  assert.deepEqual(dict.map(x=>x.canonical_role),CANONICAL_SEARCH_ROLES);
  for(const row of dict) assert.equal(row.family,classifySearchRole(row.canonical_role).family);
  const campaigns=(await db.query(`select tagged_source,tagged_medium,tagged_campaign,tagged_content from carvio_telemetry.advanced_campaign_labels order by campaign_key`)).rows;
  assert.deepEqual(campaigns.map(row=>Object.values(row)),APPROVED_ANALYTICS_CAMPAIGNS);
  const add=(id,{actor='a',state='indexed',total=3,direct=0,shown=Math.min(3,total),companies=total?1:0,test=false,at='2026-12-22 22:30:00+00',searchCountry='IL',region=searchCountry==='IL'?'tel_aviv':null}={})=>db.query(`insert into carvio_telemetry.advanced_search_facts(search_id,event_id,actor_key,reported_at,is_test,visitor_country,search_country,region,country_selection,role_key,family,query_language,result_state,total_count,shown_count,direct_count,company_count,elapsed_ms)
  values ($1,replace($1::uuid::text,'4100-','4200-')::uuid,decode(repeat($2,32),'hex'),$3,$4,'US',$5,$6,'explicit',8,'data_ai','en',$7,$8,$9,$10,$11,150)
  on conflict(search_id) do nothing`,[`fa000000-0000-4100-8000-${id.toString().padStart(12,'0')}`,actor.padStart(2,'0'),at,test,searchCountry,region,state,state==='indexed'?total:null,state==='indexed'?shown:null,state==='indexed'?direct:null,state==='indexed'?companies:null]);
  for(const [id,options] of [[1,{}],[2,{direct:2}],[3,{actor:'b',total:0}],[4,{actor:'c',direct:3}],[5,{actor:'d',state:'external_unknown',searchCountry:'US'}],[6,{actor:'e',state:'failed'}],[7,{actor:'f',test:true,total:0}],[8,{actor:'c',at:'2026-12-22 21:00:00+00'}],[9,{actor:'d',state:'unobserved'}]]) await add(id,options);
  await add(1,{});
  await assert.rejects(()=>add(10,{shown:4}),{code:'23514'});
  await assert.rejects(()=>add(11,{searchCountry:'FR',region:'tel_aviv'}),{code:'23514'});
  assert.deepEqual((await db.query(`select * from carvio_telemetry.search_country_analytics`)).rows,[]);
  await db.exec(`insert into carvio_telemetry.advanced_coverage(report_day,stream,is_test) values('2026-12-23','search',false),('2026-12-22','search',true)`);
  const country=(await db.query(`select to_char(report_day,'YYYY-MM-DD') as day,visitor_country,search_country, searches::int,unique_searchers::int,index_observations::int,indexed_zero_matches::int,external_count_unknown::int,technical_failures::int,unresolved_outcomes::int from carvio_telemetry.search_country_analytics order by search_country`)).rows;
  assert.deepEqual(country,[{day:'2026-12-23',visitor_country:'US',search_country:'IL',searches:6,unique_searchers:5,index_observations:4,indexed_zero_matches:1,external_count_unknown:0,technical_failures:1,unresolved_outcomes:1},{day:'2026-12-23',visitor_country:'US',search_country:'US',searches:1,unique_searchers:1,index_observations:0,indexed_zero_matches:0,external_count_unknown:1,technical_failures:0,unresolved_outcomes:0}]);
  const gaps=(await db.query(`select canonical_role,region,unmet_searchers::int,unique_searchers::int,priority_score::int,critical_searches::int,low_searches::int from carvio_telemetry.search_demand_gaps`)).rows;
  assert.deepEqual(gaps,[{canonical_role:'data analyst',region:'tel_aviv',unmet_searchers:3,unique_searchers:3,priority_score:5,critical_searches:2,low_searches:2}]);
  const searchId='fa000000-0000-4100-8000-000000000001';
  const addAction=(id,actor,action,target,at)=>db.query(`insert into carvio_telemetry.advanced_search_actions(event_id,search_id,actor_key,is_test,action,target_key,occurred_at)
   values($1,$2,decode(repeat($3,32),'hex'),false,$4,decode(repeat($5,32),'hex'),$6) on conflict(event_id) do nothing`,
   [`ee000000-0000-4100-8000-${String(id).padStart(12,'0')}`,searchId,actor,action,target,at]);
  await assert.rejects(()=>addAction(1,'0b','job_open','aa','2026-12-23 10:00Z'),{code:'23503'});
  await addAction(1,'0a','job_open','aa','2026-12-23 10:00Z');
  await addAction(2,'0a','job_open','aa','2026-12-23 11:00Z');
  await addAction(2,'0a','job_open','aa','2026-12-23 11:00Z');
  await addAction(3,'0a','job_open','ab','2026-12-31 11:00Z');
  const stats=()=>db.query(`select jobs_opened::int,jobs_saved::int,completed_signup from carvio_telemetry.advanced_search_performance where search_id=$1`,[searchId]);
  assert.deepEqual((await stats()).rows[0],{jobs_opened:null,jobs_saved:null,completed_signup:null});
  await db.exec(`insert into carvio_telemetry.advanced_coverage(report_day,stream,is_test)
   select gd::date,'search_job_open',false from generate_series('2026-12-23'::date,'2026-12-30'::date,interval '1 day') gd`);
  assert.deepEqual((await stats()).rows[0],{jobs_opened:1,jobs_saved:null,completed_signup:null});
  const roles=(await db.query(`select * from carvio_telemetry.search_role_analytics`)).rows;
  assert.equal(roles.length,1);assert.equal(roles[0].canonical_role,'data analyst');assert.equal(roles[0].median_result_processing_ms,150);
  await db.exec(`insert into carvio_telemetry.advanced_coverage(report_day,stream,is_test)
   select gd::date,'entry',false from generate_series('2026-12-20'::date,'2026-12-27'::date,interval '1 day') gd;
   insert into carvio_telemetry.advanced_coverage(report_day,stream,is_test) values('2026-12-20','active_time',false),('2026-12-20','email',false);
   insert into carvio_telemetry.advanced_visit_facts(event_id,session_id,actor_key,actor_type,seen_at,first_eligible_visit,visitor_country,acquisition_source,device,landing,active_seconds,is_test) values
   ('10000000-0000-4100-8000-000000000001','20000000-0000-4100-8000-000000000001',decode(repeat('a1',32),'hex'),'guest','2026-12-20 15:00Z',true,'DE','direct','desktop','home',90,false),
   ('10000000-0000-4100-8000-000000000002','20000000-0000-4100-8000-000000000002',decode(repeat('a1',32),'hex'),'guest','2026-12-27 16:00Z',false,'DE','direct','desktop','home',30,false),
   ('10000000-0000-4100-8000-000000000003','20000000-0000-4100-8000-000000000003',decode(repeat('b1',32),'hex'),'guest','2026-12-20 15:00Z',true,'DE','direct','mobile','home',30,false),
   ('10000000-0000-4100-8000-000000000004','20000000-0000-4100-8000-000000000004',decode(repeat('c1',32),'hex'),'guest','2026-12-20 15:00Z',true,'DE','direct','desktop','home',30,true);
   insert into carvio_telemetry.advanced_funnel_coverage(report_day,actor_type,stage) values('2026-12-20','guest',1);
   insert into carvio_telemetry.advanced_funnel_coverage(report_day,actor_type,stage)
   select gd::date,'guest',2 from generate_series('2026-12-20'::date,'2026-12-27'::date,interval '1 day') gd;
   insert into carvio_telemetry.advanced_funnel_facts(event_id,actor_key,actor_type,stage,occurred_at,is_test) values
   ('30000000-0000-4100-8000-000000000001',decode(repeat('a1',32),'hex'),'guest',2,'2026-12-20 15:01Z',false),
   ('30000000-0000-4100-8000-000000000002',decode(repeat('b1',32),'hex'),'guest',2,'2026-12-20 14:01Z',false);`);
  const retention=(await db.query(`select dau::int,wau::int,mau::int,d1::float8,d7::float8,d14::float8,d30::float8,first_week_return_rate::float8,median_active_seconds from carvio_telemetry.user_retention_metrics where report_day='2026-12-20' and actor_type='guest'`)).rows[0];
  assert.deepEqual(retention,{dau:2,wau:null,mau:null,d1:0,d7:.5,d14:null,d30:null,first_week_return_rate:.5,median_active_seconds:60});
  const funnel=(await db.query(`select name,reached::int,conversion_rate::float8 from carvio_telemetry.conversion_funnel where report_day='2026-12-20' and actor_type='guest' order by stage`)).rows;
  assert.equal(funnel.length,11);assert.deepEqual(funnel.slice(0,3),[{name:'entry',reached:2,conversion_rate:null},{name:'search_start',reached:1,conversion_rate:.5},{name:'search_submit',reached:null,conversion_rate:null}]);
  assert.equal((await db.query(`select sent from carvio_telemetry.email_subscription_metrics where report_day='2026-12-20'`)).rows[0].sent,null);
  assert.deepEqual((await db.query(`select searches::int,guest_dau::int,completed_signups::int from carvio_telemetry.daily_growth_summary where report_day='2026-12-20'`)).rows[0],{searches:null,guest_dau:2,completed_signups:null});
  const rpc="select public.carvio_advanced_analytics_report($1,$2,$3,$4) as report";
  const fixtureKey='fixture-verified-gateway';
  const readArgs=[fixtureKey,'2026-12-20','2026-12-20',false];
  await db.exec('set role anon');
  await assert.rejects(()=>db.query(rpc,['invalid',...readArgs.slice(1)]),{code:'42501'});
  await assert.rejects(()=>db.query(rpc,[...readArgs.slice(0,3),true]),{code:'22023'});
  await assert.rejects(()=>db.query(rpc,[fixtureKey,'2026-01-01','2026-12-20',false]),{code:'22023'});
  const dashboard=(await db.query(rpc,readArgs)).rows[0].report;
  assert.deepEqual(dashboard.current,{guestActors:2, accountActors:0,searches:null});
  assert.deepEqual(dashboard.previous,{guestActors:null,accountActors:null,searches:null});
  assert.equal(dashboard.traffic[0].visitor_country,'DE');assert.equal(dashboard.traffic[0].previous_visits,null);
  assert.equal(dashboard.funnel.find(x=>x.actor_type==='guest'&&x.stage===2).reached,1);
  assert.equal(dashboard.retention.find(x=>x.actor_type==='guest').d7,0.5);
  assert.equal(dashboard.email.sent,null);
  assert.doesNotMatch(JSON.stringify(dashboard),/actor_key|session_id|event_id|fixture-verified-gateway/);
  await db.exec('reset role');
  for(const role of ['authenticated','service_role']) {
    await db.exec(`set role ${role}`);
    await assert.rejects(()=>db.query(rpc,readArgs),{code:'42501'});
    await db.exec('reset role');
  }
  for(const role of ['anon','authenticated','service_role']) {
   await db.exec(`set role ${role}`);
   for(const relation of ['advanced_search_facts','advanced_coverage','advanced_search_roles','search_country_analytics','search_role_analytics','search_demand_gaps','advanced_visit_facts','advanced_funnel_facts','advanced_funnel_coverage','advanced_email_daily_aggregate','daily_traffic_summary','conversion_funnel','user_retention_metrics','email_subscription_metrics','daily_growth_summary','advanced_search_actions','advanced_search_performance','advanced_campaign_labels']) {
    await assert.rejects(()=>db.query(`select * from carvio_telemetry.${relation}`),{code:'42501'});
   }
   await db.exec('reset role');
  }
 } finally {await db.close();}
});
