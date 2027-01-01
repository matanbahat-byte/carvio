-- P0.6 follow-up: mark the search-funnel stages, so conversion_funnel can report them.
--
-- The steps are already captured. advanced_funnel_facts holds them in Production: stage 2
-- (search_start) 33 rows, stage 3 (search_submit) 41, stage 4 (results_viewed) 36, from 28 Dec
-- 20:29 to 31 Dec 14:16. They never reach carvio_telemetry.events: public.carvio_collect_guest_country
-- strips search_started and search_results_viewed out of the legacy batch on purpose and hands them
-- to capture_guest_advanced_metadata -> record_advanced_search_step. So a count over `events` shows
-- zero for those two names by design, and the daily report SQL, which reads only `events` and
-- product_events, never shows them either.
--
-- Why the funnel still reads empty: carvio_telemetry.conversion_funnel gates every stage on
-- carvio_telemetry.advanced_funnel_coverage, and a stage with facts but no coverage row is reported
-- as not covered (reached = null), never as zero. That per-stage table holds 29 Dec only, inserted
-- by hand; nothing in the app or in the migrations ever writes it. mark_daily_coverage marks the
-- three streams in advanced_coverage and stops there.
--
-- This adds the per-stage marker and calls it from the daily job that already runs at 00:20 Israel
-- time, so the funnel's stage coverage is maintained from here on.
--
-- Rules, matching the existing coverage function:
--   * only a completed day can be marked; the current day raises;
--   * a stage is marked only when that day has at least one fact row for it;
--   * a day before the advanced collector went live is never marked, so 28 Dec (live from 14:16)
--     cannot be presented as a fully covered day;
--   * idempotent: the primary key is report_day + actor_type + stage.
--
-- Nothing else changes. The two step names stay out of the events allowlist, the collector keeps
-- routing them to the advanced path, and no client code is touched.
--
-- Rollback, in one transaction: recreate mark_daily_coverage from
-- 20261231180000_daily_coverage_marking.sql, delete the rows this file added
-- (delete from carvio_telemetry.advanced_funnel_coverage where report_day in (date '2026-12-29', date '2026-12-30')
--  and not (report_day = date '2026-12-29' and stage <= 4)), and drop
-- carvio_telemetry.mark_funnel_stage_coverage(date, boolean).

begin;

create or replace function carvio_telemetry.mark_funnel_stage_coverage(p_day date, p_is_test boolean default false)
returns table(stage smallint, actor_type text, rows_found bigint, was_marked boolean)
language plpgsql
security definer
set search_path to ''
as $stages$
#variable_conflict use_column
declare
  live_from timestamptz;
begin
  if p_day is null or p_day >= (now() at time zone 'Asia/Jerusalem')::date then
    raise invalid_parameter_value using message = 'Only a completed day can be marked';
  end if;
  select s.live_from into live_from from carvio_telemetry.advanced_search_runtime s where s.singleton;
  -- live_from is stored in UTC; compare it with the start of the day in Israel time.
  if live_from is null or live_from > (p_day::timestamp at time zone 'Asia/Jerusalem') then
    return;
  end if;
  return query
  with facts as (
    select f.actor_type, f.stage, count(*) as fact_rows
    from carvio_telemetry.advanced_funnel_facts f
    where f.report_day = p_day and f.is_test = p_is_test
    group by f.actor_type, f.stage
  ), inserted as (
    insert into carvio_telemetry.advanced_funnel_coverage(report_day, actor_type, stage)
    select p_day, f.actor_type, f.stage from facts f
    on conflict (report_day, actor_type, stage) do nothing
    returning advanced_funnel_coverage.actor_type, advanced_funnel_coverage.stage
  )
  select f.stage, f.actor_type, f.fact_rows,
         exists(select 1 from inserted i where i.actor_type = f.actor_type and i.stage = f.stage)
  from facts f
  order by f.stage, f.actor_type;
end;
$stages$;

revoke all on function carvio_telemetry.mark_funnel_stage_coverage(date, boolean) from public, anon, authenticated;
grant execute on function carvio_telemetry.mark_funnel_stage_coverage(date, boolean) to service_role;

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
  -- The per-stage rows conversion_funnel needs. Same day, same guards, same call.
  perform carvio_telemetry.mark_funnel_stage_coverage(p_day, p_is_test);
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

-- The completed days that already have stage facts but no stage rows. 28 Dec is left out on
-- purpose: the collector went live at 14:16 that day, so it was never fully covered.
select carvio_telemetry.mark_funnel_stage_coverage(d, false)
from (values (date '2026-12-29'), (date '2026-12-30')) as days(d);

commit;
