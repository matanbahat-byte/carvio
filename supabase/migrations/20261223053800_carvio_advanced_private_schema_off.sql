-- Parity capture: ledger version 20261223053800 (carvio_advanced_private_schema_off)
--
-- This version exists in the hosted project's supabase_migrations ledger but had no file
-- in supabase/migrations, so the schema could not be rebuilt from the repository. The
-- statements below are the exact text the ledger records for this version; nothing was
-- re-derived or re-applied to the hosted database.
--
-- created_by in the ledger: None
--
-- Guarded: when the ledger already records this version the block returns without
-- running anything, so applying this file to an already-migrated database is a no-op.

do $parity$
begin
  if exists (select 1 from supabase_migrations.schema_migrations where version = '20261223053800') then
    raise notice 'parity 20261223053800: already recorded in schema_migrations, nothing to do';
    return;
  end if;
  execute $captured$-- Disposable rehearsal only. Not in supabase/migrations; do not install in a hosted project.
-- Extend the existing carvio_telemetry boundary. No new client endpoint, external grant or activation.
create table carvio_telemetry.advanced_coverage (
  report_day date not null,
  stream text not null check (stream in ('entry','search','funnel','active_time','email','signup','search_job_open','search_job_save','search_employer_click','search_revision','search_signup_complete','search_alert_join')),
  is_test boolean not null,
  recorded_at timestamptz not null default now(),
  primary key (report_day,stream,is_test)
);

-- IDs are permanent. Add only; do not reassign IDs or infer this mapping from row order.
create table carvio_telemetry.advanced_search_roles (
  role_key smallint primary key,
  canonical_role text not null unique,
  family text not null,
  unique(role_key,family)
);
insert into carvio_telemetry.advanced_search_roles (role_key,canonical_role,family) values
 (1,'software engineer','software_development'),
 (2,'backend developer','software_development'),
 (3,'frontend developer','software_development'),
 (4,'full stack developer','software_development'),
 (5,'qa engineer','software_development'),
 (6,'product manager','product_management'),
 (7,'product owner','product_management'),
 (8,'data analyst','data_ai'),
 (9,'data scientist','data_ai'),
 (10,'machine learning engineer','data_ai'),
 (11,'data engineer','data_ai'),
 (12,'financial analyst','finance'),
 (13,'accountant','finance'),
 (14,'bookkeeper','finance'),
 (15,'hr business partner','hr_recruitment'),
 (16,'recruiter','hr_recruitment'),
 (17,'hr director','hr_recruitment'),
 (18,'supply chain manager','supply_chain_logistics'),
 (19,'procurement specialist','supply_chain_logistics'),
 (20,'operations manager','operations'),
 (21,'project manager','operations'),
 (22,'marketing manager','marketing'),
 (23,'digital marketer','marketing'),
 (24,'account executive','sales'),
 (25,'sales manager','sales'),
 (26,'customer success manager','customer_success'),
 (27,'customer support specialist','customer_success'),
 (28,'security engineer','cybersecurity'),
 (29,'security analyst','cybersecurity'),
 (30,'hardware engineer','engineering_hardware'),
 (31,'mechanical engineer','engineering_hardware'),
 (32,'electrical engineer','engineering_hardware'),
 (33,'office manager','administration'),
 (34,'administrative assistant','administration'),
 (35,'legal counsel','legal'),
 (36,'student role','students_entry_level'),
 (37,'internship','students_entry_level'),
 (38,'entry level role','students_entry_level'),
 (39,'chief executive officer','executive_management'),
 (40,'chief operating officer','executive_management'),
 (41,'general manager','executive_management');
alter table carvio_telemetry.advanced_search_roles enable row level security;
revoke all on carvio_telemetry.advanced_search_roles from public, anon, authenticated, service_role;

