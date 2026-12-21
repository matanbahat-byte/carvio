-- Review-only, not an executable migration. Do not substitute or run without exact authorization.
-- Verify carvio-dev project externally before use. No project nonce value belongs in this file.
-- Placeholders: same named run ID as the receiver, one absolute UTC minute in the normal
-- 09:00–10:29 Asia/Jerusalem window and its immediately following minute, and decomposed cron fields.
-- This producer has zero knowledge of consent, cohort, provider, or recipients.
begin;
create schema radar_qa_live_probe;
revoke all on schema radar_qa_live_probe from public,anon,authenticated;
create table radar_qa_live_probe.receipt(run_id text primary key,request_id bigint,queued_at timestamptz);
alter table radar_qa_live_probe.receipt enable row level security;
revoke all on radar_qa_live_probe.receipt from public,anon,authenticated;
do $$ begin
 if coalesce(current_setting('cron.timezone',true),'') not in ('UTC','GMT')
 or clock_timestamp()>=timestamptz '<TICK_UTC>'
 or timestamptz '<STOP_UTC>'-timestamptz '<TICK_UTC>'<>interval '1 minute'
 or exists(select 1 from cron.job where jobname='radar-qa-live-once')
 or (select count(*) from vault.secrets where name='radar_qa_live_nonce')<>1 then
  raise exception 'qa_live_preflight_refused';
 end if;
end $$;
select cron.schedule('radar-qa-live-once','<MINUTE> <HOUR> <DOM> <MONTH> *',$cmd$
 do $$ declare bearer text; request bigint; at_tick timestamptz; begin
  at_tick:=clock_timestamp();
  if at_tick>=timestamptz '<TICK_UTC>' and at_tick<timestamptz '<STOP_UTC>'
  and (at_tick at time zone 'Asia/Jerusalem')::time>=time '09:00'
  and (at_tick at time zone 'Asia/Jerusalem')::time<time '10:30' then
   insert into radar_qa_live_probe.receipt(run_id) values('<RUN_ID>') on conflict do nothing;
   if found then
    begin
     select decrypted_secret into strict bearer from vault.decrypted_secrets where name='radar_qa_live_nonce';
     at_tick:=clock_timestamp();
     if length(bearer)>=24 and at_tick<timestamptz '<STOP_UTC>' and (at_tick at time zone 'Asia/Jerusalem')::time<time '10:30' then
      select net.http_post(url:='https://pzykndfxenwqnpvrbkby.supabase.co/functions/v1/radar-qa-live-preview',
       headers:=jsonb_build_object('Authorization','Bearer '||bearer,'X-Radar-QA-Run','<RUN_ID>','Content-Type','application/json'),timeout_milliseconds:=120000) into request;
      update radar_qa_live_probe.receipt set request_id=request,queued_at=clock_timestamp() where run_id='<RUN_ID>';
     end if;
    exception when others then
     -- Keep the one-shot consumed, even if Vault or the queue fails. No automatic resend.
     raise warning 'qa_live_enqueue_refused';
    end;
   end if;
  end if;
  perform cron.unschedule('radar-qa-live-once');
 end $$;
$cmd$);
commit;
