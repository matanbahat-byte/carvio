-- P0.6: the CARVIO daily report, as one read-only query.
--
-- Four windows, Israel time: today (so far), yesterday, the last seven complete days, and the
-- seven days before those. Read-only: no view, no table, no function. Run it as the service role.
--
--   psql "$DATABASE_URL" -f supabase/reports/p0_daily_report.sql
--
-- Anything the data cannot support is reported as a count of zero with its coverage note in
-- docs/p0-baseline-dec31.md, never as a real zero.

with ev as (
  select (created_at at time zone 'Asia/Jerusalem')::date as d, event_name, visitor_id
  from carvio_telemetry.events
  where created_at >= (current_date - 14)::timestamp at time zone 'Asia/Jerusalem'
),
ev_metric as (
  select event_name, count(distinct visitor_id) filter (where d = current_date) today,
    count(distinct visitor_id) filter (where d = current_date - 1) yesterday,
    count(distinct visitor_id) filter (where d between current_date - 7 and current_date - 1) last7,
    count(distinct visitor_id) filter (where d between current_date - 14 and current_date - 8) prev7
  from ev group by event_name
),
pe as (
  select (created_at at time zone 'Asia/Jerusalem')::date as d, event_name, user_id
  from public.product_events
  where created_at >= (current_date - 14)::timestamp at time zone 'Asia/Jerusalem'
),
pe_metric as (
  select event_name, count(distinct user_id) filter (where d = current_date) today,
    count(distinct user_id) filter (where d = current_date - 1) yesterday,
    count(distinct user_id) filter (where d between current_date - 7 and current_date - 1) last7,
    count(distinct user_id) filter (where d between current_date - 14 and current_date - 8) prev7
  from pe group by event_name
),
sf as (
  select report_day as d, actor_key, total_count, direct_count, related_count
  from carvio_telemetry.advanced_search_facts
  where report_day >= current_date - 14
),
sf_metric as (
  select 'searches' as metric, count(*) filter (where d = current_date) today,
    count(*) filter (where d = current_date - 1) yesterday,
    count(*) filter (where d between current_date - 7 and current_date - 1) last7,
    count(*) filter (where d between current_date - 14 and current_date - 8) prev7 from sf
  union all
  select 'searchers', count(distinct actor_key) filter (where d = current_date),
    count(distinct actor_key) filter (where d = current_date - 1),
    count(distinct actor_key) filter (where d between current_date - 7 and current_date - 1),
    count(distinct actor_key) filter (where d between current_date - 14 and current_date - 8) from sf
  union all
  select 'searches_zero_results', count(*) filter (where d = current_date and total_count = 0),
    count(*) filter (where d = current_date - 1 and total_count = 0),
    count(*) filter (where d between current_date - 7 and current_date - 1 and total_count = 0),
    count(*) filter (where d between current_date - 14 and current_date - 8 and total_count = 0) from sf
  union all
  select 'searches_with_direct', count(*) filter (where d = current_date and direct_count > 0),
    count(*) filter (where d = current_date - 1 and direct_count > 0),
    count(*) filter (where d between current_date - 7 and current_date - 1 and direct_count > 0),
    count(*) filter (where d between current_date - 14 and current_date - 8 and direct_count > 0) from sf
  union all
  select 'searches_related_only', count(*) filter (where d = current_date and direct_count = 0 and related_count > 0),
    count(*) filter (where d = current_date - 1 and direct_count = 0 and related_count > 0),
    count(*) filter (where d between current_date - 7 and current_date - 1 and direct_count = 0 and related_count > 0),
    count(*) filter (where d between current_date - 14 and current_date - 8 and direct_count = 0 and related_count > 0) from sf
),
ff as (
  -- The two search steps are captured by the advanced path, not in `events`: the guest collector
  -- strips search_started and search_results_viewed before the legacy write and records them as
  -- stage 2 and stage 4 of advanced_funnel_facts. Counting them from `events` returns zero by
  -- design, which is why the daily report never showed a search-start or results number.
  select report_day as d, stage, actor_key
  from carvio_telemetry.advanced_funnel_facts
  where report_day >= current_date - 14 and not is_test and stage in (2, 4)
),
ff_metric as (
  select case stage when 2 then 'search_start' else 'results_viewed' end as metric,
    count(distinct actor_key) filter (where d = current_date) today,
    count(distinct actor_key) filter (where d = current_date - 1) yesterday,
    count(distinct actor_key) filter (where d between current_date - 7 and current_date - 1) last7,
    count(distinct actor_key) filter (where d between current_date - 14 and current_date - 8) prev7
  from ff group by stage
),
av as (
  -- Email verification is a fact in auth, not a client event: the confirmed timestamp is the
  -- moment the person clicked the link, so it is the honest source for the funnel's email stage.
  select (email_confirmed_at at time zone 'Asia/Jerusalem')::date as d
  from auth.users where email_confirmed_at is not null
),
av_metric as (
  select 'email_verified' as metric,
    count(*) filter (where d = current_date) today,
    count(*) filter (where d = current_date - 1) yesterday,
    count(*) filter (where d between current_date - 7 and current_date - 1) last7,
    count(*) filter (where d between current_date - 14 and current_date - 8) prev7
  from av
),
rs as (
  -- A Radar subscription is a consent row, not an event. enabled + consented_at is the moment the
  -- person agreed, which is what the funnel's subscription stage means.
  select (consented_at at time zone 'Asia/Jerusalem')::date as d
  from public.job_radar_preferences where consented_at is not null and enabled
),
rs_metric as (
  select 'radar_subscriptions' as metric,
    count(*) filter (where d = current_date) today,
    count(*) filter (where d = current_date - 1) yesterday,
    count(*) filter (where d between current_date - 7 and current_date - 1) last7,
    count(*) filter (where d between current_date - 14 and current_date - 8) prev7
  from rs
),
radar as (
  select 'radar_enabled_now' as metric,
    (select count(*) from public.job_radar_preferences where enabled) today,
    null::bigint yesterday, null::bigint last7, null::bigint prev7
),
rows as (
  select 'guest' section, event_name metric, today, yesterday, last7, prev7 from ev_metric
   where event_name in ('guest_visit','return_visit','search_submitted','job_opened','opportunity_saved',
     'first_meaningful_action','signup_cta_viewed','signup_cta_clicked','signup_started','signup_completed',
     'signed_visit','employer_site_opened','job_unsaved','signup_offer_dismissed','radar_offer_impression','radar_offer_clicked','employer_return_prompt_shown','employer_return_applied_self_reported','employer_return_not_yet','employer_return_saved')
  union all
  select 'account', event_name, today, yesterday, last7, prev7 from pe_metric
   where event_name in ('job_alert_offer_shown','job_alert_join_clicked','job_alert_consent_saved','opportunity_saved','application_created')
  union all
  select 'search', metric, today, yesterday, last7, prev7 from sf_metric
  union all
  select 'account', metric, today, yesterday, last7, prev7 from av_metric
  union all
  select 'radar', metric, today, yesterday, last7, prev7 from rs_metric
  union all
  select 'search', metric, today, yesterday, last7, prev7 from ff_metric
  union all
  select 'radar', metric, today, yesterday, last7, prev7 from radar
)
select section, metric, coalesce(today,0) as today, coalesce(yesterday,0) as yesterday,
       coalesce(last7,0) as last7, coalesce(prev7,0) as prev7
from rows
order by section, metric;