-- One metadata row per search attempt, written only by a future approved extension of the
-- existing collector in the same transaction as its canonical submission. Retry uses the
-- same two IDs. No role/location free text, external referrer, IP, email, or auth ID.
create table carvio_telemetry.advanced_search_facts (
  search_id uuid primary key,
  event_id uuid not null unique,
  proof_nonce uuid unique,
  actor_key bytea not null check (length(actor_key)=32),
  actor_type text check(actor_type in ('guest','account')),
  reported_at timestamptz not null default now(),
  report_day date generated always as ((reported_at at time zone 'Asia/Jerusalem')::date) stored,
  is_test boolean not null,
  visitor_country text check (visitor_country ~ '^[A-Z]{2}$' and visitor_country not in ('XX','ZZ')),
  search_country text check (search_country ~ '^[A-Z]{2}$' and search_country not in ('XX','ZZ')),
  region text check (region is null or (search_country is not distinct from 'IL' and region in ('tel_aviv','jerusalem','haifa','herzliya','ramat_gan','netanya','beer_sheva','rishon_lezion','rehovot','kfar_saba'))),
  country_selection text check (country_selection in ('explicit','default','restored')),
  role_key smallint,
  family text not null check (family in ('software_development','product_management','data_ai','finance','hr_recruitment','supply_chain_logistics','operations','marketing','sales','customer_success','cybersecurity','engineering_hardware','administration','legal','students_entry_level','executive_management','other')),
  seniority text check (seniority in ('student','intern','entry','junior','mid','senior','lead','manager','director','executive')),
  work_model text check (work_model in ('remote','hybrid','on_site')),
  employment_type text check (employment_type in ('full_time','part_time','contract','temporary','internship')),
  industry text check (industry in ('software','healthcare','retail','education','finance','manufacturing','cybersecurity')),
  seniority_filter text check (seniority_filter in ('entry','associate','mid_senior','director','executive')),
  date_filter text check (date_filter in ('24h','7d','30d','any')),
  radius_km int check (radius_km in (5,10,25,50,100)),
  has_skill_requirements boolean,
  has_exclusions boolean,
  query_language text not null check (query_language in ('he','en','mixed','unknown')),
  result_state text not null check (result_state in ('indexed','failed','external_unknown','unobserved')),
  total_count int,
  shown_count int,
  direct_count int,
  related_count int generated always as (total_count - direct_count) stored,
  company_count int,
  elapsed_ms int check (elapsed_ms between 0 and 600000),
  unique(search_id,actor_key,is_test),
  foreign key (role_key,family) references carvio_telemetry.advanced_search_roles(role_key,family),
  check ((role_key is null and family='other' and seniority is null) or (role_key is not null and family<>'other')),
  check (country_selection is null or search_country is not null),
  check ((result_state='indexed' and total_count is not null and direct_count is not null and company_count is not null
      and total_count between 0 and 1000000 and (shown_count is null or shown_count between 0 and total_count) and direct_count between 0 and total_count
      and company_count between (case when total_count>0 then 1 else 0 end) and total_count)
      or (result_state<>'indexed' and total_count is null and shown_count is null and direct_count is null and company_count is null))
);

create index advanced_search_facts_report on carvio_telemetry.advanced_search_facts (report_day,search_country,role_key) where not is_test;
alter table carvio_telemetry.advanced_coverage enable row level security;
alter table carvio_telemetry.advanced_search_facts enable row level security;
revoke all on carvio_telemetry.advanced_coverage, carvio_telemetry.advanced_search_facts from public, anon, authenticated, service_role;

create view carvio_telemetry.search_country_analytics as
select f.report_day,f.visitor_country,f.search_country,f.country_selection,
 count(*) as searches,count(distinct f.actor_key) as unique_searchers,
 count(*) filter(where f.result_state='indexed') as index_observations,
 count(*) filter(where f.result_state='indexed' and f.total_count=0) as indexed_zero_matches,
 count(*) filter(where f.result_state='external_unknown') as external_count_unknown,
 count(*) filter(where f.result_state='failed') as technical_failures,
 count(*) filter(where f.result_state='unobserved') as unresolved_outcomes
