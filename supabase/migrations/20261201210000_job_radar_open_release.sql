-- Open release controls, still OFF by default. Apply to carvio-dev only until production is separately approved.
-- 1. Sender gates accept consent v1 (2/3 per week) and v2 (daily/weekly).
-- 2. job_radar_pilot_control gets open_signup (default false). Pilot mode is unchanged. Open mode drops the
--    cohort/membership requirement but keeps: the global enabled switch, verified account, final consent check,
--    dedupe, and a hard daily cap (daily_limit, now up to 200).
-- Nothing here enables sending. control.enabled stays false.
begin;
alter table public.job_radar_pilot_control add column if not exists open_signup boolean not null default false;
do $$ declare c record; begin
 for c in select conname from pg_constraint where conrelid='public.job_radar_pilot_control'::regclass and contype='c' and pg_get_constraintdef(oid) ilike '%daily_limit%' loop
  execute format('alter table public.job_radar_pilot_control drop constraint %I',c.conname);
 end loop;
end $$;
alter table public.job_radar_pilot_control add constraint radar_daily_limit_range check(daily_limit between 1 and 200);
alter table public.job_radar_pilot_control add constraint radar_open_signup_needs_cap check(not open_signup or daily_limit<=200);
create or replace function radar_private.validate_pilot_control() returns trigger language plpgsql security definer set search_path='' as $$
begin
 if new.enabled and not new.open_signup and (new.approved_cohort_size<>2
  or (select count(*) from public.job_radar_pilot_members where active)<>new.approved_cohort_size
  or exists(select 1 from public.job_radar_pilot_members m left join public.job_radar_preferences p on p.user_id=m.user_id
   where m.active and (not p.enabled or p.revoked_at is not null or p.consent_version not in ('job-radar-v1','job-radar-v2') or not radar_private.pilot_verified(m.user_id)))) then
  raise exception 'Exactly two verified explicitly consented pilot members required';
 end if;
 return new;
end $$;
create or replace function public.claim_radar_dispatch(p_user uuid,p_slot date,p_mode text,p_version timestamptz)
returns uuid language plpgsql security invoker set search_path='' as $$
declare claimed uuid;
begin
 perform 1 from public.job_radar_preferences where user_id=p_user and enabled and revoked_at is null and consent_version in ('job-radar-v1','job-radar-v2') and updated_at=p_version for update;
 if not found then return null; end if;
 insert into public.job_radar_dispatches(user_id,slot_date,mode,preference_version) values(p_user,p_slot,p_mode,p_version)
 on conflict(user_id,slot_date,mode) do nothing returning id into claimed;
 if claimed is not null then insert into public.job_radar_dispatch_events(dispatch_id,event,code) values(claimed,'claimed','scheduled_attempt'); end if;
 return claimed;
end $$;

create or replace function public.reserve_radar_jobs(p_dispatch uuid,p_jobs jsonb)
returns boolean language plpgsql security invoker set search_path='' as $$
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

create or replace function public.gate_radar_dispatch(p_dispatch uuid,p_version timestamptz)
returns boolean language plpgsql security invoker set search_path='' as $$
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

commit;
