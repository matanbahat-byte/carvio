-- Next-day "your next step for today" reminder email. Apply to carvio-dev only until production is separately approved.
-- Recipients: people with an active Job Radar consent OR an explicit reminder opt-in (checkbox). Nobody else.
-- One shared unsubscribe token stops both emails. At most one reminder per user per 7 days, enforced here.
begin;

create table public.next_step_reminder_optins (
  user_id uuid primary key references auth.users(id) on delete cascade,
  enabled boolean not null default false,
  consent_version text not null check (consent_version = 'next-step-v1'),
  language text not null check (language in ('he','en')),
  consented_at timestamptz not null,
  revoked_at timestamptz,
  updated_at timestamptz not null default now(),
  unsubscribe_token uuid not null default gen_random_uuid(),
  check (not enabled or revoked_at is null)
);
create unique index next_step_optins_token_key on public.next_step_reminder_optins(unsubscribe_token);
create table public.next_step_consent_events (
  id bigint generated always as identity primary key,
  user_id uuid not null references auth.users(id) on delete cascade,
  enabled boolean not null,
  language text not null,
  consent_version text not null,
  recorded_at timestamptz not null default now()
);
create table public.next_step_reminder_sends (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  slot_date date not null,
  mode text not null check (mode in ('dry-run','live')),
  basis_version timestamptz not null,
  state text not null default 'claimed' check (state in ('claimed','dry_run_ready','sending','sent','failed','unknown','skipped','cancelled')),
  created_at timestamptz not null default clock_timestamp(),
  finished_at timestamptz,
  sent_at timestamptz,
  provider_id text,
  reason text,
  unique (user_id, slot_date, mode)
);
alter table public.next_step_reminder_optins enable row level security;
alter table public.next_step_consent_events enable row level security;
alter table public.next_step_reminder_sends enable row level security;
revoke all on public.next_step_reminder_optins, public.next_step_consent_events, public.next_step_reminder_sends from anon, authenticated;
grant select on public.next_step_reminder_optins to authenticated;
create policy next_step_owner_read on public.next_step_reminder_optins for select to authenticated using (user_id = (select auth.uid()));

-- Signed-in, non-anonymous users switch their own opt-in on or off. Nothing else is writable from the browser.
create or replace function public.save_next_step_optin(p_enabled boolean, p_language text)
returns boolean language plpgsql security definer set search_path = '' as $$
declare uid uuid := (select auth.uid());
begin
  if uid is null or coalesce((auth.jwt() ->> 'is_anonymous')::boolean, false) then raise exception 'sign-in required'; end if;
  if p_language not in ('he','en') then raise exception 'invalid language'; end if;
  insert into public.next_step_reminder_optins(user_id, enabled, consent_version, language, consented_at, revoked_at)
  values (uid, p_enabled, 'next-step-v1', p_language, now(), case when p_enabled then null else now() end)
  on conflict (user_id) do update set enabled = excluded.enabled, language = excluded.language,
    consented_at = case when excluded.enabled and not public.next_step_reminder_optins.enabled then now() else public.next_step_reminder_optins.consented_at end,
    revoked_at = case when excluded.enabled then null else now() end, updated_at = now();
  insert into public.next_step_consent_events(user_id, enabled, language, consent_version) values (uid, p_enabled, p_language, 'next-step-v1');
  return p_enabled;
end $$;
revoke all on function public.save_next_step_optin(boolean, text) from public, anon;
grant execute on function public.save_next_step_optin(boolean, text) to authenticated;

-- Shared unsubscribe: one token (from either email) turns off job alerts AND the reminder for that user.
create or replace function public.unsubscribe_radar_by_token(p_token uuid)
returns boolean language plpgsql security definer set search_path = '' as $$
declare uid uuid; r public.job_radar_preferences%rowtype; o public.next_step_reminder_optins%rowtype;
begin
  if p_token is null then return false; end if;
  select user_id into uid from public.job_radar_preferences where unsubscribe_token = p_token;
  if uid is null then select user_id into uid from public.next_step_reminder_optins where unsubscribe_token = p_token; end if;
  if uid is null then return false; end if;
  update public.job_radar_preferences set enabled = false, revoked_at = now(), updated_at = now() where user_id = uid and enabled returning * into r;
  if found then
    insert into public.job_radar_consent_events(user_id,enabled,preferences,frequency_per_week,language,consent_version)
    values (r.user_id, false, r.preferences, r.frequency_per_week, r.language, r.consent_version);
  end if;
  update public.next_step_reminder_optins set enabled = false, revoked_at = now(), updated_at = now() where user_id = uid and enabled returning * into o;
  if found then
    insert into public.next_step_consent_events(user_id,enabled,language,consent_version) values (o.user_id, false, o.language, o.consent_version);
  end if;
  -- Already off counts as success so repeated clicks and mail-provider retries are harmless.
  return true;