from carvio_telemetry.advanced_search_facts f
join carvio_telemetry.advanced_coverage c on c.report_day=f.report_day and c.stream='search' and not c.is_test
where not f.is_test
group by f.report_day,f.visitor_country,f.search_country,f.country_selection;

create view carvio_telemetry.search_role_analytics as
select f.report_day,r.canonical_role,f.family,f.seniority,f.query_language,
 count(*) as searches,count(distinct f.actor_key) as unique_searchers,
 count(*) filter(where f.result_state='indexed') as index_observations,
 avg(f.total_count) as avg_index_total,avg(f.shown_count) as avg_index_shown,
 avg(f.direct_count) as avg_index_direct,avg(f.related_count) as avg_index_related,
 avg(f.company_count) as avg_index_companies,
 percentile_cont(0.5) within group(order by f.elapsed_ms) as median_result_processing_ms
from carvio_telemetry.advanced_search_facts f
join carvio_telemetry.advanced_coverage c on c.report_day=f.report_day and c.stream='search' and not c.is_test
left join carvio_telemetry.advanced_search_roles r using (role_key)
where not f.is_test
group by f.report_day,r.canonical_role,f.family,f.seniority,f.query_language;

create view carvio_telemetry.search_demand_gaps as
with actor_group as (
 select f.report_day,r.canonical_role,f.family,f.seniority,f.search_country,f.region, f.actor_key,
 count(*) as observed_searches,
 count(*) filter(where f.direct_count=0) as critical_searches,
 count(*) filter(where f.direct_count between 1 and 3) as low_searches,
 count(*) filter(where f.direct_count between 4 and 10) as medium_searches,
 count(*) filter(where f.direct_count between 11 and 30) as good_searches,
 count(*) filter(where f.direct_count>=31) as high_searches,
 max(case when f.direct_count=0 then 2 when f.direct_count between 1 and 3 then 1 else 0 end) as severity
 from carvio_telemetry.advanced_search_facts f
 join carvio_telemetry.advanced_coverage c on c.report_day=f.report_day and c.stream='search' and not c.is_test
 join carvio_telemetry.advanced_search_roles r using (role_key)
 where not f.is_test and f.result_state='indexed' and f.role_key is not null and f.search_country is not null
 group by f.report_day,r.canonical_role,f.family,f.seniority,f.search_country,f.region,f.actor_key
)
select report_day,canonical_role,family,seniority,search_country,region,
 sum(observed_searches)::bigint as observed_searches,count(*) as unique_searchers,
 count(*) filter(where severity>0) as unmet_searchers,
 sum(critical_searches)::bigint as critical_searches,sum(low_searches)::bigint as low_searches,
 sum(medium_searches)::bigint as medium_searches,sum(good_searches)::bigint as good_searches,sum(high_searches)::bigint as high_searches,
 sum(severity) as priority_score
from actor_group
group by report_day,canonical_role,family,seniority,search_country,region
having max(severity)>0;

revoke all on carvio_telemetry.search_country_analytics,carvio_telemetry.search_role_analytics,carvio_telemetry.search_demand_gaps from public, anon, authenticated, service_role;

-- No dependency on auth.users yet. A later approved phase replaces this typed empty source.
CREATE VIEW carvio_telemetry.registration_daily_counts AS
 SELECT NULL::date AS report_day,NULL::bigint AS completed_signups WHERE false;
REVOKE ALL ON carvio_telemetry.registration_daily_counts FROM public,anon,authenticated,service_role;

