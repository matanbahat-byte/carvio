-- PREVIEW REVIEW ONLY. No execution until separate approval and target verification.
-- Replace the nonsecret proof ID, exact UTC minute and next minute. A function-only
-- test nonce must already be in this DEV project's Vault and named radar_native_preview_nonce.
-- Never paste credentials into this file or point it at production.
begin;
create schema radar_native_preview;
revoke all on schema radar_native_preview from public,anon,authenticated;
create table radar_native_preview.receipt(proof text primary key,request_id bigint,queued_at timestamptz);
alter table radar_native_preview.receipt enable row level security;
revoke all on radar_native_preview.receipt from public,anon,authenticated;
do $$ begin
  if coalesce(current_setting('cron.timezone',true),'') not in ('UTC','GMT')
     or clock_timestamp()>=timestamptz '<TICK_UTC>'
     or exists(select 1 from cron.job where jobname='radar-native-preview-once')
     or not exists(select 1 from vault.secrets where name='radar_native_preview_nonce') then
    raise exception 'radar_native_preview_preflight_failed';
  end if;
end $$;
select cron.schedule('radar-native-preview-once','<MINUTE> <UTC_HOUR> <UTC_DAY> <UTC_MONTH> *',$cmd$
  do $$ declare bearer text; request bigint; begin
    if clock_timestamp()>=timestamptz '<TICK_UTC>' and clock_timestamp()<timestamptz '<NEXT_MINUTE_UTC>'
       and (clock_timestamp() at time zone 'Asia/Jerusalem')::time>=time '09:00'
       and (clock_timestamp() at time zone 'Asia/Jerusalem')::time<time '10:30' then
      insert into radar_native_preview.receipt(proof) values('<PROOF_ID>') on conflict do nothing;
      if found then
        select decrypted_secret into strict bearer from vault.decrypted_secrets where name='radar_native_preview_nonce';
        if length(bearer)>=24 and clock_timestamp()<timestamptz '<NEXT_MINUTE_UTC>'
           and (clock_timestamp() at time zone 'Asia/Jerusalem')::time<time '10:30' then
          select net.http_post(url:='https://pzykndfxenwqnpvrbkby.supabase.co/functions/v1/radar-dryrun-preview',
            headers:=jsonb_build_object('Authorization','Bearer '||bearer,'X-Radar-Preview-Run','<PROOF_ID>','Content-Type','application/json')) into request;
          update radar_native_preview.receipt set request_id=request,queued_at=clock_timestamp() where proof='<PROOF_ID>';
        end if;
      end if;
    end if;
    perform cron.unschedule('radar-native-preview-once');
  end $$;
$cmd$);
commit;
