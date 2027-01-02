-- P0.6 follow-up (DRAFT - not applied): stage-1 coverage for the conversion funnel.
--
-- Why the funnel reports nothing beyond entry: carvio_telemetry.conversion_funnel marks a stage
-- covered only when every predecessor stage has a coverage row on every day from the cohort day
-- through cohort day + 7 (exactly one row for stage 1, exactly eight for stages 2 and up, per actor
-- type). mark_funnel_stage_coverage only writes rows for stages that have funnel facts, and the fact
-- table only carries stages 2-4, so stage 1 was written by hand for 29 Dec 2026 and nothing ever
-- writes it again. Every cohort day after 29 Dec therefore fails its stage-1 check before it can
-- reach stage 2.
--
-- What this does: mark_daily_coverage already marks the entry stream for the same completed day, and
-- that stream is counted from advanced_visit_facts. This adds the matching stage-1 coverage row for
-- each actor type present that day, so the funnel's stage-1 check can pass from now on. A separate,
-- clearly marked one-time backfill fills 30 Dec 2026 - 1 Jan 2027.
--
-- Nothing else changes: the view, the fact tables, mark_funnel_stage_coverage and the guard that only
-- a completed day can be marked all stay as they are.
--
-- Rollback, in one transaction: recreate mark_daily_coverage from
-- 20261231213000_funnel_stage_coverage.sql, then
--   delete from carvio_telemetry.advanced_funnel_coverage where stage = 1
--     and report_day between date '2026-12-30' and date '2027-01-01';

begin;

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
  -- Stage 1 is the cohort entry itself, and it has no funnel facts of its own: the row comes from the
  -- visit facts the entry stream is counted from. Without it conversion_funnel can never cover stage 2.
  insert into carvio_telemetry.advanced_funnel_coverage(report_day, actor_type, stage)
  select p_day, v.actor_type, 1
  from carvio_telemetry.advanced_visit_facts v
  where v.report_day = p_day and v.is_test = p_is_test
  group by v.actor_type
  on conflict (report_day, actor_type, stage) do nothing;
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

commit;

-- ---------------------------------------------------------------------------------------------
-- One-time backfill, separate from the function change above. Idempotent: safe to run twice.
-- ---------------------------------------------------------------------------------------------
begin;

insert into carvio_telemetry.advanced_funnel_coverage(report_day, actor_type, stage)
select v.report_day, v.actor_type, 1
from carvio_telemetry.advanced_visit_facts v
where not v.is_test
  and v.report_day between date '2026-12-30' and date '2027-01-01'
group by v.report_day, v.actor_type
on conflict (report_day, actor_type, stage) do nothing;

commit;