-- Disposable rehearsal only; apply after search-report-candidate.sql in an isolated DB.
-- Fixed IDs are append-only. Raw, user-entered UTM parameters never enter this table.
create table carvio_telemetry.advanced_campaign_labels (
 campaign_key smallint primary key,
 tagged_source text not null, tagged_medium text not null, tagged_campaign text not null, tagged_content text not null,
 unique(tagged_source,tagged_medium,tagged_campaign,tagged_content)
);
insert into carvio_telemetry.advanced_campaign_labels(campaign_key,tagged_source,tagged_medium,tagged_campaign,tagged_content) values
 (1,'linkedin','organic_social','carvio_p0','comment'),
 (2,'linkedin','organic_social','carvio_p0','post'),
 (3,'whatsapp','messaging','carvio_p0','channel'),
 (4,'whatsapp','messaging','carvio_p0','group'),
 (5,'facebook','organic_social','carvio_p0',''),
 (6,'instagram','organic_social','carvio_p0',''),
 (7,'email','email','carvio_p0',''),
 (8,'linkedin','organic_social','job_search_reset','launch'),
 (9,'facebook','organic_social','job_search_reset','launch'),
 (10,'community','referral','job_search_reset','partner'),
 (11,'linkedin','company_page','profile',''),
 (12,'linkedin','organic_social','7min_reset','carousel');
alter table carvio_telemetry.advanced_campaign_labels enable row level security;
revoke all on carvio_telemetry.advanced_campaign_labels from public,anon,authenticated,service_role;

-- A visit fact enriches the existing canonical event, not a second visit counter.
create table carvio_telemetry.advanced_visit_facts (
  event_id uuid primary key,
  session_id uuid not null unique,
  actor_key bytea not null check(length(actor_key)=32),
  actor_type text not null check(actor_type in ('guest','account')),
  seen_at timestamptz not null,
  report_day date generated always as ((seen_at at time zone 'Asia/Jerusalem')::date) stored,
  first_eligible_visit boolean,
  visitor_country text check(visitor_country ~ '^[A-Z]{2}$' and visitor_country not in ('XX','ZZ')),
  browser_language text check(browser_language in ('he','en','ar','ru','es','fr','de','pt','hi','zh','ja','ko','uk','it','other')),
  device text check(device in ('mobile','desktop','tablet','unknown')),
  acquisition_source text check(acquisition_source in ('linkedin','whatsapp','facebook','instagram','google','email','referral','direct','unknown')),
  landing text check(landing in ('home','workspace','find','jobs','other')),
  attribution_confidence text check(attribution_confidence in ('tagged','referrer','inferred','none')),
  campaign_key smallint references carvio_telemetry.advanced_campaign_labels(campaign_key),
  active_seconds int check(active_seconds between 0 and 86400),
  is_test boolean not null
);
create index advanced_visit_report on carvio_telemetry.advanced_visit_facts(report_day,actor_type,actor_key) where not is_test;
create unique index advanced_visit_first_actor on carvio_telemetry.advanced_visit_facts(actor_type,actor_key,is_test) where first_eligible_visit;
alter table carvio_telemetry.advanced_visit_facts enable row level security;
revoke all on carvio_telemetry.advanced_visit_facts from public,anon,authenticated,service_role;

create view carvio_telemetry.daily_traffic_summary as
select f.report_day,f.visitor_country,f.actor_type,f.acquisition_source,f.device,f.browser_language,f.landing,
 l.tagged_source,l.tagged_medium,l.tagged_campaign,nullif(l.tagged_content,'') as tagged_content,
 count(*) as visits,count(distinct f.actor_key) as unique_visitors,
 count(distinct f.actor_key) filter(where f.first_eligible_visit) as first_visit_visitors,
 count(*) filter(where f.first_eligible_visit is null) as unclassified_visits
from carvio_telemetry.advanced_visit_facts f
join carvio_telemetry.advanced_coverage c on c.report_day=f.report_day and c.stream='entry' and not c.is_test
left join carvio_telemetry.advanced_campaign_labels l using(campaign_key)
where not f.is_test
group by f.report_day,f.visitor_country,f.actor_type,f.acquisition_source,f.device,f.browser_language,f.landing,
 l.tagged_source,l.tagged_medium,l.tagged_campaign,l.tagged_content;

