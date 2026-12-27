-- Job Radar: the permanent Supabase-native schedule (pg_cron -> pg_net -> radar-live).
--
-- Replaces GitHub's scheduler, which has dropped or delayed every in-window tick since Dec 6.
-- Nothing here sends by itself: the edge function still refuses live unless its own secrets carry
-- RADAR_LIVE_ENABLED=yes-send-real-email, the project pin and the Gmail credentials.
--
-- Fill before running (dev first, production only with the owner's separate approval):
--   <FUNCTION_URL>   https://<project-ref>.supabase.co/functions/v1/radar-live
--   <BEARER>         the RADAR_CRON_SECRET value (min 24 chars). Stored in Vault, never in cron.job.
--
-- Ticks are UTC on purpose: pg_cron has no per-job timezone, and 06/07/08 UTC always covers the
-- 09:00-10:29 Asia/Jerusalem window in both seasons (DST shifts it by one hour, not two).
-- The function re-checks the real local window on every call, so early ticks are refused, not sent.
--
-- Rollback: select cron.unschedule('radar-live-ticks'); select cron.unschedule('radar-live-watchdog');

-- 1. Bearer in Vault (idempotent: create once, then update in place).
select vault.create_secret('<BEARER>', 'radar_cron_secret', 'radar-live scheduler bearer')
where not exists (select 1 from vault.secrets where name = 'radar_cron_secret');

select vault.update_secret(
  (select id from vault.secrets where name = 'radar_cron_secret'),
  '<BEARER>',
  'radar_cron_secret',
  'radar-live scheduler bearer'
)
where exists (select 1 from vault.secrets where name = 'radar_cron_secret');

-- 2. Replace any previous schedule with the same name, so re-running this file is safe.
do $$
begin
  if exists (select 1 from cron.job where jobname = 'radar-live-ticks') then
    perform cron.unschedule('radar-live-ticks');
  end if;
  if exists (select 1 from cron.job where jobname = 'radar-live-watchdog') then
    perform cron.unschedule('radar-live-watchdog');
  end if;
end $$;

-- 3. Send ticks: 06:00, 06:30, 07:00, 07:30, 08:00, 08:30 UTC every day.
--    In winter (UTC+2) the in-window ticks are 09:00, 09:30, 10:00; in summer (UTC+3) 09:00, 09:30, 10:00, 10:30-ish.
--    Every tick that lands outside 09:00-10:29 Jerusalem is refused by the function itself.
select cron.schedule('radar-live-ticks', '0,30 6,7,8 * * *', $cmd$
  select net.http_post(
    url := '<FUNCTION_URL>?mode=live',
    headers := jsonb_build_object(
      'authorization', 'Bearer ' || (select decrypted_secret from vault.decrypted_secrets where name = 'radar_cron_secret'),
      'content-type', 'application/json'
    ),
    body := '{}'::jsonb,
    timeout_milliseconds := 140000
  );
$cmd$);

-- 4. Watchdog after the window closes, every day. 08:40 UTC is 10:40 Jerusalem in winter and
--    11:40 in summer: always after the 10:29 close, never a premature verdict.
--    The watchdog sends at most one alert email a day (radar_alerts guard).
select cron.schedule('radar-live-watchdog', '40 8 * * *', $cmd$
  select net.http_post(
    url := '<FUNCTION_URL>?mode=watchdog',
    headers := jsonb_build_object(
      'authorization', 'Bearer ' || (select decrypted_secret from vault.decrypted_secrets where name = 'radar_cron_secret'),
      'content-type', 'application/json'
    ),
    body := '{}'::jsonb,
    timeout_milliseconds := 140000
  );
$cmd$);

-- 5. Verification (read-only).
-- select jobname, schedule, active from cron.job order by jobname;
-- select status_code, content from net._http_response order by created desc limit 10;
