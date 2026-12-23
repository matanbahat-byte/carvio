-- Disposable admin reader rehearsal only. No connector privileges. Requires the existing
-- country gateway key check and server-side verified administrator, not a client read.
create function public.carvio_advanced_analytics_report(p_key text,p_from date,p_to date,p_test boolean)
returns jsonb language plpgsql stable security definer set search_path='' as $report$
declare
 day_count int;
 prev_from date;
 prev_to date;
 answer jsonb;
begin
 perform carvio_telemetry.require_country_gateway(p_key);
 if p_test is distinct from false or p_from is null or p_to is null or not isfinite(p_from) or not isfinite(p_to)
    or p_from<date '2000-01-01' or p_to>(current_timestamp at time zone 'Asia/Jerusalem')::date
    or p_from>p_to or p_to-p_from>=90 then
   raise invalid_parameter_value using message='Unsupported analytics range or partition';
 end if;
 day_count := 1+p_to-p_from;
 prev_from := p_from-day_count;
 prev_to := p_from-1;
 with coverage as (
  select stream,
   count(*) filter(where report_day between p_from and p_to)=day_count as complete_current,
   count(*) filter(where report_day between prev_from and prev_to)=day_count as complete_previous
  from carvio_telemetry.advanced_coverage where not is_test and report_day between prev_from and p_to
  group by stream
 ),
 visits as (
  select v.report_day,v.actor_type,v.actor_key,v.visitor_country,v.acquisition_source
  from carvio_telemetry.advanced_visit_facts v where not v.is_test and v.report_day between prev_from and p_to
 ),
 search as (
  select f.report_day,f.actor_key,f.visitor_country,f.search_country,f.region,f.role_key,f.seniority,f.result_state,f.total_count,f.direct_count
  from carvio_telemetry.advanced_search_facts f where not f.is_test and f.report_day between prev_from and p_to
 ),
 traffic as (
  select visitor_country,
    count(*) filter(where report_day between p_from and p_to and actor_type='guest') as guest_visits,
    count(*) filter(where report_day between p_from and p_to and actor_type='account') as account_visits,
    count(*) filter(where report_day between p_from and p_to) as current_visits,
    count(*) filter(where report_day between prev_from and prev_to) as previous_visits
  from visits group by visitor_country having count(*) filter(where report_day between p_from and p_to)>0
 ),
 geographies as (
  select visitor_country,search_country,count(*) as searches,count(distinct actor_key) as actors
  from search where report_day between p_from and p_to group by visitor_country,search_country order by searches desc,visitor_country,search_country limit 100
 ),
 roles as (
  select r.canonical_role,s.seniority,count(*) as searches,count(distinct s.actor_key) as actors
  from search s left join carvio_telemetry.advanced_search_roles r using(role_key) where s.report_day between p_from and p_to
  group by r.canonical_role,s.seniority order by searches desc,r.canonical_role,s.seniority limit 20
 ),
 actor_demand as (
  select r.canonical_role,s.seniority,s.search_country,s.region,s.actor_key,
   max(case when s.direct_count=0 then 2 when s.direct_count between 1 and 3 then 1 else 0 end) as severity
  from search s join carvio_telemetry.advanced_search_roles r using(role_key)
  where s.report_day between p_from and p_to and s.result_state='indexed' and s.search_country is not null
  group by r.canonical_role,s.seniority,s.search_country,s.region,s.actor_key
 ),
 priorities as (
  select canonical_role,seniority,search_country,region,count(*) filter(where severity>0) as unmet,sum(severity) as score
  from actor_demand group by canonical_role,seniority,search_country,region having max(severity)>0
  order by score desc,unmet desc,canonical_role,seniority,search_country,region limit 20
 ),
 states as (
  select count(*) filter(where result_state='indexed' and total_count>0) as indexed_nonempty,
   count(*) filter(where result_state='indexed' and total_count=0) as indexed_zero,
   count(*) filter(where result_state='failed') as failed,
   count(*) filter(where result_state='external_unknown') as external_unknown,
   count(*) filter(where result_state='unobserved') as unobserved
  from search where report_day between p_from and p_to
 ),
 sources as (
  select acquisition_source,count(*) filter(where report_day between p_from and p_to) as current_visits,
   count(*) filter(where report_day between prev_from and prev_to) as previous_visits
  from visits group by acquisition_source having count(*) filter(where report_day between p_from and p_to)>0
 ),
 funnel as (
  select actor_type,stage,name,bool_and(covered) as covered,
   case when count(*)=day_count and bool_and(covered) then sum(reached) end as reached
  from carvio_telemetry.conversion_funnel where report_day between p_from and p_to group by actor_type,stage,name
 ),
 retention as (
  select u.actor_type,
   max(u.dau) filter(where u.report_day=p_to) as dau,
   max(u.wau) filter(where u.report_day=p_to) as wau,
   max(u.mau) filter(where u.report_day=p_to) as mau,
   sum(u.d1*u.cohort_size)/nullif(sum(u.cohort_size) filter(where u.d1 is not null),0) as d1,
   sum(u.d7*u.cohort_size)/nullif(sum(u.cohort_size) filter(where u.d7 is not null),0) as d7,
   sum(u.d14*u.cohort_size)/nullif(sum(u.cohort_size) filter(where u.d14 is not null),0) as d14,
   sum(u.d30*u.cohort_size)/nullif(sum(u.cohort_size) filter(where u.d30 is not null),0) as d30,
   sum(u.first_week_return_rate*u.cohort_size)/nullif(sum(u.cohort_size) filter(where u.first_week_return_rate is not null),0) as first_week_return_rate,
   max(u.mean_active_seconds) filter(where u.report_day=p_to) as mean_active_seconds,
   max(u.median_active_seconds) filter(where u.report_day=p_to) as median_active_seconds
  from carvio_telemetry.user_retention_metrics u where u.report_day between p_from and p_to group by u.actor_type
 ),
 mail as (
  select case when count(consent_joined)=day_count then sum(consent_joined) end as consent_joined,
   case when count(sent)=day_count then sum(sent) end as sent,
   case when count(failed)=day_count then sum(failed) end as failed,
   case when count(skipped)=day_count then sum(skipped) end as skipped
  from carvio_telemetry.email_subscription_metrics where report_day between p_from and p_to
 )
 select jsonb_build_object(
  'current',jsonb_build_object(
   'guestActors',case when (select complete_current from coverage where stream='entry') then (select count(distinct actor_key) from visits where report_day between p_from and p_to and actor_type='guest') end,
   'accountActors',case when (select complete_current from coverage where stream='entry') then (select count(distinct actor_key) from visits where report_day between p_from and p_to and actor_type='account') end,
   'searches',case when (select complete_current from coverage where stream='search') then (select count(*) from search where report_day between p_from and p_to) end),
  'previous',jsonb_build_object(
   'guestActors',case when (select complete_previous from coverage where stream='entry') then (select count(distinct actor_key) from visits where report_day between prev_from and prev_to and actor_type='guest') end,
   'accountActors',case when (select complete_previous from coverage where stream='entry') then (select count(distinct actor_key) from visits where report_day between prev_from and prev_to and actor_type='account') end,
   'searches',case when (select complete_previous from coverage where stream='search') then (select count(*) from search where report_day between prev_from and prev_to) end),
  'verifiedThrough',(select max(g.report_day) from carvio_telemetry.daily_growth_summary g where g.report_day between p_from and p_to and g.entry_verified and g.searches is not null),
  'traffic',case when (select complete_current from coverage where stream='entry') then coalesce((select jsonb_agg(to_jsonb(t) || jsonb_build_object('previous_visits',case when (select complete_previous from coverage where stream='entry') then t.previous_visits end) order by t.current_visits desc,t.visitor_country) from traffic t),'[]'::jsonb) end,
  'sources',case when (select complete_current from coverage where stream='entry') then coalesce((select jsonb_agg(to_jsonb(t) || jsonb_build_object('previous_visits',case when (select complete_previous from coverage where stream='entry') then t.previous_visits end) order by t.current_visits desc,t.acquisition_source) from sources t),'[]'::jsonb) end,
  'countries',case when (select complete_current from coverage where stream='search') then coalesce((select jsonb_agg(to_jsonb(g) order by g.searches desc,g.visitor_country,g.search_country) from geographies g),'[]'::jsonb) end,
  'roles',case when (select complete_current from coverage where stream='search') then coalesce((select jsonb_agg(to_jsonb(r) order by r.searches desc,r.canonical_role,r.seniority) from roles r),'[]'::jsonb) end,
  'demand',case when (select complete_current from coverage where stream='search') then coalesce((select jsonb_agg(to_jsonb(p) order by p.score desc,p.unmet desc,p.canonical_role,p.seniority,p.search_country,p.region) from priorities p),'[]'::jsonb) end,
  'outcomes',case when (select complete_current from coverage where stream='search') then (select to_jsonb(s) from states s) end,
  'signupCompletions',case when
    (select count(*) from carvio_telemetry.registration_daily_counts where report_day between p_from and p_to)=day_count
    then (select sum(r.completed_signups) from carvio_telemetry.registration_daily_counts r where r.report_day between p_from and p_to) end,
  'funnel',case when (select complete_current from coverage where stream='entry') then (select jsonb_agg(to_jsonb(f) order by f.actor_type,f.stage) from funnel f) end,
  'retention',(select jsonb_agg(to_jsonb(r) order by r.actor_type) from retention r),
  'email',case when (select complete_current from coverage where stream='email') then (select to_jsonb(m) from mail m) end
 ) into answer;
 return answer;
end;
$report$;

revoke all on function public.carvio_advanced_analytics_report(text,date,date,boolean) from public,anon,authenticated,service_role;
grant execute on function public.carvio_advanced_analytics_report(text,date,date,boolean) to anon;