-- Read day-level dates from verified coverage, never a fabricated calendar of zeros.
-- Distinct across each rolling window; separate account and guest segments without identity inference.
create view carvio_telemetry.user_retention_metrics as
with types as (select unnest(array['guest','account']) as actor_type),
 days as (select report_day from carvio_telemetry.advanced_coverage where stream='entry' and not is_test),
 observed as (
  select v.report_day,v.actor_type,v.actor_key,count(*) as visits,
   bool_or(v.first_eligible_visit) as first_eligible_visit,
   sum(v.active_seconds) as active_seconds,bool_and(v.active_seconds is not null) as active_complete
  from carvio_telemetry.advanced_visit_facts v join days using(report_day)
  where not v.is_test group by v.report_day,v.actor_type,v.actor_key
 ),
 cohort as (
  select report_day,actor_type,actor_key from observed where first_eligible_visit
 ),
 anchors as (select d.report_day,t.actor_type from days d cross join types t)
select a.report_day,a.actor_type,
 (select count(*) from observed o where o.actor_type=a.actor_type and o.report_day=a.report_day) as dau,
 case when (select count(*) from days d where d.report_day between a.report_day-6 and a.report_day)=7 then
  (select count(distinct o.actor_key) from observed o where o.actor_type=a.actor_type and o.report_day between a.report_day-6 and a.report_day) end as wau,
 case when (select count(*) from days d where d.report_day between a.report_day-29 and a.report_day)=30 then
  (select count(distinct o.actor_key) from observed o where o.actor_type=a.actor_type and o.report_day between a.report_day-29 and a.report_day) end as mau,
 count(c.actor_key) as cohort_size,
 case when (select count(*) from days d where d.report_day between a.report_day and a.report_day+1)=2 then
  count(c.actor_key) filter(where exists(select 1 from observed o where o.actor_type=a.actor_type and o.actor_key=c.actor_key and o.report_day=a.report_day+1))::numeric/nullif(count(c.actor_key),0) end as d1,
 case when (select count(*) from days d where d.report_day between a.report_day and a.report_day+7)=8 then
  count(c.actor_key) filter(where exists(select 1 from observed o where o.actor_type=a.actor_type and o.actor_key=c.actor_key and o.report_day=a.report_day+7))::numeric/nullif(count(c.actor_key),0) end as d7,
 case when (select count(*) from days d where d.report_day between a.report_day and a.report_day+14)=15 then
  count(c.actor_key) filter(where exists(select 1 from observed o where o.actor_type=a.actor_type and o.actor_key=c.actor_key and o.report_day=a.report_day+14))::numeric/nullif(count(c.actor_key),0) end as d14,
 case when (select count(*) from days d where d.report_day between a.report_day and a.report_day+30)=31 then
  count(c.actor_key) filter(where exists(select 1 from observed o where o.actor_type=a.actor_type and o.actor_key=c.actor_key and o.report_day=a.report_day+30))::numeric/nullif(count(c.actor_key),0) end as d30,
 case when (select count(*) from days d where d.report_day between a.report_day and a.report_day+7)=8 then
  count(c.actor_key) filter(where exists(select 1 from observed o where o.actor_type=a.actor_type and o.actor_key=c.actor_key and o.report_day between a.report_day+1 and a.report_day+7))::numeric/nullif(count(c.actor_key),0) end as first_week_return_rate,
 (select avg(o.visits) from observed o where o.report_day=a.report_day and o.actor_type=a.actor_type) as mean_visits_per_actor,
 case when exists(select 1 from carvio_telemetry.advanced_coverage x where x.report_day=a.report_day and x.stream='active_time' and not x.is_test)
   and not exists(select 1 from observed o where o.report_day=a.report_day and o.actor_type=a.actor_type and not o.active_complete) then
  (select avg(o.active_seconds) from observed o where o.report_day=a.report_day and o.actor_type=a.actor_type) end as mean_active_seconds,
 case when exists(select 1 from carvio_telemetry.advanced_coverage x where x.report_day=a.report_day and x.stream='active_time' and not x.is_test)
   and not exists(select 1 from observed o where o.report_day=a.report_day and o.actor_type=a.actor_type and not o.active_complete) then
  (select percentile_cont(0.5) within group(order by o.active_seconds) from observed o where o.report_day=a.report_day and o.actor_type=a.actor_type) end as median_active_seconds
