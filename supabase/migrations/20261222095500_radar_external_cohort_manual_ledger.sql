-- Reviewed migration only. No triggers/schedules or data backfill are installed by application.
begin;
create table radar_private.manual_receipts (
  provider_id text primary key check(provider_id ~ '^[0-9a-f]{10,64}$'),
  user_id uuid not null references auth.users(id) on delete cascade,
  slot_date date not null,
  provider_accepted_at timestamptz,
  application_urls text[] not null check(cardinality(application_urls) between 1 and 5),
  recorded_at timestamptz not null default clock_timestamp()
);
create index radar_manual_receipts_user_slot on radar_private.manual_receipts(user_id,slot_date);
alter table radar_private.manual_receipts enable row level security;
revoke all on radar_private.manual_receipts from public,anon,authenticated,service_role;

create function radar_private.manual_job_alias(p_url text) returns text language sql immutable set search_path='' as $$
 select case
  when p_url ~* '(\?|&)gh_jid=[0-9]+(&|$)' then 'greenhouse:'||substring(p_url from '(?i)[?&]gh_jid=([0-9]+)(?:&|$)')
  when p_url ~* '^https://(job-)?boards(\.eu)?\.greenhouse\.io/[^/]+/jobs/[0-9]+(?:[/?#]|$)' then 'greenhouse:'||substring(p_url from '/jobs/([0-9]+)')
  when p_url ~* '^https://jobs(\.eu)?\.lever\.co/[^/]+/[0-9a-f-]{36}(?:[/?#]|$)' then 'lever:'||lower(substring(p_url from '(?i)lever\.co/[^/]+/([0-9a-f-]{36})'))
  else null end;
$$;
revoke all on function radar_private.manual_job_alias(text) from public,anon,authenticated,service_role;

create function radar_private.dispatch_cohort(p_user uuid) returns text language sql stable security definer set search_path='' as $$
 select case
  when lower(btrim(u.email)) in ('matanbahat@gmail.com','carvio.team@gmail.com') then 'team'
  when lower(btrim(u.email)) like 'carvio.team+%@gmail.com' or exists(select 1 from radar_private.account_labels a where a.user_id=u.id and a.kind='test') then 'qa'
  when exists(select 1 from public.job_radar_pilot_members m where m.user_id=u.id and m.active) then 'pilot'
  else 'external' end
 from auth.users u where u.id=p_user and nullif(btrim(u.email),'') is not null and u.email_confirmed_at is not null
 and not coalesce(u.is_anonymous,false) and (u.banned_until is null or u.banned_until<=statement_timestamp()) and u.deleted_at is null;
$$;
revoke all on function radar_private.dispatch_cohort(uuid) from public,anon,authenticated,service_role;

create function public.radar_external_cohort() returns table(user_id uuid,frequency_per_week smallint,consent_version text,revoked_at timestamptz,consented_at timestamptz) language sql stable security definer set search_path='' as $$
 select p.user_id,p.frequency_per_week,p.consent_version,p.revoked_at,p.consented_at
 from public.job_radar_preferences p
 where p.enabled and p.revoked_at is null and p.unsubscribe_token is not null
  and ((p.consent_version='job-radar-v1' and p.frequency_per_week in (2,3)) or (p.consent_version='job-radar-v2' and p.frequency_per_week in (1,7)))
  and radar_private.dispatch_cohort(p.user_id)='external';
$$;

create function public.radar_manual_slot(p_slot date) returns table(user_id uuid,state text,provider_id text) language sql stable security definer set search_path='' as $$
 select distinct on (r.user_id) r.user_id,'sent'::text,r.provider_id from radar_private.manual_receipts r where r.slot_date=p_slot order by r.user_id,r.recorded_at,r.provider_id;
$$;
create function public.radar_manual_seen_jobs(p_user uuid) returns table(job_id text,job_url text) language sql stable security definer set search_path='' as $$
 select distinct ''::text,j.url from radar_private.manual_receipts r cross join lateral unnest(r.application_urls) j(url) where r.user_id=p_user;
$$;

