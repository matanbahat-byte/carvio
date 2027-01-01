-- Parity capture: ledger version 20261204185329 (country_activity_report)
--
-- This version exists in the hosted project's supabase_migrations ledger but had no file
-- in supabase/migrations, so the schema could not be rebuilt from the repository. The
-- statements below are the exact text the ledger records for this version; nothing was
-- re-derived or re-applied to the hosted database.
--
-- created_by in the ledger: matanbahat@gmail.com
-- The captured text opened and closed its own transaction; those two lines are
-- dropped here because the block below runs inside one transaction already.
--
-- Guarded: when the ledger already records this version the block returns without
-- running anything, so applying this file to an already-migrated database is a no-op.

do $parity$
begin
  if exists (select 1 from supabase_migrations.schema_migrations where version = '20261204185329') then
    raise notice 'parity 20261204185329: already recorded in schema_migrations, nothing to do';
    return;
  end if;
  execute $captured$alter table carvio_telemetry.events add column country text check (country ~ '^[A-Z]{2}$' and country not in ('XX','ZZ'));

create function carvio_telemetry.set_event_country() returns trigger
language plpgsql set search_path = '' as $$
begin
  new.country := nullif(current_setting('carvio.event_country', true), '');
  return new;
end;
$$;
create trigger guest_event_country before insert on carvio_telemetry.events
for each row execute function carvio_telemetry.set_event_country();

-- The existing gateway still validates the shared key, guest identity and rate limits.
create function public.carvio_collect_guest_country(
  p_key text, p_guest uuid, p_action text, p_events jsonb, p_ip text,
  p_test boolean, p_expected uuid, p_country text
) returns jsonb language plpgsql set search_path = '' as $$
begin
  perform set_config('carvio.event_country', coalesce(p_country, ''), true);
  return carvio_telemetry.collect(p_key, p_guest, p_action, p_events, p_ip, p_test, p_expected);
end;
$$;

create table carvio_telemetry.account_country_events (
  id uuid primary key,
  actor_key bytea not null,
  kind text not null check (kind in ('visit','search','source_open','save','tool_open','tool_completion','application','workspace_action')),
  country text check (country ~ '^[A-Z]{2}$' and country not in ('XX','ZZ')),
  is_test boolean not null,
  created_at timestamptz not null default now()
);
alter table carvio_telemetry.account_country_events enable row level security;
revoke all on carvio_telemetry.account_country_events from public, anon, authenticated;
create index on carvio_telemetry.account_country_events (created_at);

create function carvio_telemetry.require_country_gateway(p_key text) returns void
language plpgsql set search_path = '' as $$
begin
  if p_key is null or length(p_key) < 40 or not exists (
    select 1 from carvio_telemetry.config where name = 'gateway'
      and secret_hash = encode(extensions.digest(p_key, 'sha256'), 'hex')
  ) then
    raise insufficient_privilege using message = 'Telemetry gateway required';
  end if;
end;
$$;
revoke all on function carvio_telemetry.require_country_gateway(text) from public;

create function public.carvio_collect_account_country(
  p_key text, p_actor uuid, p_events jsonb, p_country text, p_test boolean
) returns void language plpgsql security definer set search_path = '' as $$
begin
  perform carvio_telemetry.require_country_gateway(p_key);
  if p_actor is null or jsonb_typeof(p_events) is distinct from 'array' then
    raise invalid_parameter_value;
  end if;
  if jsonb_array_length(p_events) not between 1 and 25 then
    raise invalid_parameter_value;
  end if;

  insert into carvio_telemetry.account_country_events (id, actor_key, kind, country, is_test)
  select event.id, extensions.hmac(p_actor::text, p_key, 'sha256'), event.kind, p_country, p_test
  from jsonb_to_recordset(p_events) as event(id uuid, kind text)
  on conflict (id) do nothing;

  delete from carvio_telemetry.account_country_events
  where id in (select id from carvio_telemetry.account_country_events where created_at < now() - interval '90 days' limit 100);
end;
$$;

create function public.carvio_country_activity(p_key text, p_day date, p_test boolean)
returns table (
  country text, guest_visitors bigint, signed_visitors bigint,
  guest_active bigint, signed_active bigint, searches bigint, source_opens bigint,
  saves bigint, tool_opens bigint, tool_completions bigint, workspace_actions bigint
)
language plpgsql stable security definer set search_path = '' as $$
declare
  starts_at timestamptz := p_day::timestamp at time zone 'Asia/Jerusalem';
  ends_at timestamptz := (p_day + 1)::timestamp at time zone 'Asia/Jerusalem';
begin
  perform carvio_telemetry.require_country_gateway(p_key);
  return query
  with timeline as (
    select e.country as code, false as signed, e.visitor_id::text as actor,
      case e.event_name
        when 'guest_visit' then 'visit' when 'search_submitted' then 'search'
        when 'search_opened_by_source' then 'source_open' when 'opportunity_saved' then 'save'
        when 'career_tool_opened' then 'tool_open'
      end as kind
    from carvio_telemetry.events e
    join carvio_telemetry.visitors v on v.id = e.visitor_id
    where e.created_at >= starts_at and e.created_at < ends_at and v.is_test = p_test
    union all
    select e.country, true, encode(e.actor_key, 'hex'), e.kind
    from carvio_telemetry.account_country_events e
    where e.created_at >= starts_at and e.created_at < ends_at and e.is_test = p_test
  )
  select t.code,
    count(distinct t.actor) filter (where not signed and kind = 'visit'),
    count(distinct t.actor) filter (where signed and kind = 'visit'),
    count(distinct t.actor) filter (where not signed and kind <> 'visit'),
    count(distinct t.actor) filter (where signed and kind <> 'visit'),
    count(*) filter (where kind = 'search'),
    count(*) filter (where kind = 'source_open'),
    count(*) filter (where kind = 'save'),
    count(*) filter (where kind = 'tool_open'),
    count(*) filter (where kind = 'tool_completion'),
    count(*) filter (where kind in ('application', 'workspace_action'))
  from timeline t
  where kind is not null
  group by t.code
  order by t.code nulls last;
end;
$$;

revoke all on function public.carvio_collect_guest_country(text,uuid,text,jsonb,text,boolean,uuid,text) from public, authenticated;
revoke all on function public.carvio_collect_account_country(text,uuid,jsonb,text,boolean) from public, authenticated;
revoke all on function public.carvio_country_activity(text,date,boolean) from public, authenticated;
grant execute on function public.carvio_collect_guest_country(text,uuid,text,jsonb,text,boolean,uuid,text) to anon;
grant execute on function public.carvio_collect_account_country(text,uuid,jsonb,text,boolean) to anon;
grant execute on function public.carvio_country_activity(text,date,boolean) to anon;

create table carvio_telemetry.country_report_admins (
  user_id uuid primary key references auth.users(id) on delete cascade
);
alter table carvio_telemetry.country_report_admins enable row level security;
revoke all on carvio_telemetry.country_report_admins from public, anon, authenticated;

create function public.carvio_country_admin_access() returns boolean
language sql stable security definer set search_path = '' as $admin$
  select exists (
    select 1 from carvio_telemetry.country_report_admins a
    join auth.users u on u.id = a.user_id
    where a.user_id = auth.uid()
      and u.email_confirmed_at is not null and not u.is_anonymous
  );
$admin$;
revoke all on function public.carvio_country_admin_access() from public, anon;
grant execute on function public.carvio_country_admin_access() to authenticated;$captured$;
end
$parity$;
