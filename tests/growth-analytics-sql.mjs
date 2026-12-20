import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {PGlite} from '@electric-sql/pglite';
const db=new PGlite();
await db.exec(`
create role anon; create role authenticated;
create schema auth; create schema extensions;
create table auth.users (id uuid primary key, email text, email_confirmed_at timestamptz, is_anonymous boolean not null default false, created_at timestamptz default statement_timestamp());
create function auth.uid() returns uuid language sql as $$select null::uuid$$;
create function extensions.digest(text,text) returns bytea language sql as $$select pg_catalog.sha256(pg_catalog.convert_to($1, 'UTF8'))$$;
create function extensions.hmac(text,text,text) returns bytea language sql as $$select extensions.digest($1 || $2, $3)$$;
create table public.product_events (id uuid primary key, user_id uuid, event_name text, properties jsonb default '{}'::jsonb, created_at timestamptz default statement_timestamp());
create schema carvio_telemetry;
create table carvio_telemetry.config(name text primary key, secret_hash text);
insert into carvio_telemetry.config values('gateway', encode(extensions.digest(repeat('l',42),'sha256'),'hex')),('funnel_preview_gateway', encode(extensions.digest(repeat('x',42),'sha256'),'hex'));
`);
await db.exec(readFileSync('supabase/migrations/20261129043235_guest_funnel_preview.sql','utf8').replace(/^create table carvio_telemetry.config[^\n]*\n/m,''));
for(const migration of ['20261204203000_country_activity','20261216100000_growth_analytics']) await db.exec(readFileSync(`supabase/migrations/${migration}.sql`,'utf8'));
const q=(s,p=[])=>db.query(s,p).then(r=>r.rows);
const A='aaaaaaaa-0000-4000-8000-000000000001', B='bbbbbbbb-0000-4000-8000-000000000002', C='cccccccc-0000-4000-8000-000000000003';
const e=(i)=>`eeeeeeee-0000-4000-8000-${String(i).padStart(12,'0')}`;
const key='x'.repeat(42), legacyKey='l'.repeat(42);
const r=async(test=true)=>(await q('select carvio_growth_account_report($1,$2) as report',[test?key:legacyKey,test]))[0].report;
assert.equal((await r()).weeklyMeaningfullyActiveJobSeekers,null);
await db.exec("insert into carvio_telemetry.growth_coverage values(true,now()-interval '40 days');");
await q(`insert into auth.users(id,email,email_confirmed_at) values ($1,'a@example.test',now()-interval '31 days 1 hour'),($2,'carvio.team+qa@gmail.com',now()-interval '8 days 1 hour'),($3,'c@example.test',now()-interval '8 days 1 hour')`,[A,B,C]);
await q('insert into carvio_telemetry.growth_internal_accounts values($1)',[C]);
await q(`insert into product_events(id,user_id,event_name) values($1,$4,'cv_exported'),($2,$5,'opportunity_saved'),($3,$6,'marked_applied')`,[e(1),e(2),e(3),A,B,C]);
for(const [owner,i] of [[A,1],[A,2],[A,1],[B,2],[C,3]]) await q('select carvio_collect_growth_accounts($1,$2,$3,true)',[key,owner,[e(i)]]);
let report=await r();
assert.equal(report.weeklyMeaningfullyActiveJobSeekers,1);
assert.equal(report.weeklyToolCompleters,1);
assert.equal(report.confirmedEligibleAccounts,1);
assert.equal(report.weeklyEligibleConfirmations,0);
assert.equal(report.retention[2].eligible,1);
assert.equal(report.retention[2].retained,0);
assert.equal((await r(false)).weeklyMeaningfullyActiveJobSeekers,null);
assert.equal((await q('select count(*)::int as count from carvio_telemetry.growth_accounts'))[0].count,1);
await q(`insert into carvio_telemetry.growth_accounts values($1,$2,true,'application_created',now()-interval '30 hours')`,[e(4),A]);
// Synthetic exact-day offsets, all inside a completed [day,day+1) period.
await q(`insert into carvio_telemetry.growth_accounts values($1,$2,true,'application_created',now()-interval '25 hours'),($3,$2,true,'cv_exported',now()-interval '24 hours 10 minutes')`,[e(5),A,e(6)]);
assert.equal((await r()).retention[2].retained,1);
const D='dddddddd-0000-4000-8000-000000000009';
await q(`insert into auth.users(id,email,email_confirmed_at) values($1,'d@example.test',now())`,[D]);
await q(`insert into product_events(id,user_id,event_name,properties) values
  ($1,$4,'search_completed','{"screen":"israel_jobs_index","usableResult":true}'),
  ($2,$4,'search_completed','{"screen":"israel_jobs_index","usableResult":false}'),
  ($3,$4,'search_completed','{"screen":"israel_jobs_index","usableResult":"true"}')`,[e(9),e(10),e(11),D]);