create function public.record_radar_manual_receipt(p_user uuid,p_slot date,p_provider text,p_accepted_at timestamptz,p_urls text[])
returns text language plpgsql security definer set search_path='' as $$
declare old radar_private.manual_receipts; conflicted boolean;
begin
 if p_user is null or p_slot is null or p_provider is null or p_provider !~ '^[0-9a-f]{10,64}$' or p_slot>(clock_timestamp() at time zone 'Asia/Jerusalem')::date
    or (p_accepted_at is not null and ((p_accepted_at at time zone 'Asia/Jerusalem')::date<>p_slot or p_accepted_at>clock_timestamp()))
    or coalesce(cardinality(p_urls),0) not between 1 and 5
    or exists(select 1 from unnest(p_urls) as u(v) where v is null or length(v)>2048 or v !~ '^https://[^[:space:]@/?#]+/[^[:space:]]+') then raise exception 'Invalid receipt'; end if;
 -- Same preference lock as the final send gate; accepted/in-flight races remain explicit evidence.
 perform 1 from public.job_radar_preferences where user_id=p_user for update;
 if not found then raise exception 'Unknown Radar subscription'; end if;
 insert into radar_private.manual_receipts(provider_id,user_id,slot_date,provider_accepted_at,application_urls)
 values(p_provider,p_user,p_slot,p_accepted_at,p_urls) on conflict(provider_id) do nothing;
 if not found then
  select * into old from radar_private.manual_receipts where provider_id=p_provider;
  if old.user_id is distinct from p_user or old.slot_date is distinct from p_slot or old.provider_accepted_at is distinct from p_accepted_at or old.application_urls is distinct from p_urls then raise exception 'Receipt conflicts with existing evidence'; end if;
  return 'already_recorded';
 end if;
 select exists(select 1 from public.job_radar_dispatches d where d.user_id=p_user and d.mode='live' and d.slot_date=p_slot and d.state in ('sending','sent','unknown') and d.provider_id is distinct from p_provider)
   or exists(select 1 from radar_private.manual_receipts r where r.user_id=p_user and r.slot_date=p_slot and r.provider_id<>p_provider) into conflicted;
 return case when conflicted then 'recorded_review_overlap' else 'recorded' end;
end $$;

revoke all on function public.radar_external_cohort(),public.radar_manual_slot(date),public.radar_manual_seen_jobs(uuid),public.record_radar_manual_receipt(uuid,date,text,timestamptz,text[]) from public,anon,authenticated,service_role;
grant execute on function public.radar_external_cohort(),public.radar_manual_slot(date),public.radar_manual_seen_jobs(uuid),public.record_radar_manual_receipt(uuid,date,text,timestamptz,text[]) to service_role;
create or replace function public.claim_radar_dispatch(p_user uuid,p_slot date,p_mode text,p_version timestamptz)
returns uuid language plpgsql security definer set search_path='' as $$
declare claimed uuid;
begin
 perform 1 from public.job_radar_preferences where user_id=p_user and enabled and revoked_at is null and consent_version in ('job-radar-v1','job-radar-v2') and updated_at=p_version for update;
 if not found then return null; end if;
 if p_mode='live' and exists(select 1 from radar_private.manual_receipts r where r.user_id=p_user and r.slot_date=p_slot) then return null; end if;
 insert into public.job_radar_dispatches(user_id,slot_date,mode,preference_version) values(p_user,p_slot,p_mode,p_version)
 on conflict(user_id,slot_date,mode) do nothing returning id into claimed;
 if claimed is not null then insert into public.job_radar_dispatch_events(dispatch_id,event,code) values(claimed,'claimed','scheduled_attempt'); end if;
 return claimed;
end $$;

revoke all on function public.claim_radar_dispatch(uuid,date,text,timestamptz) from public,anon,authenticated,service_role;
grant execute on function public.claim_radar_dispatch(uuid,date,text,timestamptz) to service_role;