from anchors a left join cohort c using(report_day,actor_type)
group by a.report_day,a.actor_type;

revoke all on carvio_telemetry.daily_traffic_summary,carvio_telemetry.user_retention_metrics from public,anon,authenticated,service_role;

-- Disposable rehearsal only. No collectors, permissions or schedules are changed.
-- `event_id` must come from the authoritative existing transport, never a separate client counter.
create table carvio_telemetry.advanced_funnel_facts (
 event_id uuid primary key,
 actor_key bytea not null check(length(actor_key)=32),
 actor_type text not null check(actor_type in ('guest','account')),
 stage smallint not null check(stage between 2 and 11),
 occurred_at timestamptz not null,
 report_day date generated always as ((occurred_at at time zone 'Asia/Jerusalem')::date) stored,
 is_test boolean not null
);
create index advanced_funnel_fact_lookup on carvio_telemetry.advanced_funnel_facts(actor_type,actor_key,stage,occurred_at) where not is_test;
alter table carvio_telemetry.advanced_funnel_facts enable row level security;
revoke all on carvio_telemetry.advanced_funnel_facts from public,anon,authenticated,service_role;

-- Coverage is explicit per step/day. No stage marking for an alias, a client-only click,
-- or an unverified first-account signup. OFF or absent coverage never yields a zero.
create table carvio_telemetry.advanced_funnel_coverage (
 report_day date not null,
 actor_type text not null check(actor_type in ('guest','account')),
 stage smallint not null check(stage between 1 and 11),
 primary key(report_day,actor_type,stage)
);
alter table carvio_telemetry.advanced_funnel_coverage enable row level security;
revoke all on carvio_telemetry.advanced_funnel_coverage from public,anon,authenticated,service_role;

create view carvio_telemetry.conversion_funnel as
with recursive stage_names(stage,name) as (values (1,'entry'),(2,'search_start'),(3,'search_submit'),(4,'results'),(5,'job_open'),(6,'job_save'),(7,'employer_click'),(8,'signup_start'),(9,'signup_complete'),(10,'alert_join'),(11,'return')),
 eligible_days as (select report_day from carvio_telemetry.advanced_coverage where stream='entry' and not is_test),
 population as (
  select v.report_day,v.actor_type,v.actor_key,min(v.seen_at) as first_at
  from carvio_telemetry.advanced_visit_facts v join eligible_days using(report_day)
  where not v.is_test and v.first_eligible_visit
  group by v.report_day,v.actor_type,v.actor_key
 ),
 cohorts as (
  select e.report_day,t.actor_type,s.stage,s.name,
   not exists(select 1 from generate_series(1,s.stage) predecessor(stage) where (
    select count(*) from carvio_telemetry.advanced_funnel_coverage c
    where c.actor_type=t.actor_type and c.stage=predecessor.stage and c.report_day between e.report_day and e.report_day+(case when predecessor.stage=1 then 0 else 7 end)
   )<>(case when predecessor.stage=1 then 1 else 8 end)) as covered
  from eligible_days e cross join (values('guest'),('account')) t(actor_type) cross join stage_names s
 ),
 paths as (
  select p.report_day,p.actor_type,p.actor_key,1 as stage,p.first_at as at
  from population p join cohorts c on c.report_day=p.report_day and c.actor_type=p.actor_type and c.stage=1 and c.covered
  union all
  select p.report_day,p.actor_type,p.actor_key,p.stage+1,n.at
  from paths p join cohorts c on c.report_day=p.report_day and c.actor_type=p.actor_type and c.stage=p.stage+1 and c.covered
  cross join lateral (
   select min(f.occurred_at) as at from carvio_telemetry.advanced_funnel_facts f
   where f.actor_type=p.actor_type and f.actor_key=p.actor_key and f.stage=p.stage+1 and not f.is_test
   and f.occurred_at>=p.at and (f.stage<>11 or f.report_day>p.report_day) and f.report_day between p.report_day and p.report_day+7
  ) n where n.at is not null
 ),
 counts as (
  select c.report_day,c.actor_type,c.stage,c.name,c.covered,case when c.covered then count(p.actor_key) end as reached
  from cohorts c left join paths p using(report_day,actor_type,stage)
  group by c.report_day,c.actor_type,c.stage,c.name,c.covered
 ),
 transitions as (
  select counts.*,reached::numeric/nullif(lag(reached) over(partition by report_day,actor_type order by stage),0) as conversion_rate from counts
 )
