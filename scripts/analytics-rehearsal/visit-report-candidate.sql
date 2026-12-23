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
