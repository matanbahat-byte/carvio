-- One authorized dev dry-run tick for the radar-live edge function (G2).
-- Fill ALL placeholders before running in the dev SQL editor:
--   <RUN_ID>           unique authorized run name, e.g. g2-2026-12-13-a  (consumed on first execution; a retry needs a NEW id and new approval)
--   <TICK_MINUTE> <TICK_HOUR_UTC> <TICK_DAY> <TICK_MONTH>   the single scheduled minute, UTC
--   <RUN_DATE>         authorized Jerusalem date, YYYY-MM-DD (enqueue allowed only 09:00:00-10:29:59 that day)
--   <FUNCTION_URL>     https://<dev-ref>.supabase.co/functions/v1/radar-live?mode=dry-run
--   <RADAR_CRON_SECRET>  the function bearer (never committed)
-- Layers: single scheduled minute (not a guaranteed single execution) + durable run-id guard with a
-- hard wall-clock cutoff checked immediately before enqueue (at most one enqueue, ever) +
-- self-unschedule hygiene. See docs/job-radar-edge-cron.md step 4 for the exact guarantees.
create table if not exists public.radar_dryrun_guard(run_id text primary key, enqueued_request_id bigint, enqueued_at timestamptz);
select cron.schedule('radar-dryrun-once', '<TICK_MINUTE> <TICK_HOUR_UTC> <TICK_DAY> <TICK_MONTH> *', $cmd$
  do $$
  declare inserted_id text;
  declare req_id bigint;
  begin
    insert into public.radar_dryrun_guard(run_id) values ('<RUN_ID>')
      on conflict do nothing returning run_id into inserted_id;
    -- clock_timestamp(): true wall clock at this statement, not transaction-start now() (which can be
    -- stale if the transaction stalls on a lock). AT TIME ZONE converts the authorized local window
    -- date-specifically, with no hard-coded winter offset.
    if inserted_id is not null
       and clock_timestamp() >= timestamp '<RUN_DATE> 09:00:00' at time zone 'Asia/Jerusalem'
       and clock_timestamp() <  timestamp '<RUN_DATE> 10:30:00' at time zone 'Asia/Jerusalem' then
      begin
        select net.http_post(
          url := '<FUNCTION_URL>',
          headers := jsonb_build_object('authorization', 'Bearer <RADAR_CRON_SECRET>'))
        into req_id;
        update public.radar_dryrun_guard set enqueued_request_id = req_id, enqueued_at = clock_timestamp()
          where run_id = inserted_id;
      exception when others then null;
      end;
    end if;
    begin
      perform cron.unschedule('radar-dryrun-once');
    exception when others then null;
    end;
  end $$;
$cmd$);