select transitions.*,1-conversion_rate as abandonment_rate from transitions;

-- Do not create an email dispatch stream. This boundary accepts only an aggregate from
-- verified existing Radar telemetry, independently marking unknown buckets NULL.
create table carvio_telemetry.advanced_email_daily_aggregate (
 report_day date primary key,
 observation_at timestamptz not null,
 source text not null check(source='existing_radar_aggregate'),
 consent_joined int check(consent_joined>=0),
 sent int check(sent>=0),
 failed int check(failed>=0),
 skipped int check(skipped>=0)
);
alter table carvio_telemetry.advanced_email_daily_aggregate enable row level security;
revoke all on carvio_telemetry.advanced_email_daily_aggregate from public,anon,authenticated,service_role;
create view carvio_telemetry.email_subscription_metrics as
select c.report_day,a.observation_at,a.source,a.consent_joined,a.sent,a.failed,a.skipped
from carvio_telemetry.advanced_coverage c
left join carvio_telemetry.advanced_email_daily_aggregate a using(report_day)
where c.stream='email' and not c.is_test;

revoke all on carvio_telemetry.conversion_funnel,carvio_telemetry.email_subscription_metrics from public,anon,authenticated,service_role;

create view carvio_telemetry.daily_growth_summary as
select days.report_day,
 exists(select 1 from carvio_telemetry.advanced_coverage c where c.report_day=days.report_day and c.stream='entry' and not c.is_test) as entry_verified,
 case when exists(select 1 from carvio_telemetry.advanced_coverage c where c.report_day=days.report_day and c.stream='search' and not c.is_test) then
  (select count(*) from carvio_telemetry.advanced_search_facts f where f.report_day=days.report_day and not f.is_test) end as searches,
 (select u.dau from carvio_telemetry.user_retention_metrics u where u.report_day=days.report_day and u.actor_type='guest') as guest_dau,
 (select u.dau from carvio_telemetry.user_retention_metrics u where u.report_day=days.report_day and u.actor_type='account') as account_dau,
 (select r.completed_signups from carvio_telemetry.registration_daily_counts r where r.report_day=days.report_day) as completed_signups,
 (select m.consent_joined::bigint from carvio_telemetry.email_subscription_metrics m where m.report_day=days.report_day) as new_alert_subscribers
from (select distinct report_day from carvio_telemetry.advanced_coverage where not is_test) days;

revoke all on carvio_telemetry.daily_growth_summary from public,anon,authenticated,service_role;