end $$;
revoke all on function public.unsubscribe_radar_by_token(uuid) from public;
grant execute on function public.unsubscribe_radar_by_token(uuid) to anon, authenticated, service_role;

-- Consent basis for one user, computed in one place. basis_version changes whenever either consent changes.
create or replace function public.next_step_subject(p_user uuid)
returns jsonb language sql stable security invoker set search_path = '' as $$
  select case when r.user_id is null and o.user_id is null then null else jsonb_build_object(
    'version', greatest(coalesce(r.updated_at, '-infinity'::timestamptz), coalesce(o.updated_at, '-infinity'::timestamptz)),
    'language', coalesce(o.language, r.language),
    'unsubscribe_token', coalesce(o.unsubscribe_token, r.unsubscribe_token),
    'role', r.preferences ->> 'role') end
  from (select p_user as uid) u
  left join public.job_radar_preferences r on r.user_id = u.uid and r.enabled and r.revoked_at is null and r.consent_version in ('job-radar-v1','job-radar-v2')
  left join public.next_step_reminder_optins o on o.user_id = u.uid and o.enabled and o.revoked_at is null and o.consent_version = 'next-step-v1'
$$;
revoke all on function public.next_step_subject(uuid) from public, anon, authenticated;
grant execute on function public.next_step_subject(uuid) to service_role;

create or replace function public.claim_next_step_reminder(p_user uuid, p_slot date, p_mode text, p_version timestamptz)
returns uuid language plpgsql security invoker set search_path = '' as $$
declare claimed uuid; s jsonb := public.next_step_subject(p_user);
begin
  if s is null or (s ->> 'version')::timestamptz is distinct from p_version then return null; end if;
  -- Hard 7-day spacing: any reminder that started or may have sent in the last 6 days blocks this one.
  if exists (select 1 from public.next_step_reminder_sends where user_id = p_user and mode = p_mode and state in ('sending','sent','unknown') and slot_date > p_slot - 7) then return null; end if;
  insert into public.next_step_reminder_sends(user_id, slot_date, mode, basis_version) values (p_user, p_slot, p_mode, p_version)
  on conflict (user_id, slot_date, mode) do nothing returning id into claimed;
  return claimed;
end $$;

create or replace function public.gate_next_step_reminder(p_dispatch uuid, p_version timestamptz)
returns boolean language plpgsql security invoker set search_path = '' as $$
declare d public.next_step_reminder_sends; c public.job_radar_pilot_control; s jsonb;
begin
  -- Same global switch, emergency stop, cohort rule and daily cap as Job Radar. The control row serializes approvals.
  select * into c from public.job_radar_pilot_control where singleton for update;
  select * into d from public.next_step_reminder_sends where id = p_dispatch for update;
  if d.id is null or d.state <> 'claimed' then return false; end if;
  s := public.next_step_subject(d.user_id);
  if s is null or (s ->> 'version')::timestamptz is distinct from p_version or p_version is distinct from d.basis_version then return false; end if;
  if exists (select 1 from public.next_step_reminder_sends where user_id = d.user_id and mode = d.mode and id <> d.id and state in ('sending','sent','unknown') and slot_date > d.slot_date - 7) then return false; end if;
  if d.mode = 'live' then
    if c.enabled is distinct from true
      or (not c.open_signup and (c.approved_cohort_size is distinct from 2 or not exists (select 1 from public.job_radar_pilot_members where user_id = d.user_id and active)))
      or not radar_private.pilot_verified(d.user_id)
      or (select count(*) from public.next_step_reminder_sends where mode = 'live' and slot_date = d.slot_date and state in ('sending','sent','unknown')) >= c.daily_limit
    then return false; end if;
    update public.next_step_reminder_sends set state = 'sending' where id = d.id;
  end if;
  return true;
end $$;

create or replace function public.finish_next_step_reminder(p_dispatch uuid, p_state text, p_code text, p_provider text)
returns void language plpgsql security invoker set search_path = '' as $$
begin
  if p_state not in ('dry_run_ready','sent','failed','unknown','skipped','cancelled') then raise exception 'invalid state'; end if;
  update public.next_step_reminder_sends set state = p_state, reason = p_code, provider_id = p_provider, finished_at = clock_timestamp(),
    sent_at = case when p_state = 'sent' then clock_timestamp() else sent_at end
  where id = p_dispatch and state in ('claimed','sending');
end $$;

revoke all on function public.claim_next_step_reminder(uuid,date,text,timestamptz), public.gate_next_step_reminder(uuid,timestamptz), public.finish_next_step_reminder(uuid,text,text,text) from public, anon, authenticated;
grant execute on function public.claim_next_step_reminder(uuid,date,text,timestamptz), public.gate_next_step_reminder(uuid,timestamptz), public.finish_next_step_reminder(uuid,text,text,text) to service_role;
commit;
