-- Dev candidate, apply separately only after approval for the environment.
-- Stores keyed, non-reversible delivery and recipient fingerprints, never addresses or Auth tokens.
begin;
create schema if not exists carvio_auth_mail;
revoke all on schema carvio_auth_mail from public, anon, authenticated;

create table carvio_auth_mail.delivery (
  key text primary key check (key ~ '^[0-9a-f]{64}$'),
  attempt uuid not null,
  state text not null check (state in ('reserved','sent','retryable','ambiguous','rejected')),
  updated_at timestamptz not null
);
create index delivery_updated_at on carvio_auth_mail.delivery (updated_at);
create table carvio_auth_mail.attempt (
  id uuid primary key,
  actor text not null check (actor ~ '^[0-9a-f]{64}$'),
  created_at timestamptz not null
);
create index attempt_created_at on carvio_auth_mail.attempt (created_at);
create index attempt_actor_created_at on carvio_auth_mail.attempt (actor, created_at);
revoke all on all tables in schema carvio_auth_mail from public, anon, authenticated, service_role;

create function public.carvio_auth_mail_claim(p_key text, p_actor text, p_attempt uuid, p_hourly integer, p_daily integer, p_recipient integer)
returns text language plpgsql security definer set search_path = '' as $fn$
declare
  v_now timestamptz := clock_timestamp();
  v_previous text;
  v_hour bigint;
  v_day bigint;
  v_recipient bigint;
begin
  if p_key is null or p_key !~ '^[0-9a-f]{64}$' or p_actor is null or p_actor !~ '^[0-9a-f]{64}$' or p_attempt is null or
     p_hourly is null or p_hourly not between 1 and 100 or p_daily is null or p_daily not between 1 and 300 or
     p_recipient is null or p_recipient not between 1 and 10 then raise exception 'invalid auth mail claim'; end if;
  -- Short transaction lock serializes reservation and rolling-quota accounting, never a provider call.
  perform pg_advisory_xact_lock(20261226, 7130);
  delete from carvio_auth_mail.delivery where updated_at < v_now - interval '72 hours';
  delete from carvio_auth_mail.attempt where created_at < v_now - interval '72 hours';
  select state into v_previous from carvio_auth_mail.delivery where key = p_key for update;
  if v_previous = 'reserved' then return 'busy'; end if;
  if v_previous in ('sent','ambiguous','rejected') then return v_previous; end if;
  select count(*) filter (where created_at >= v_now - interval '1 hour'),count(*),
         count(*) filter (where actor = p_actor and created_at >= v_now - interval '15 minutes')
    into v_hour, v_day, v_recipient from carvio_auth_mail.attempt where created_at >= v_now - interval '1 day';
  if v_hour >= p_hourly or v_day >= p_daily or v_recipient >= p_recipient then return 'limited'; end if;
  insert into carvio_auth_mail.attempt (id, actor, created_at) values (p_attempt, p_actor, v_now);
  insert into carvio_auth_mail.delivery (key, attempt, state, updated_at) values (p_key, p_attempt, 'reserved', v_now)
    on conflict (key) do update set attempt=excluded.attempt,state='reserved',updated_at=excluded.updated_at;
  return 'reserved';
end;
$fn$;

create function public.carvio_auth_mail_finish(p_key text, p_attempt uuid, p_state text)
returns boolean language plpgsql security definer set search_path = '' as $fn$
begin
  if p_state is null or p_state not in ('sent','retryable','ambiguous','rejected') then raise exception 'invalid auth mail state'; end if;
  update carvio_auth_mail.delivery set state=p_state,updated_at=clock_timestamp()
    where key=p_key and attempt=p_attempt and state='reserved';
  return found;
end;
$fn$;

revoke all on function public.carvio_auth_mail_claim(text,text,uuid,integer,integer,integer) from public, anon, authenticated;
revoke all on function public.carvio_auth_mail_finish(text,uuid,text) from public, anon, authenticated;
grant execute on function public.carvio_auth_mail_claim(text,text,uuid,integer,integer,integer) to service_role;
grant execute on function public.carvio_auth_mail_finish(text,uuid,text) to service_role;
commit;
