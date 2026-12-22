import assert from 'node:assert/strict';
import test from 'node:test';
import { readFile } from 'node:fs/promises';
import { pathToFileURL } from 'node:url';
import { issuePublicSearchProof } from '../../lib/advanced-search-proof.ts';
import { searchProofForCollector } from '../../lib/advanced-analytics-transport-server.ts';
import { searchResult } from '../../lib/advanced-search-metrics.ts';
const pgliteFixtureModule=process.env.CARVIO_PGLITE_MODULE;
const {PGlite}=await import(pgliteFixtureModule||'@electric-sql/pglite');
const {pgcrypto}=await import(pgliteFixtureModule?new URL('./contrib/pgcrypto.js',pathToFileURL(pgliteFixtureModule)).href:'@electric-sql/pglite/contrib/pgcrypto');
const ddl=async name=>readFile(new URL(name,import.meta.url),'utf8');
const key='synthetic-search-gateway-key-long-enough-for-a-test-only';
const uuid=(i)=>`f3000000-0000-4100-8000-${String(i).padStart(12,'0')}`;

test('existing guest and signed country collectors persist only eligible sealed enrichment in the same identity segment',async()=>{
 const db=new PGlite({extensions:{pgcrypto}});
 const guestId=uuid(1),account=uuid(2),differentAccount=uuid(3);
 const entry={source:'linkedin',landing:'home',confidence:'tagged',campaignKey:1,language:'he',device:'mobile'};
 const guest=(events,country='IL',test=false)=>db.query(`SELECT public.carvio_collect_guest_country($1,$2,'events',$3::jsonb,repeat('a',64),$4,null,$5) as response`,[key,guestId,JSON.stringify(events),test,country]);
 const signed=(events,country='IL',actor=account,test=false)=>db.query(`SELECT public.carvio_collect_account_country($1,$2,$3::jsonb,$4,$5)`,[key,actor,JSON.stringify(events),country,test]);
 const pair=(id,{nonce=uuid(id+1000),selection='explicit',state='indexed'}={})=>{
  const now=Date.now(), submittedAt=new Date(now-1000).toISOString();
  const result=state==='indexed'?searchResult({state,total:7,direct:3,companies:5,elapsedMs:14}):searchResult({state});
  const proof=issuePublicSearchProof(key,{role:'מנהלת מוצר',country:'Israel',location:'Tel Aviv',submittedAt,result},now,nonce);
  const advanced=searchProofForCollector(key,new Headers(),uuid(id),{eventId:uuid(id),proof,submittedAt,selection},now);
  assert.ok(advanced);
  return advanced;
 };
 try {
  await db.exec(`create role anon;create role authenticated;create role service_role;
   create schema auth;create schema extensions;create extension pgcrypto schema extensions;
   create table auth.users(id uuid primary key,created_at timestamptz default now(),email_confirmed_at timestamptz,is_anonymous boolean);
   create function auth.uid() returns uuid language sql as $$select null::uuid$$;
   alter default privileges in schema public grant execute on functions to service_role;`);
  for(const name of ['../../supabase/migrations/20261129043235_guest_funnel_preview.sql','../../supabase/migrations/20261204203000_country_activity.sql','./search-report-candidate.sql','./registration-event-candidate.sql','./visit-report-candidate.sql','./funnel-email-candidate.sql','./search-collector-candidate.sql']) await db.exec(await ddl(name));
  await db.query(`insert into carvio_telemetry.config(name,secret_hash) values('gateway',encode(extensions.digest($1::text,'sha256'),'hex'))`,[key]);
  await db.exec('set role anon');
  await guest([{id:uuid(10),eventName:'guest_visit'}],'US');
  await guest([{id:uuid(11),eventName:'search_submitted',advanced:pair(11)}]);
  await signed([{id:uuid(12),kind:'visit'}],'DE');
  await signed([{id:uuid(13),kind:'search',advanced:{...pair(13),entryId:uuid(12)}}]);
  await db.exec('reset role');
  assert.equal((await db.query(`select count(*)::int n from carvio_telemetry.advanced_search_facts`)).rows[0].n,0);
  assert.equal((await db.query(`select count(*)::int n from carvio_telemetry.events`)).rows[0].n,2);
  await db.exec('update carvio_telemetry.advanced_search_runtime set live_enabled=true,live_from=now();set role anon');
  await guest([{id:uuid(10),eventName:'guest_visit',entry}],'US');
  // Another guest's accepted new visit, plus a confirmed account's new session.
  await db.query(`select public.carvio_collect_guest_country($1,$2,'events',$3::jsonb,repeat('b',64),false,null,'DE')`,[key,uuid(4),JSON.stringify([{id:uuid(19),eventName:'guest_visit',entry}])]);
  await signed([{id:uuid(20),kind:'visit',entry}],'IL');
  await signed([{id:uuid(21),kind:'advanced_heartbeat',heartbeat:{sessionId:uuid(20),activeSeconds:20}}]);
  await signed([{id:uuid(22),kind:'advanced_heartbeat',heartbeat:{sessionId:uuid(20),activeSeconds:10}}]);
  await signed([{id:uuid(23),kind:'advanced_heartbeat',heartbeat:{sessionId:uuid(20),activeSeconds:9999}}]);
  await signed([{id:uuid(24),kind:'advanced_heartbeat',heartbeat:{sessionId:uuid(19),activeSeconds:50}}]);
  await db.query(`select public.carvio_collect_guest_country($1,$2,'events',$3::jsonb,repeat('b',64),false,null,'DE')`,[key,uuid(4),JSON.stringify([{id:uuid(25),eventName:'guest_activity_heartbeat',heartbeat:{sessionId:uuid(19),activeSeconds:15}}])]);
  await guest([{id:uuid(14),eventName:'search_submitted',advanced:pair(14)}]);
  await guest([{id:uuid(14),eventName:'search_submitted',advanced:pair(14)}]);
  await guest([{id:uuid(26),eventName:'search_started',searchStep:{step:'search_start'}}]);
  await guest([{id:uuid(27),eventName:'search_results_viewed',searchStep:{step:'results_viewed',searchId:uuid(14),shown:1}}]);
  await guest([{id:uuid(27),eventName:'search_results_viewed',searchStep:{step:'results_viewed',searchId:uuid(14),shown:2}}]);
  await signed([{id:uuid(28),kind:'advanced_search_step',searchStep:{step:'results_viewed',searchId:uuid(14),shown:7}}]);
  await guest([{id:uuid(15),eventName:'search_submitted',advanced:pair(15,{nonce:uuid(1014)})}]);
  await guest([{id:uuid(16),eventName:'search_submitted',advanced:{...pair(16),total:0,direct:3}}]);
  await signed([{id:uuid(17),kind:'search',advanced:{...pair(17,{state:'external_unknown'}),entryId:uuid(12)}}]);
  await signed([{id:uuid(18),kind:'search',advanced:{...pair(18),entryId:uuid(12)}}],'IL',differentAccount);
  await assert.rejects(()=>db.query(`select carvio_telemetry.capture_guest_advanced_metadata('bad',$1,'[]',false)`,[guestId]),{code:'42501'});
  await db.exec('reset role');
  const visits=(await db.query(`select actor_type,visitor_country,campaign_key,first_eligible_visit,active_seconds from carvio_telemetry.advanced_visit_facts order by actor_type`)).rows;
  assert.deepEqual(visits,[{actor_type:'account',visitor_country:'IL',campaign_key:1,first_eligible_visit:true,active_seconds:20},
    {actor_type:'guest',visitor_country:'DE',campaign_key:1,first_eligible_visit:true,active_seconds:15}]);
  assert.equal((await db.query(`select count(*)::int n from carvio_telemetry.events where id=$1`,[uuid(25)])).rows[0].n,0);
  const records=(await db.query(`select actor_type,visitor_country,search_country,result_state,total_count,shown_count from carvio_telemetry.advanced_search_facts order by search_id`)).rows;
  assert.deepEqual(records,[
   {actor_type:'guest',visitor_country:'US',search_country:'IL',result_state:'indexed',total_count:7,shown_count:2},
   {actor_type:'account',visitor_country:'DE',search_country:'IL',result_state:'external_unknown',total_count:null,shown_count:null},
   {actor_type:'account',visitor_country:null,search_country:'IL',result_state:'indexed',total_count:7,shown_count:null},
  ]);
  assert.equal((await db.query(`select count(*)::int n from carvio_telemetry.events where id=$1`,[uuid(16)])).rows[0].n,1);
  const steps=(await db.query(`select stage::int,count(*)::int as n from carvio_telemetry.advanced_funnel_facts group by stage order by stage`)).rows;
  assert.deepEqual(steps,[{stage:2,n:1},{stage:3,n:3},{stage:4,n:1}]);
  for(const role of ['anon','authenticated','service_role']){
   await db.exec(`set role ${role}`);
   await assert.rejects(()=>db.query(`select * from carvio_telemetry.advanced_search_facts`),{code:'42501'});
   await db.exec('reset role');
  }
 }finally{await db.close();}
});