await q('select carvio_collect_growth_accounts($1,$2,$3,true)',[key,D,[e(9),e(10),e(11),e(9)]]);
assert.equal((await r()).weeklyObservedIndexedSearches,null);
await db.exec("update carvio_telemetry.growth_coverage set indexed_search_starts_at=now()-interval '170 hours' where is_test;");
const searchReport = await r();
assert.equal(searchReport.weeklyMeaningfullyActiveJobSeekers, 1);
assert.equal(searchReport.weeklyAccountsWithQualifyingActionOrConcreteSearch, 2);
assert.equal(searchReport.weeklyObservedIndexedSearches, 2);
assert.equal(searchReport.weeklyIndexedSearchesWithConcreteResult, 1);

await assert.rejects(q('select carvio_growth_account_report($1,true)',['not-a-valid-key']));
await db.exec('set role authenticated');
await assert.rejects(q('select * from carvio_telemetry.growth_accounts'));
await assert.rejects(q('select carvio_growth_account_report($1,true)',[key]));
await db.exec('reset role');
const visitor='dddddddd-0000-4000-8000-000000000004';
const g=async(eventId,channel)=>q('select carvio_collect_growth_guests($1,$2,$3,$4,true,$5,$6)',[key,visitor,JSON.stringify([{id:eventId,eventName:'guest_visit'}]),'1'.repeat(64),'IL',channel]);
await assert.rejects(g(e(7),'claim@example.test'));
await db.exec('set role anon');
await g(e(7),'linkedin');
await db.exec('reset role');
await q(`update carvio_telemetry.visitors set last_seen=now()-interval '35 minutes' where id=$1`,[visitor]);
await g(e(8),'whatsapp');
assert.deepEqual((await q('select growth_first_channel, growth_last_channel from carvio_telemetry.visitors where id=$1',[visitor]))[0],{growth_first_channel:'linkedin',growth_last_channel:'whatsapp'});
const daily=(await q("select carvio_growth_guest_report($1,(now() at time zone 'Asia/Jerusalem')::date,true) as report",[key]))[0].report;
assert.deepEqual(daily,[{country:'IL',channel:'linkedin',visitors:1,returning:0},{country:'IL',channel:'whatsapp',visitors:1,returning:1}]);
console.log('SQL integration passed: private role grants, wrong gateway, unowned events, QA and roster exclusions, test isolation, dedup, D30 maturity/return, guest channel validation and first/last/return.');
// All data is in an in-memory database; timestamps follow the Israel reporting day.
const day = (await q("select (now() at time zone 'Asia/Jerusalem')::date::text as d"))[0].d;
const dailyFunnel = async(test=true) => {
  // PGlite timestamps tick in milliseconds. Keep writes before the report's exclusive cutoff.
  await new Promise(resolve=>setTimeout(resolve,20));
  return (await q('select carvio_funnel_daily($1,$2,$3) as data',[test?key:legacyKey,day,test]))[0].data;
};
assert.equal(await dailyFunnel(),null); // Missing coverage is not zero.
await db.exec("update carvio_telemetry.growth_coverage set funnel_starts_at=now()-interval '2 days',indexed_search_starts_at=null where is_test");
let funnel = await dailyFunnel();
assert.equal(funnel.eligibleAccountConfirmations,1);
assert.equal(funnel.guests.visit,1);
assert.equal(funnel.guests.search,null);
assert.equal(funnel.newSignups,null);
assert.equal(funnel.guests.return,1);
assert.deepEqual(funnel.guestVisitSources,{linkedin:1,whatsapp:1});
await db.exec("update carvio_telemetry.growth_coverage set indexed_search_starts_at=now()-interval '170 hours' where is_test");
assert.equal((await dailyFunnel()).guests.search,0); // Coverage exists, but there is no matched index visit yet.
await q(`insert into auth.users(id,email,email_confirmed_at) values ($1,'admin@example.test',now())`,[B.replace('000000000002','000000000022')]);
await q('insert into carvio_telemetry.country_report_admins(user_id) values($1)',[B.replace('000000000002','000000000022')]);
for (const [i,eventName,properties] of [
  [30,'session_started',{channel:'email'}],[31,'search_submitted',{}],[32,'job_opened',{}],[33,'job_saved',{}],
  [34,'return_visit',{method:'new_day'}],[35,'radar_visit_verified',{method:'email'}],
  [36,'session_started',{channel:'private@example.test'}],
  // These unverified product markers, even in a recent owned batch, cannot provide cloud or signup evidence.
  [51,'save_prompt_shown',{}],[52,'save_prompt_shown',{}], // repeated dialog mount
  [53,'cloud_sign_in_completed',{}], // existing-account callback
  [54,'save_intent_resumed',{status:'already_present'}],
  [55,'save_intent_resumed',{status:'draft_review'}],
  [56,'cloud_sync_rejected',{}],[57,'cloud_sync_succeeded',{}],
  [58,'application_created',{}], // local tracker receipt only
]) {
  await q('insert into product_events(id,user_id,event_name,properties) values($1,$2,$3,$4)',[e(i),D,eventName,JSON.stringify(properties)]);
}
await q('select carvio_collect_growth_accounts($1,$2,$3,true)',[key,D,[30,31,32,33,34,35,36,32,51,52,53,54,55,56,57,58].map(e)]);
const guestEvents = ['search_submitted','job_opened','indexed_search_empty'].map((eventName,i)=>({id:e(40+i),eventName}));
await q('select carvio_collect_growth_guests($1,$2,$3,$4,true,$5,$6)',[key,visitor,JSON.stringify(guestEvents),'1'.repeat(64),'IL','facebook']);
const legacyOnlyVisitor='dddddddd-0000-4000-8000-000000000044';
await q('select carvio_collect_growth_guests($1,$2,$3,$4,true,$5,$6)',[key,legacyOnlyVisitor,JSON.stringify([{id:e(62),eventName:'search_submitted'}]),'2'.repeat(64),'IL','direct']);
funnel = await dailyFunnel();
assert.equal(funnel.newSignups,null);
assert.equal(funnel.savePromptShown,null);
assert.equal(funnel.matchedContinuation,null);
assert.equal(funnel.firstCloudApplication,null);
assert.equal(funnel.eligibleAccountConfirmations,1); // No repeat login, QA alias, roster or report-admin count.
assert.deepEqual(funnel.accounts,{visit:1,search:1,searchWithResults:1,searchEmpty:1,jobOpen:1,save:null,return:1,verifiedRadarReturn:null,radarLinkAcknowledgment:0});
assert.deepEqual(funnel.accountVisitSources,{email:1,unknown:1});
assert.deepEqual(funnel.guests,{visit:1,search:1,searchWithResults:0,searchEmpty:1,jobOpen:1,save:null,return:1});
assert.equal(await dailyFunnel(false),null);
assert.ok(!JSON.stringify(funnel).includes('private@example.test'));
await q('insert into product_events(id,user_id,event_name,properties) values($1,$2,$3,$4)',[e(37),D,'radar_visit_verified',JSON.stringify({method:'job_radar'})]);
await q('select carvio_collect_growth_accounts($1,$2,$3,true)',[key,D,[e(37)]]);
assert.equal((await dailyFunnel()).accounts.verifiedRadarReturn,null);
assert.equal((await dailyFunnel()).accounts.radarLinkAcknowledgment,1);
await assert.rejects(q('select carvio_funnel_daily($1,$2,true)',['not-a-valid-key',day]));
await assert.rejects(q('select carvio_funnel_daily($1,$2,true)',[legacyKey,day]));
await assert.rejects(q('select carvio_funnel_daily($1,$2,false)',[key,day]));
await assert.rejects(q('select carvio_collect_guest($1,$2,\'bootstrap\',\'[]\',$3,true,null)',[key,visitor,'1'.repeat(64)]));
await assert.rejects(q('select carvio_collect_guest($1,$2,\'events\',\'[]\',$3,false,null)',[key,visitor,'1'.repeat(64)]));
await q('select carvio_collect_guest($1,$2,\'events\',\'[]\',$3,true,null)',[legacyKey,visitor,'1'.repeat(64)]);
await db.exec('set role authenticated');
await assert.rejects(q('select carvio_funnel_daily($1,$2,true)',[key,day]));
await db.exec('reset role');
console.log('Daily funnel integration passed: real SQL constraints, separate cohorts, verified stages plus explicitly unavailable signup, continuation and cloud save, coarse channels, no Radar inference from email, and unavailable vs zero.');
// Phase 1 observes stages only within mature isolated coverage, never reports matched or cloud outcomes.
assert.equal((await dailyFunnel()).phase1Observed,null);
const f=(credential,testContext,payload)=>q('select carvio_collect_growth_guests($1,$2,$3,$4,$5,$6,$7)',[credential,testContext?visitor:'dddddddd-0000-4000-8000-000000000099',JSON.stringify(payload),'1'.repeat(64),testContext,'IL','direct']);
const phase=[{id:e(70),eventName:'save_clicked',email:'fixture@example.test',method:'https://private.invalid',elapsedSeconds:'private',jobId:'fixture'}];
await assert.rejects(()=>f(legacyKey,false,phase));
await assert.rejects(()=>f(legacyKey,true,phase));
await f(key,true,phase); await f(key,true,phase);
assert.deepEqual(await q(`select method,source_type,elapsed_seconds from carvio_telemetry.events where id=$1`,[e(70)]),[{method:null,source_type:null,elapsed_seconds:null}]);
assert.equal((await dailyFunnel()).phase1Observed,null);
await db.exec("update carvio_telemetry.growth_coverage set phase1_observed_starts_at=now()-interval '2 days' where is_test");
const beforeObserved=(await r()).weeklyMeaningfullyActiveJobSeekers;
const viewOnly='eeeeeeee-0000-4000-8000-000000000099';
await q(`insert into auth.users(id,email,email_confirmed_at) values($1,'viewer@example.test',now()-interval '5 days')`,[viewOnly]);
await q(`insert into product_events(id,user_id,event_name) values($1,$2,'job_opened')`,[e(77),viewOnly]);
await q('select carvio_collect_growth_accounts($1,$2,$3,true)',[key,viewOnly,[e(77)]]);

