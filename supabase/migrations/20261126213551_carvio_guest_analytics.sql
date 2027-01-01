-- Parity capture: ledger version 20261126213551 (carvio_guest_analytics)
--
-- This version exists in the hosted project's supabase_migrations ledger but had no file
-- in supabase/migrations, so the schema could not be rebuilt from the repository. The
-- statements below are the exact text the ledger records for this version; nothing was
-- re-derived or re-applied to the hosted database.
--
-- created_by in the ledger: matanbahat@gmail.com
--
-- Guarded: when the ledger already records this version the block returns without
-- running anything, so applying this file to an already-migrated database is a no-op.

do $parity$
begin
  if exists (select 1 from supabase_migrations.schema_migrations where version = '20261126213551') then
    raise notice 'parity 20261126213551: already recorded in schema_migrations, nothing to do';
    return;
  end if;
  execute $captured$-- Additive, private telemetry storage. No privileges on existing application tables change.
create schema if not exists carvio_telemetry;
revoke all on schema carvio_telemetry from public;
create table carvio_telemetry.config(name text primary key, secret_hash text not null);
create table carvio_telemetry.visitors(
 id uuid primary key, user_id uuid references auth.users(id) on delete set null,
 first_seen timestamptz not null default now(), last_seen timestamptz not null default now(),
 last_visit timestamptz, linked_at timestamptz, signup_conversion boolean not null default false,
 is_test boolean not null default false
);
create unique index guest_signup_once on carvio_telemetry.visitors(user_id) where signup_conversion and user_id is not null;
create table carvio_telemetry.events(
 id uuid primary key, visitor_id uuid not null references carvio_telemetry.visitors(id) on delete cascade,
 event_name text not null check(event_name in ('guest_visit','search_submitted','search_opened_by_source','return_visit')),
 source_type text check(source_type in ('linkedin','indeed','google','company','company-careers')),
 created_at timestamptz not null default now()
);
create index on carvio_telemetry.events(visitor_id,created_at);
create index on carvio_telemetry.events(created_at);
create table carvio_telemetry.limits(bucket text primary key, window_at timestamptz not null, used integer not null);
alter table carvio_telemetry.config enable row level security;
alter table carvio_telemetry.visitors enable row level security;
alter table carvio_telemetry.events enable row level security;
alter table carvio_telemetry.limits enable row level security;
revoke all on all tables in schema carvio_telemetry from public,anon,authenticated;

create function carvio_telemetry.collect(p_key text,p_guest uuid,p_action text,p_events jsonb,p_ip text,p_test boolean,p_expected uuid)
returns jsonb language plpgsql security definer set search_path='' as $$
declare actor uuid := auth.uid(); visitor carvio_telemetry.visitors%rowtype; e jsonb;
 amount integer; max_requests integer; limit_key text; requests integer; added integer:=0;
 minute_at timestamptz:=date_trunc('minute',now()); was_return boolean; row_id uuid;
