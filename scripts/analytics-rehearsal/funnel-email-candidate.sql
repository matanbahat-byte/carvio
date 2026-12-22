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