for (const [i,user,eventName] of [[71,D,'auth_started'],[72,D,'auth_started'],[73,B,'auth_started'],[74,D,'auth_completed'],[75,D,'job_saved_success'],[76,D,'job_saved_failed']]) {
 await q(`insert into product_events(id,user_id,event_name,properties) values($1,$2,$3,'{"token":"fixture","email":"fixture@example.test"}')`,[e(i),user,eventName]);
 await q('select carvio_collect_growth_accounts($1,$2,$3,true)',[key,user,[e(i)]]);
}
assert.equal((await r()).weeklyMeaningfullyActiveJobSeekers,beforeObserved);
const observed=await dailyFunnel();
assert.deepEqual(observed.phase1Observed.save_clicked,{guestBrowsers:1,accounts:0});
assert.deepEqual(observed.phase1Observed.auth_started,{guestBrowsers:0,accounts:1});
assert.deepEqual(observed.phase1Unavailable,{searchLatency:null,matchedProgressions:null,authCompleted:null,jobSavedSuccess:null,jobSavedFailed:null});
assert.equal((await q(`select count(*)::int n from carvio_telemetry.growth_accounts where event_name in ('auth_completed','job_saved_success','job_saved_failed')`))[0].n,0);
assert.equal((await q(`select count(*)::int n from carvio_telemetry.events where id=$1`,[e(70)]))[0].n,1);
// Phase 2 uses the same RPCs, key, QA exclusions and idempotent event IDs as Phase 1.
const stage = (i,eventName,more={})=>({id:e(i),eventName,...more});
const receipt=stage(80,'phase2_whatsapp_channel_clicked',{sourceType:'linkedin',method:'email_link',elapsedSeconds:3});
await assert.rejects(() => f(legacyKey,false,[receipt]));
await assert.rejects(() => f(key,true,[stage(81,'phase2_job_radar_opt_in_success')]));
await assert.rejects(() => f(key,true,[stage(82,'phase2_whatsapp_joined')]));
await f(key,true,[receipt]); await f(key,true,[receipt,stage(83,'phase2_whatsapp_channel_clicked')]);
assert.deepEqual(await q(`select method,source_type,elapsed_seconds from carvio_telemetry.events where id=$1`,[e(80)]),[{method:null,source_type:null,elapsed_seconds:null}]);
for(const [i,owner,name] of [[84,D,'phase2_job_radar_opt_in_success'],[85,B,'phase2_job_radar_opt_in_success'],[86,C,'phase2_job_radar_opt_in_success'],[87,D,'phase2_whatsapp_channel_clicked'],[88,viewOnly,'phase2_contextual_tool_opened'],[89,viewOnly,'phase2_tool_started']]){
  await q(`insert into product_events(id,user_id,event_name,properties) values($1,$2,$3,'{"token":"private","channel":"email"}')`,[e(i),owner,name]);
  await q('select carvio_collect_growth_accounts($1,$2,$3,true)',[key,owner,[e(i),e(i)]]);
  await q('select carvio_collect_growth_accounts($1,$2,$3,false)',[legacyKey,owner,[e(i)]]);
}
assert.equal((await dailyFunnel()).phase2Observed,null);
await db.exec(`update carvio_telemetry.growth_coverage set phase2_observed_starts_at=now()-interval '2 days',
 phase2_verified_stages=array['whatsapp_channel_clicked:guest','job_radar_opt_in_success:account','job_radar_opt_in_failed:account','radar_link_acknowledgment:account'] where is_test`);
