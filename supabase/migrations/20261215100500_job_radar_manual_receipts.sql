-- Preview first. Importing verified manual provider receipts never sends mail.
begin;
create table public.job_radar_manual_receipts (
  evidence_id text primary key check (evidence_id ~ '^[A-Za-z0-9_-]{8,128}$'),
  user_id uuid not null references auth.users(id) on delete cascade,
  slot_date date not null,
  state text not null check (state in ('gmail_accepted','unknown')),
  accepted_at timestamptz,
  check ((state='gmail_accepted') = (accepted_at is not null)),
  check (accepted_at is null or (accepted_at at time zone 'Asia/Jerusalem')::date >= slot_date),
  unique (evidence_id,user_id)
);
create index radar_manual_slot_lookup on public.job_radar_manual_receipts(user_id,slot_date);
create table public.job_radar_manual_cards (
  evidence_id text not null,
  user_id uuid not null,
  job_id text check (job_id is null or length(job_id) between 1 and 300),
  canonical_url text not null check (canonical_url ~ '^https://[^/[:space:]@?#]+([/?][^[:space:]#]*)?$' and length(canonical_url)<=2048),
  primary key(evidence_id,canonical_url),
  foreign key(evidence_id,user_id) references public.job_radar_manual_receipts(evidence_id,user_id) on delete cascade
);
create index radar_manual_match_id on public.job_radar_manual_cards(user_id,job_id);
create index radar_manual_match_url on public.job_radar_manual_cards(user_id,canonical_url);
alter table public.job_radar_manual_receipts enable row level security;
alter table public.job_radar_manual_cards enable row level security;
revoke all on public.job_radar_manual_receipts,public.job_radar_manual_cards from public,anon,authenticated,service_role;
grant select on public.job_radar_manual_receipts,public.job_radar_manual_cards to service_role;
create policy radar_manual_read on public.job_radar_manual_receipts for select to service_role using(true);
create policy radar_manual_cards_read on public.job_radar_manual_cards for select to service_role using(true);

-- The caller supplies only pre-verified canonical identities and an exact Auth UUID.
-- No recipient address or content. One transaction for the complete, reviewed batch.
-- Unknown is a durable hold; this import-only RPC cannot clear or rewrite it.
create function public.import_radar_manual_receipts(p_batch jsonb)
returns integer language plpgsql security definer set search_path='' as $$
declare e jsonb; c jsonb; u uuid; d date; k text; s text; t timestamptz;
 r public.job_radar_manual_receipts; added integer:=0;
begin
 if jsonb_typeof(p_batch) is distinct from 'array' or jsonb_array_length(p_batch) not between 1 and 100 then raise exception 'invalid_batch';end if;
 if exists (select 1 from jsonb_array_elements(p_batch) x group by x->>'evidence_id' having count(*)>1) then raise exception 'duplicate_evidence_in_batch';end if;
 -- Same order as the send gate: control row then all affected preferences, then dispatch rows.
 perform 1 from public.job_radar_pilot_control where singleton for update;
 if not found then raise exception 'control_missing';end if;
 perform 1 from public.job_radar_preferences p where p.user_id in
  (select (x->>'user_id')::uuid from jsonb_array_elements(p_batch) x) order by p.user_id for update;
 for e in select value from jsonb_array_elements(p_batch) loop
  u:=(e->>'user_id')::uuid; d:=(e->>'slot_date')::date; k:=e->>'evidence_id'; s:=e->>'state'; t:=(e->>'accepted_at')::timestamptz;
  if k is null or d is null or not exists(select 1 from public.job_radar_preferences where user_id=u)
   or not radar_private.pilot_verified(u) then raise exception 'unresolved_manual_recipient';end if;
  if jsonb_typeof(e->'cards') is distinct from 'array' or jsonb_array_length(e->'cards') not between 1 and 5 then raise exception 'invalid_manual_cards';end if;
  if exists(select 1 from jsonb_array_elements(e->'cards') x group by x->>'url' having count(*)>1) then raise exception 'duplicate_manual_card';end if;
  select * into r from public.job_radar_manual_receipts where evidence_id=k;
  if found then
   if (r.user_id,r.slot_date,r.state,r.accepted_at) is distinct from (u,d,s,t)
      or (select count(*) from public.job_radar_manual_cards where evidence_id=k)<>jsonb_array_length(e->'cards')
      or exists(select 1 from jsonb_array_elements(e->'cards') x where not exists
       (select 1 from public.job_radar_manual_cards h where h.evidence_id=k and h.canonical_url=x->>'url' and h.job_id is not distinct from (x->>'id')))
   then raise exception 'manual_receipt_conflict';end if;
   continue;
  end if;
  if exists(select 1 from public.job_radar_dispatches where user_id=u and mode='live' and
    (state in ('claimed','prepared','sending','unknown') or (slot_date=d and state='sent'))) then raise exception 'reconcile_automatic_attempt_first';end if;
  insert into public.job_radar_manual_receipts values(k,u,d,s,t);
  for c in select value from jsonb_array_elements(e->'cards') loop
    insert into public.job_radar_manual_cards values(k,u,c->>'id',c->>'url');
  end loop;
  added:=added+1;
 end loop;
 return added;
end $$;
revoke all on function public.import_radar_manual_receipts(jsonb) from public,anon,authenticated,service_role;
grant execute on function public.import_radar_manual_receipts(jsonb) to service_role;

create or replace function public.claim_radar_dispatch(p_user uuid,p_slot date,p_mode text,p_version timestamptz)
returns uuid language plpgsql security invoker set search_path='' as $$
declare claimed uuid;
begin
 perform 1 from public.job_radar_preferences where user_id=p_user and enabled and revoked_at is null and consent_version in ('job-radar-v1','job-radar-v2') and updated_at=p_version for update;
 if not found then return null; end if;
 if p_mode='live' and exists(select 1 from public.job_radar_manual_receipts where user_id=p_user and slot_date=p_slot) then return null;end if;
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
  if d.mode='live' and exists(select 1 from public.job_radar_manual_receipts where user_id=d.user_id and slot_date=d.slot_date) then raise unique_violation;end if;
  for j in select value from jsonb_array_elements(p_jobs) loop
   if coalesce(j->>'id','')='' or coalesce(j->>'url','') not like 'https://%' or coalesce(j->>'canonical','') not like 'https://%' then raise exception 'Invalid job'; end if;
   if exists(select 1 from public.job_radar_deliveries where user_id=d.user_id and (job_id=j->>'id' or job_url=j->>'url')) then raise unique_violation; end if;
   if exists(select 1 from public.job_radar_manual_cards h where h.user_id=d.user_id and (h.job_id=j->>'id' or h.canonical_url=j->>'canonical')) then raise unique_violation;end if;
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
 if exists(select 1 from public.job_radar_reservations r join public.job_radar_manual_cards h on r.user_id=h.user_id and (r.job_id=h.job_id or r.canonical_url=h.canonical_url) where r.dispatch_id=d.id) then return false;end if;
 if d.mode='live' then
  if exists(select 1 from public.job_radar_manual_receipts where user_id=d.user_id and slot_date=d.slot_date) then return false;end if;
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
