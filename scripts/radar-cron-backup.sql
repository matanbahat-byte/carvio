-- JobFlow only. Run after the reviewed radar-live bundle passes the hosted dev proof.
-- Create a Vault entry named radar_cron_secret through the project dashboard.
-- Its value is the dedicated Edge Function bearer, never a GitHub or Gmail credential.
-- Rollback: select cron.unschedule('carvio-radar-live-backup');
begin;

do $$
begin
  if coalesce(current_setting('cron.timezone', true), 'GMT') not in ('GMT', 'UTC', 'Etc/UTC') then
    raise exception 'Job Radar requires a UTC cron clock';
  end if;
  if (select count(*) from vault.secrets where name = 'radar_cron_secret') <> 1 then
    raise exception 'Job Radar backup needs its dedicated Vault entry';
  end if;
end $$;

-- Supabase starts a tick independently of GitHub. Both use the same live dispatch slot.
-- UTC covers summer and winter. The SQL and receiver both check the Jerusalem window.
select cron.schedule('carvio-radar-live-backup', '0,25,55 6,7,8 * * *', $command$
  with local_clock as (
    select (clock_timestamp() at time zone 'Asia/Jerusalem')::time as t
  )
  select net.http_post(
    url := 'https://uvaurzhmziscgfqbgopt.supabase.co/functions/v1/radar-live?mode=live',
    headers := jsonb_build_object('Authorization', 'Bearer ' || secret.decrypted_secret),
    timeout_milliseconds := 140000
  )
  from local_clock, vault.decrypted_secrets secret
  where local_clock.t >= time '09:00' and local_clock.t < time '10:30'
    and secret.name = 'radar_cron_secret'
    and length(secret.decrypted_secret) >= 24;
$command$);

commit;