const phase2 = await dailyFunnel();
assert.deepEqual(phase2.phase2Observed.whatsapp_channel_clicked,{guestBrowsers:1,accounts:null});
assert.deepEqual(phase2.phase2Observed.job_radar_opt_in_success,{guestBrowsers:null,accounts:1});
assert.deepEqual(phase2.phase2Observed.job_radar_opt_in_failed,{guestBrowsers:null,accounts:0});
assert.deepEqual(phase2.phase2Observed.contextual_tool_opened,{guestBrowsers:null,accounts:null});
assert.equal(phase2.phase2RadarLinkAcknowledgmentAccounts,1);
assert.equal(phase2.phase2Unavailable.actualRadarWorkspaceReturns,null);
assert.equal(phase2.phase2Unavailable.whatsappJoins,null);
assert.equal((await r()).weeklyMeaningfullyActiveJobSeekers,beforeObserved);
assert.deepEqual(await q(`select channel, is_test from carvio_telemetry.growth_accounts where event_id=$1`,[e(84)]),[{channel:null,is_test:true}]);
assert.equal((await q(`select count(*)::int n from carvio_telemetry.growth_accounts where not is_test and event_name like 'phase2_%'`))[0].n,0);
assert.equal((await q(`select count(*)::int n from carvio_telemetry.events where id=$1`,[e(80)]))[0].n,1);
assert.equal((await q(`select count(*)::int n from carvio_telemetry.growth_accounts where event_id in ($1,$2)`,[e(85),e(86)]))[0].n,0);
console.log('Phase 2 integration passed: exact Preview key, cohorts, privacy, retry dedup, per-audience coverage, internal-account exclusions and unmeasurable outcomes.');
await db.close();