-- Disposable rehearsal only. Per-search interactions never derive from provider search
-- links. The canonical server-side success source is responsible for attaching the same
-- event ID; this extension cannot be written by an app or connector role.
create table carvio_telemetry.advanced_search_actions (
 event_id uuid primary key,
 search_id uuid not null,
 actor_key bytea not null,
 is_test boolean not null,
 action text not null check(action in ('job_open','job_save','employer_click','revision','signup_complete','alert_join')),
 occurred_at timestamptz not null,
 -- A job label is needed only for distinct job opens/saves. It is not a URL or listing ID.
 target_key bytea check((action in ('job_open','job_save') and target_key is not null and length(target_key)=32)
   or (action not in ('job_open','job_save') and target_key is null)),
 foreign key(search_id,actor_key,is_test) references carvio_telemetry.advanced_search_facts(search_id,actor_key,is_test) on delete cascade
);
create index advanced_search_actions_search on carvio_telemetry.advanced_search_actions(search_id,occurred_at);
alter table carvio_telemetry.advanced_search_actions enable row level security;
revoke all on carvio_telemetry.advanced_search_actions from public,anon,authenticated,service_role;

-- Owner-only rehearsal. Do not expose this per-attempt result to agents, users or the ChatGPT connector.
-- Seven-day follow-through: a count is available only if every day for that action was verified.
create view carvio_telemetry.advanced_search_performance as
with action_types(action,stream) as (values
 ('job_open','search_job_open'),('job_save','search_job_save'),('employer_click','search_employer_click'),
 ('revision','search_revision'),('signup_complete','search_signup_complete'),('alert_join','search_alert_join')
), observed as (
 select f.search_id,t.action,
  case when (
   select count(*) from carvio_telemetry.advanced_coverage c
   where c.stream=t.stream and not c.is_test and c.report_day between f.report_day and f.report_day+7
  )=8 then (case when t.action in ('job_open','job_save') then count(distinct a.target_key) else count(a.event_id) end) end as actions
 from carvio_telemetry.advanced_search_facts f
 join carvio_telemetry.advanced_coverage c on c.report_day=f.report_day and c.stream='search' and not c.is_test
 cross join action_types t
 left join carvio_telemetry.advanced_search_actions a on a.search_id=f.search_id and a.action=t.action
   and a.occurred_at>=f.reported_at and (a.occurred_at at time zone 'Asia/Jerusalem')::date<=f.report_day+7
 where not f.is_test
 group by f.search_id,f.report_day,t.action,t.stream
)
select f.search_id,f.report_day,f.result_state,f.total_count,f.shown_count,f.direct_count,f.related_count,f.company_count,f.elapsed_ms,
  max(o.actions) filter(where o.action='job_open') as jobs_opened,
  max(o.actions) filter(where o.action='job_save') as jobs_saved,
  max(o.actions) filter(where o.action='employer_click') as employer_clicks,
  max(o.actions) filter(where o.action='revision')>0 as revised_search,
  max(o.actions) filter(where o.action='signup_complete')>0 as completed_signup,
  max(o.actions) filter(where o.action='alert_join')>0 as joined_alerts
from carvio_telemetry.advanced_search_facts f join observed o using(search_id)
group by f.search_id;

revoke all on carvio_telemetry.advanced_search_performance from public,anon,authenticated,service_role;

-- Local rehearsal: extend the existing country collector calls; no new public POST/RPC.
-- Both tiers are OFF until a separate approved activation. Existing calls without an
-- advanced object keep their exact old path and never write advanced rows.
create table carvio_telemetry.advanced_search_runtime (
 singleton boolean primary key default true check(singleton),
 live_enabled boolean not null default false,
 test_enabled boolean not null default false,
 live_from timestamptz check(not live_enabled or live_from is not null),
 test_from timestamptz check(not test_enabled or test_from is not null)
);
insert into carvio_telemetry.advanced_search_runtime(singleton) values(true);
alter table carvio_telemetry.advanced_search_runtime enable row level security;
revoke all on carvio_telemetry.advanced_search_runtime from public,anon,authenticated,service_role;$captured$;
end
$parity$;