create or replace function public.reserve_radar_jobs(p_dispatch uuid,p_jobs jsonb)
returns boolean language plpgsql security definer set search_path='' as $$
declare d public.job_radar_dispatches; j jsonb;
begin
 -- Lock preference before dispatch, matching the revoke trigger's lock order.
 perform 1 from public.job_radar_preferences where user_id=(select user_id from public.job_radar_dispatches where id=p_dispatch) for update;
 select * into d from public.job_radar_dispatches where id=p_dispatch for update;
 if d.id is null or d.state<>'claimed' then return false; end if;
 if not exists(select 1 from public.job_radar_preferences where user_id=d.user_id and enabled and revoked_at is null and updated_at=d.preference_version and consent_version in ('job-radar-v1','job-radar-v2')) then
  update public.job_radar_dispatches set state='cancelled',reason='preferences_changed',finished_at=clock_timestamp() where id=d.id;
  insert into public.job_radar_dispatch_events(dispatch_id,event,code) values(d.id,'cancelled','preferences_changed');return false;
 end if;
 if jsonb_typeof(p_jobs) is distinct from 'array' or jsonb_array_length(p_jobs) not between 1 and 5 then raise exception 'Invalid jobs'; end if;
 begin
  for j in select value from jsonb_array_elements(p_jobs) loop
   if coalesce(j->>'id','')='' or coalesce(j->>'url','') not like 'https://%' or coalesce(j->>'canonical','') not like 'https://%' then raise exception 'Invalid job'; end if;
   if exists(select 1 from public.job_radar_deliveries where user_id=d.user_id and (job_id=j->>'id' or job_url=j->>'url')) then raise unique_violation; end if;
   insert into public.job_radar_reservations values(d.user_id,j->>'id',j->>'url',j->>'canonical',d.mode,d.id);
  end loop;
 exception when unique_violation then
  update public.job_radar_dispatches set state='skipped',reason='duplicate_jobs',finished_at=clock_timestamp() where id=d.id;
  insert into public.job_radar_dispatch_events(dispatch_id,event,code) values(d.id,'skipped','duplicate_jobs');return false;
 end;
 update public.job_radar_dispatches set state='prepared' where id=d.id;
 insert into public.job_radar_dispatch_events(dispatch_id,event,code) values(d.id,'prepared','jobs_reserved');return true;
end $$;

revoke all on function public.reserve_radar_jobs(uuid,jsonb) from public,anon,authenticated,service_role;
grant execute on function public.reserve_radar_jobs(uuid,jsonb) to service_role;

create or replace function public.gate_radar_dispatch(p_dispatch uuid,p_version timestamptz)
returns boolean language plpgsql security definer set search_path='' as $$
declare d public.job_radar_dispatches; c public.job_radar_pilot_control;
begin
 -- Global row serializes live approvals with the emergency stop and daily cap.
 select * into c from public.job_radar_pilot_control where singleton for update;
 perform 1 from public.job_radar_preferences where user_id=(select user_id from public.job_radar_dispatches where id=p_dispatch) for update;
 select * into d from public.job_radar_dispatches where id=p_dispatch for update;
 if d.id is null or d.state<>'prepared' then return false; end if;
 if not exists(select 1 from public.job_radar_preferences where user_id=d.user_id and enabled and revoked_at is null and updated_at=p_version and updated_at=d.preference_version and consent_version in ('job-radar-v1','job-radar-v2')) then return false;end if;
 if not exists(select 1 from public.job_radar_reservations where dispatch_id=d.id) then return false;end if;
 if exists(select 1 from public.job_radar_reservations r join public.job_radar_deliveries h on h.user_id=r.user_id and (h.job_id=r.job_id or h.job_url=r.job_url) where r.dispatch_id=d.id) then return false;end if;
 if d.mode='live' then
  if exists(select 1 from radar_private.manual_receipts r where r.user_id=d.user_id and r.slot_date=d.slot_date) then return false; end if;
  if exists(select 1 from public.job_radar_reservations j join radar_private.manual_receipts r on r.user_id=j.user_id cross join lateral unnest(r.application_urls) a(url) where j.dispatch_id=d.id and (j.job_url=a.url or j.canonical_url=a.url or radar_private.manual_job_alias(j.job_url)=radar_private.manual_job_alias(a.url))) then return false; end if;
  if c.open_signup and radar_private.dispatch_cohort(d.user_id) is distinct from 'external' then return false; end if;
  if not c.open_signup and radar_private.dispatch_cohort(d.user_id) is distinct from 'pilot' then return false; end if;
  if c.enabled is distinct from true
   or (not c.open_signup and (c.approved_cohort_size is distinct from 2
    or not exists(select 1 from public.job_radar_pilot_members where user_id=d.user_id and active)
    or (select count(*) from public.job_radar_pilot_members where active)>2))
   or not radar_private.pilot_verified(d.user_id)
   or (select count(*) from public.job_radar_dispatches where mode='live' and slot_date=d.slot_date and state in ('sending','sent','unknown'))>=c.daily_limit
   then return false;end if;
  update public.job_radar_dispatches set state='sending',send_started_at=clock_timestamp() where id=d.id;end if;
 insert into public.job_radar_dispatch_events(dispatch_id,event,code) values(d.id,'authorised',case when d.mode='dry-run' then 'dry_run_only' else 'final_consent_check' end);return true;
end $$;

revoke all on function public.gate_radar_dispatch(uuid,timestamptz) from public,anon,authenticated,service_role;
grant execute on function public.gate_radar_dispatch(uuid,timestamptz) to service_role;
commit;
