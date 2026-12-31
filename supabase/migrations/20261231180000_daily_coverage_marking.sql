-- P0.6: mark a completed day as covered, but only for streams that actually have a fact source.
--
-- The reporting views in carvio_telemetry (daily_traffic_summary, conversion_funnel,
-- user_retention_metrics, daily_growth_summary, search_role_analytics and the rest) are views, not
-- tables, and they only emit a day that appears in carvio_telemetry.advanced_coverage. Today that
-- table holds 29 Dec only, marked by hand, so 30 Dec produces no rows anywhere even though its
-- facts are all there. Nothing was lost; a day is simply unmarked.
--
-- This function marks a day for the three streams that have a real fact table behind them:
--   entry  <- advanced_visit_facts
--   search <- advanced_search_facts
--   funnel <- advanced_funnel_facts
-- A stream is marked only when that day has at least one fact row for it, so a stream without a
-- source can never be marked as covered, and a day with no facts is never marked at all.
--
-- It is idempotent (the primary key is report_day + stream + is_test) and it refuses the current
-- day: a partial day is not covered.
--
-- NOTHING SCHEDULES THIS. Creating the cron entry is a separate, approved step:
--   select cron.schedule('carvio-coverage-mark', '20 0 * * *',
--     $cron$select carvio_telemetry.mark_daily_coverage((now() at time zone 'Asia/Jerusalem')::date - 1)$cron$);
-- and the 30 Dec backfill is one call after approval:
--   select carvio_telemetry.mark_daily_coverage(date '2026-12-30');

create or replace function carvio_telemetry.mark_daily_coverage(p_day date, p_is_test boolean default false)
returns table(stream_name text, rows_found bigint, was_marked boolean)
language plpgsql
security definer
set search_path to ''
as $coverage$
begin
  if p_day is null or p_day >= (now() at time zone 'Asia/Jerusalem')::date then
    raise invalid_parameter_value using message = 'Only a completed day can be marked';
  end if;
  return query
  with sources(stream, fact_rows) as (
    select 'entry', count(*) from carvio_telemetry.advanced_visit_facts
      where report_day = p_day and is_test = p_is_test
    union all
    select 'search', count(*) from carvio_telemetry.advanced_search_facts
      where report_day = p_day and is_test = p_is_test
    union all
    select 'funnel', count(*) from carvio_telemetry.advanced_funnel_facts
      where report_day = p_day and is_test = p_is_test
  ), inserted as (
    insert into carvio_telemetry.advanced_coverage(report_day, stream, is_test, recorded_at)
    select p_day, s.stream, p_is_test, now() from sources s where s.fact_rows > 0
    on conflict (report_day, stream, is_test) do nothing
    returning advanced_coverage.stream
  )
  select s.stream, s.fact_rows, exists(select 1 from inserted i where i.stream = s.stream)
  from sources s order by s.stream;
end;
$coverage$;

revoke all on function carvio_telemetry.mark_daily_coverage(date, boolean) from public, anon, authenticated;
grant execute on function carvio_telemetry.mark_daily_coverage(date, boolean) to service_role;