begin
 if length(p_key)<40 or not exists(select 1 from carvio_telemetry.config where name='gateway' and secret_hash=encode(extensions.digest(p_key,'sha256'),'hex')) then
  raise insufficient_privilege using message='Telemetry gateway required';
 end if;
 if p_action not in ('bootstrap','events','identify') or p_guest is null or p_ip !~ '^[a-f0-9]{64}$'
  or jsonb_typeof(p_events)<>'array' or jsonb_array_length(p_events)>10 then raise invalid_parameter_value; end if;
 -- Shared database counters: cannot be bypassed by selecting another serverless instance.
 foreach limit_key in array array['global','ip:'||p_ip,'visitor:'||p_guest::text] loop
  max_requests:=case when limit_key='global' then 600 when limit_key like 'ip:%' then 120 else 60 end;
  insert into carvio_telemetry.limits values(limit_key,minute_at,1)
  on conflict(bucket) do update set used=case when carvio_telemetry.limits.window_at=minute_at then carvio_telemetry.limits.used+1 else 1 end,window_at=minute_at returning used into requests;
  if requests>max_requests then return jsonb_build_object('limited',true); end if;
 end loop;
 delete from carvio_telemetry.limits where window_at<now()-interval '1 hour';
 -- Bounded cleanup; no raw IP, UA, URL, query, email or CV text is stored.
 delete from carvio_telemetry.events where id in(select id from carvio_telemetry.events where created_at<now()-interval '90 days' limit 100);
 delete from carvio_telemetry.visitors where id in(select id from carvio_telemetry.visitors where last_seen<now()-interval '180 days' limit 20);
 insert into carvio_telemetry.visitors(id,is_test) values(p_guest,p_test) on conflict do nothing;
 select * into visitor from carvio_telemetry.visitors where id=p_guest for update;
 if visitor.is_test<>p_test then return jsonb_build_object('rotate',true); end if;
 if visitor.user_id is not null and visitor.user_id is distinct from actor then return jsonb_build_object('rotate',true); end if;
 if p_action='identify' and (actor is null or actor is distinct from p_expected) then raise insufficient_privilege using message='Verified identity required'; end if;
 foreach e in array array(select value from jsonb_array_elements(p_events)) loop
  -- Defense in depth behind the server validator, not an arbitrary JSON ingestion function.
  if e->>'id' !~* '^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$'
   or e->>'eventName' not in ('guest_visit','search_submitted','search_opened_by_source','return_visit')
   or (e->>'eventName'='search_opened_by_source' and coalesce(e->>'sourceType','') not in ('linkedin','indeed','google','company','company-careers')) then raise invalid_parameter_value; end if;
  if e->>'eventName'='return_visit' then continue; end if; -- Returns are determined by server time, never by client claims.
  row_id:=(e->>'id')::uuid;
  if exists(select 1 from carvio_telemetry.events where id=row_id) then continue; end if;
  if e->>'eventName'='guest_visit' then
   if visitor.last_visit is not null and visitor.last_seen>now()-interval '30 minutes' then continue; end if;
   was_return:=visitor.last_visit is not null;
   update carvio_telemetry.visitors set last_visit=now() where id=p_guest;
   visitor.last_visit:=now();
   if was_return then insert into carvio_telemetry.events(id,visitor_id,event_name) values(md5(row_id::text||':return')::uuid,p_guest,'return_visit') on conflict do nothing; end if;
  end if;
  insert into carvio_telemetry.events(id,visitor_id,event_name,source_type)
   values(row_id,p_guest,e->>'eventName',case when e->>'eventName'='search_opened_by_source' then e->>'sourceType' end) on conflict do nothing;
  get diagnostics amount=row_count; added:=added+amount;
 end loop;
 if p_action<>'bootstrap' then update carvio_telemetry.visitors set last_seen=now() where id=p_guest; end if;
 if p_action='identify' then
  begin
  update carvio_telemetry.visitors set user_id=actor,linked_at=coalesce(linked_at,now()),
   signup_conversion=case when user_id is null then exists(select 1 from auth.users u where u.id=actor and u.created_at>=visitor.first_seen)
    and exists(select 1 from carvio_telemetry.events where visitor_id=p_guest)
    and not exists(select 1 from carvio_telemetry.visitors v where v.user_id=actor and v.signup_conversion and v.id<>p_guest) else signup_conversion end
   where id=p_guest and (user_id is null or user_id=actor);
  exception when unique_violation then
   update carvio_telemetry.visitors set user_id=actor,linked_at=coalesce(linked_at,now()),signup_conversion=false where id=p_guest and user_id is null;
  end;
 end if;
 return jsonb_build_object('accepted',added);
end $$;
revoke all on function carvio_telemetry.collect(text,uuid,text,jsonb,text,boolean,uuid) from public;
grant usage on schema carvio_telemetry to anon,authenticated;
grant execute on function carvio_telemetry.collect(text,uuid,text,jsonb,text,boolean,uuid) to anon,authenticated;
-- Invoker wrapper only. The privileged implementation is outside exposed schemas,
-- requires a server-only gateway credential, checks ownership and enforces quotas.
create function public.carvio_collect_guest(p_key text,p_guest uuid,p_action text,p_events jsonb,p_ip text,p_test boolean default false,p_expected uuid default null)
returns jsonb language sql security invoker set search_path='' as $$
 select carvio_telemetry.collect(p_key,p_guest,p_action,p_events,p_ip,p_test,p_expected);
$$;
revoke all on function public.carvio_collect_guest(text,uuid,text,jsonb,text,boolean,uuid) from public;
grant execute on function public.carvio_collect_guest(text,uuid,text,jsonb,text,boolean,uuid) to anon,authenticated;

insert into carvio_telemetry.config(name,secret_hash) values('gateway','5f02ed4e3ce85dc433979baac838e17daef64ed8a77c8b1ca9d9e6a4e45941aa');$captured$;
end
$parity$;
