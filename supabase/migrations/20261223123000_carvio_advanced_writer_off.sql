-- Parity capture: ledger version 20261223123000 (carvio_advanced_writer_off)
--
-- This version exists in the hosted project's supabase_migrations ledger but had no file
-- in supabase/migrations, so the schema could not be rebuilt from the repository. The
-- statements below are the exact text the ledger records for this version; nothing was
-- re-derived or re-applied to the hosted database.
--
-- created_by in the ledger: None
--
-- Guarded: when the ledger already records this version the block returns without
-- running anything, so applying this file to an already-migrated database is a no-op.

do $parity$
begin
  if exists (select 1 from supabase_migrations.schema_migrations where version = '20261223123000') then
    raise notice 'parity 20261223123000: already recorded in schema_migrations, nothing to do';
    return;
  end if;
  execute $captured$-- Proposed next writer phase, local tests only. No activation or new app-role grants.
create function carvio_telemetry.store_advanced_search(
 p_event uuid,p_actor_key bytea,p_actor_type text,p_test boolean,p_at timestamptz,p_entry_country text,p_fields jsonb
) returns void language plpgsql set search_path='' as $store$
declare
 role_record carvio_telemetry.advanced_search_roles%rowtype;
 inserted int;
begin
 if jsonb_typeof(p_fields) is distinct from 'object' or octet_length(p_fields::text)>1400 or p_fields->>'nonce' is null then return; end if;
 if p_fields->>'role' is not null then
  select * into role_record from carvio_telemetry.advanced_search_roles where canonical_role=(p_fields->>'role');
  if not found then return; end if;
 end if;
 insert into carvio_telemetry.advanced_search_facts(
  search_id,event_id,proof_nonce,actor_key,actor_type,is_test,reported_at,visitor_country,search_country,region,country_selection,
  role_key,family,seniority,query_language,result_state,total_count,shown_count,direct_count,company_count,elapsed_ms,
  work_model,employment_type,industry,seniority_filter,date_filter,radius_km,has_skill_requirements,has_exclusions
 ) values (
  p_event,p_event,(p_fields->>'nonce')::uuid,p_actor_key,p_actor_type,p_test,p_at,p_entry_country,p_fields->>'searchCountry',p_fields->>'region',p_fields->>'selection',
  role_record.role_key,coalesce(role_record.family,'other'),p_fields->>'seniority',p_fields->>'language',p_fields->>'state',
  (p_fields->>'total')::integer,null,(p_fields->>'direct')::integer,(p_fields->>'companies')::integer,(p_fields->>'elapsedMs')::integer,
  p_fields->>'workModel',p_fields->>'employment',p_fields->>'industry',p_fields->>'requestedSeniority',p_fields->>'datePosted',
  (p_fields->>'radiusKm')::integer,(p_fields->>'skillsRequired')::boolean,(p_fields->>'hasExclusions')::boolean
 ) on conflict do nothing;
 get diagnostics inserted=row_count;
 if inserted=1 then
  insert into carvio_telemetry.advanced_funnel_facts(event_id,actor_key,actor_type,stage,occurred_at,is_test)
  values(p_event,p_actor_key,p_actor_type,3,p_at,p_test) on conflict do nothing;
 end if;
exception when data_exception or integrity_constraint_violation then
 -- A malformed enrichment never changes the canonical legacy event. Do not log its fields.
 raise log 'CARVIO advanced search metadata rejected, SQLSTATE %', SQLSTATE;
end;
$store$;
revoke all on function carvio_telemetry.store_advanced_search(uuid,bytea,text,boolean,timestamptz,text,jsonb) from public,anon,authenticated,service_role;

create function carvio_telemetry.store_advanced_visit(
 p_event uuid,p_actor_key bytea,p_actor_type text,p_test boolean,p_at timestamptz,p_entry_country text,p_fields jsonb
) returns void language plpgsql set search_path='' as $visit$
declare
 first_visit boolean;
 inserted int;
begin
 if jsonb_typeof(p_fields) is distinct from 'object' or octet_length(p_fields::text)>800 then return; end if;
 first_visit:=not exists(select 1 from carvio_telemetry.advanced_visit_facts v
  where v.actor_type=p_actor_type and v.actor_key=p_actor_key and v.is_test=p_test);
 insert into carvio_telemetry.advanced_visit_facts(event_id,session_id,actor_key,actor_type,is_test,seen_at,visitor_country,
  browser_language,device,acquisition_source,landing,attribution_confidence,campaign_key,first_eligible_visit)
 values(p_event,p_event,p_actor_key,p_actor_type,p_test,p_at,p_entry_country,p_fields->>'language',p_fields->>'device',
  p_fields->>'source',p_fields->>'landing',p_fields->>'confidence',(p_fields->>'campaignKey')::smallint,first_visit)
 on conflict do nothing;
 get diagnostics inserted=row_count;
 if inserted=0 and first_visit then
  -- Unique first actor raced another accepted session. Preserve this visit, not a second first visit.
  insert into carvio_telemetry.advanced_visit_facts(event_id,session_id,actor_key,actor_type,is_test,seen_at,visitor_country,
   browser_language,device,acquisition_source,landing,attribution_confidence,campaign_key,first_eligible_visit)
  values(p_event,p_event,p_actor_key,p_actor_type,p_test,p_at,p_entry_country,p_fields->>'language',p_fields->>'device',
   p_fields->>'source',p_fields->>'landing',p_fields->>'confidence',(p_fields->>'campaignKey')::smallint,false)
  on conflict do nothing;
 end if;
exception when data_exception or integrity_constraint_violation then
 raise log 'CARVIO visit metadata rejected, SQLSTATE %', SQLSTATE;
end;
$visit$;
revoke all on function carvio_telemetry.store_advanced_visit(uuid,bytea,text,boolean,timestamptz,text,jsonb) from public,anon,authenticated,service_role;

create function carvio_telemetry.update_advanced_visit_activity(p_actor_key bytea,p_actor_type text,p_test boolean,p_fields jsonb)
returns void language plpgsql set search_path='' as $active$
declare
 seconds int;
begin
 if jsonb_typeof(p_fields) is distinct from 'object' or octet_length(p_fields::text)>200 then return; end if;
 seconds:=(p_fields->>'activeSeconds')::integer;
 update carvio_telemetry.advanced_visit_facts f set active_seconds=greatest(f.active_seconds,seconds)
 where f.session_id=(p_fields->>'sessionId')::uuid and f.actor_key=p_actor_key and f.actor_type=p_actor_type and f.is_test=p_test
  and f.report_day=(clock_timestamp() at time zone 'Asia/Jerusalem')::date
  and seconds between 1 and least(86400,extract(epoch from (clock_timestamp()-f.seen_at))::integer+60)
  and (f.active_seconds is null or f.active_seconds<seconds);
exception when data_exception or integrity_constraint_violation then
 raise log 'CARVIO active-time sample rejected, SQLSTATE %', SQLSTATE;
end;
$active$;
revoke all on function carvio_telemetry.update_advanced_visit_activity(bytea,text,boolean,jsonb) from public,anon,authenticated,service_role;

create function carvio_telemetry.record_advanced_search_step(p_event uuid,p_actor_key bytea,p_actor_type text,p_test boolean,p_fields jsonb)
returns void language plpgsql set search_path='' as $step$
declare
 code int;
 search_ref uuid;
 shown int;
 observed_at timestamptz:=clock_timestamp();
begin
 if jsonb_typeof(p_fields) is distinct from 'object' or octet_length(p_fields::text)>400 then return; end if;
 if p_fields->>'step'='search_start' then code:=2;
 elsif p_fields->>'step'='results_viewed' then
  code:=4;
  search_ref:=(p_fields->>'searchId')::uuid;
  if not exists(select 1 from carvio_telemetry.advanced_search_facts f where f.search_id=search_ref
   and f.actor_key=p_actor_key and f.actor_type=p_actor_type and f.is_test=p_test and f.reported_at>=observed_at-interval '15 minutes') then return; end if;
  shown:=(p_fields->>'shown')::integer;
  if shown between 0 and 50 then
   update carvio_telemetry.advanced_search_facts f set shown_count=greatest(f.shown_count,shown)
   where f.search_id=search_ref and f.result_state='indexed' and shown<=f.total_count and (f.shown_count is null or f.shown_count<shown);
  end if;
 else return; end if;
 insert into carvio_telemetry.advanced_funnel_facts(event_id,actor_key,actor_type,stage,occurred_at,is_test)
 values(p_event,p_actor_key,p_actor_type,code,observed_at,p_test) on conflict do nothing;
exception when data_exception or integrity_constraint_violation then
 raise log 'CARVIO search funnel step rejected, SQLSTATE %', SQLSTATE;
end;
$step$;
revoke all on function carvio_telemetry.record_advanced_search_step(uuid,bytea,text,boolean,jsonb) from public,anon,authenticated,service_role;

-- Owner-only helper reached behind the existing gateway RPC. The same gateway key,
-- authority, rate limits and signed cookie are checked by the former collector.
create function carvio_telemetry.capture_guest_advanced_metadata(p_key text,p_guest uuid,p_events jsonb,p_test boolean)
returns void language plpgsql security definer set search_path='' as $guest$
declare
 item jsonb;
 canonical carvio_telemetry.events%rowtype;
 entry_country text;
 active_since timestamptz;
begin
 perform carvio_telemetry.require_country_gateway(p_key);
 select case when p_test and s.test_enabled then s.test_from when not p_test and s.live_enabled then s.live_from end into active_since
  from carvio_telemetry.advanced_search_runtime s where s.singleton;
 if active_since is null
  or jsonb_typeof(p_events) is distinct from 'array' or jsonb_array_length(p_events)>10
  or not exists(select 1 from carvio_telemetry.visitors v where v.id=p_guest and v.is_test=p_test and v.user_id is null) then return; end if;
 for item in select e.value from jsonb_array_elements(p_events) e where e.value?'entry' and e.value->>'eventName'='guest_visit' loop
  select * into canonical from carvio_telemetry.events e
   where e.id=(item->>'id')::uuid and e.visitor_id=p_guest and e.event_name='guest_visit' and e.created_at>=greatest(active_since,now()-interval '15 minutes');
  if not found then continue; end if;
  perform carvio_telemetry.store_advanced_visit(canonical.id,extensions.hmac('carvio:guest-report-actor:'||p_guest::text,p_key,'sha256'),
   'guest',p_test,canonical.created_at,canonical.country,item->'entry');
 end loop;
 for item in select e.value from jsonb_array_elements(p_events) e where e.value?'advanced' and e.value->>'eventName'='search_submitted' loop
  select * into canonical from carvio_telemetry.events e
   where e.id=(item->>'id')::uuid and e.visitor_id=p_guest and e.event_name='search_submitted'
    and e.created_at>=greatest(active_since,now()-interval '15 minutes');
  if not found then continue; end if;
  select e.country into entry_country from carvio_telemetry.events e where e.visitor_id=p_guest and e.event_name='guest_visit'
   and e.created_at<=canonical.created_at and e.created_at>=canonical.created_at-interval '30 minutes'
   order by e.created_at desc limit 1;
  perform carvio_telemetry.store_advanced_search(canonical.id,extensions.hmac('carvio:guest-report-actor:'||p_guest::text,p_key,'sha256'),
   'guest',p_test,canonical.created_at,entry_country,item->'advanced');
 end loop;
 for item in select e.value from jsonb_array_elements(p_events) e where e.value?'heartbeat' and e.value->>'eventName'='guest_activity_heartbeat' loop
  perform carvio_telemetry.update_advanced_visit_activity(extensions.hmac('carvio:guest-report-actor:'||p_guest::text,p_key,'sha256'),
   'guest',p_test,item->'heartbeat');
 end loop;
 for item in select e.value from jsonb_array_elements(p_events) e where e.value?'searchStep' and e.value->>'eventName' in ('search_started','search_results_viewed') loop
  perform carvio_telemetry.record_advanced_search_step((item->>'id')::uuid,extensions.hmac('carvio:guest-report-actor:'||p_guest::text,p_key,'sha256'),
   'guest',p_test,item->'searchStep');
 end loop;
end;
$guest$;
revoke all on function carvio_telemetry.capture_guest_advanced_metadata(text,uuid,jsonb,boolean) from public,anon,authenticated,service_role;


create or replace function public.carvio_collect_guest_country(
 p_key text, p_guest uuid, p_action text, p_events jsonb, p_ip text,
 p_test boolean, p_expected uuid, p_country text
) returns jsonb language plpgsql security definer set search_path='' as $guest_wrapper$
declare
 collected jsonb;
 legacy_events jsonb:=p_events;
 active_since timestamptz;
begin
 perform set_config('carvio.event_country',coalesce(p_country,''),true);
 -- Keep the ordinary path to the canonical validator and collector identical.
 if p_action is distinct from 'events' or not coalesce((p_events @? '$[*].advanced' or p_events @? '$[*].entry' or p_events @? '$[*].heartbeat' or p_events @? '$[*].searchStep'),false) then
  return carvio_telemetry.collect(p_key,p_guest,p_action,p_events,p_ip,p_test,p_expected);
 end if;
 perform carvio_telemetry.require_country_gateway(p_key);
 select case when p_test and s.test_enabled then s.test_from when not p_test and s.live_enabled then s.live_from end into active_since
  from carvio_telemetry.advanced_search_runtime s where s.singleton;
 if active_since is null or now()<active_since or jsonb_typeof(p_events) is distinct from 'array' then
  return carvio_telemetry.collect(p_key,p_guest,p_action,p_events,p_ip,p_test,p_expected);
 end if;
 if jsonb_array_length(p_events)>10 then raise invalid_parameter_value; end if;
 if p_events @? '$[*].heartbeat' or p_events @? '$[*].searchStep' then
  select coalesce(jsonb_agg(e.value order by e.ord),'[]'::jsonb) into legacy_events from jsonb_array_elements(p_events) with ordinality e(value,ord)
   where (e.value->>'eventName') not in ('guest_activity_heartbeat','search_started','search_results_viewed') or e.value->>'eventName' is null;
 end if;
 collected:=carvio_telemetry.collect(p_key,p_guest,p_action,legacy_events,p_ip,p_test,p_expected);
 if p_action='events' and collected?'accepted' and (p_events @? '$[*].advanced' or p_events @? '$[*].entry' or p_events @? '$[*].heartbeat' or p_events @? '$[*].searchStep') then
  begin
   perform carvio_telemetry.capture_guest_advanced_metadata(p_key,p_guest,p_events,p_test);
  exception when others then
   raise log 'CARVIO guest search enrichment failed, SQLSTATE %', SQLSTATE;
  end;
 end if;
 return collected;
end;
$guest_wrapper$;

-- The old invoker wrapper granted service_role EXECUTE by project defaults, but the
-- role could not use the private schema, so it could not execute it successfully.
-- Prevent the switch to SECURITY DEFINER from silently widening effective access.
revoke execute on function public.carvio_collect_guest_country(text,uuid,text,jsonb,text,boolean,uuid,text) from public,authenticated,service_role;

create or replace function public.carvio_collect_account_country(
 p_key text,p_actor uuid,p_events jsonb,p_country text,p_test boolean
) returns void language plpgsql security definer set search_path='' as $account$
declare
 item jsonb;
 canonical carvio_telemetry.account_country_events%rowtype;
 actor_scope bytea;
 entry_country text;
 active_since timestamptz;
begin
 perform carvio_telemetry.require_country_gateway(p_key);
 if p_actor is null or jsonb_typeof(p_events) is distinct from 'array' then raise invalid_parameter_value; end if;
 if jsonb_array_length(p_events) not between 1 and 25 then raise invalid_parameter_value; end if;
 actor_scope:=extensions.hmac(p_actor::text,p_key,'sha256');
 if p_events @? '$[*].advanced' or p_events @? '$[*].entry' or p_events @? '$[*].heartbeat' or p_events @? '$[*].searchStep' then
  select case when p_test and s.test_enabled then s.test_from when not p_test and s.live_enabled then s.live_from end into active_since
   from carvio_telemetry.advanced_search_runtime s where s.singleton;
 end if;
 insert into carvio_telemetry.account_country_events(id,actor_key,kind,country,is_test)
 select event.id,actor_scope,event.kind,p_country,p_test
 from jsonb_to_recordset(p_events) as event(id uuid,kind text) where active_since is null or now()<active_since or event.kind not in ('advanced_heartbeat','advanced_search_step') or event.kind is null on conflict(id) do nothing;
 delete from carvio_telemetry.account_country_events
 where id in(select id from carvio_telemetry.account_country_events where created_at<now()-interval '90 days' limit 100);
 if p_events @? '$[*].advanced' or p_events @? '$[*].entry' or p_events @? '$[*].heartbeat' or p_events @? '$[*].searchStep' then
  begin
   if active_since is null or now()<active_since then return; end if;
   for item in select e.value from jsonb_array_elements(p_events) e where e.value?'entry' and e.value->>'kind'='visit' loop
    select * into canonical from carvio_telemetry.account_country_events e
     where e.id=(item->>'id')::uuid and e.actor_key=actor_scope and e.is_test=p_test and e.kind='visit'
      and e.created_at>=greatest(active_since,now()-interval '15 minutes');
    if not found then continue; end if;
    perform carvio_telemetry.store_advanced_visit(canonical.id,actor_scope,'account',p_test,canonical.created_at,canonical.country,item->'entry');
   end loop;
   for item in select e.value from jsonb_array_elements(p_events) e where e.value?'advanced' and e.value->>'kind'='search' loop
    select * into canonical from carvio_telemetry.account_country_events e
     where e.id=(item->>'id')::uuid and e.actor_key=actor_scope and e.is_test=p_test and e.kind='search'
      and e.created_at>=greatest(active_since,now()-interval '15 minutes');
    if not found then continue; end if;
    select e.country into entry_country from carvio_telemetry.account_country_events e
     where e.id=(item->'advanced'->>'entryId')::uuid and e.actor_key=actor_scope and e.is_test=p_test and e.kind='visit'
      and e.created_at<=canonical.created_at;
    perform carvio_telemetry.store_advanced_search(canonical.id,actor_scope,'account',p_test,canonical.created_at,entry_country,item->'advanced');
   end loop;
   for item in select e.value from jsonb_array_elements(p_events) e where e.value?'heartbeat' and e.value->>'kind'='advanced_heartbeat' loop
    perform carvio_telemetry.update_advanced_visit_activity(actor_scope,'account',p_test,item->'heartbeat');
   end loop;
   for item in select e.value from jsonb_array_elements(p_events) e where e.value?'searchStep' and e.value->>'kind'='advanced_search_step' loop
    perform carvio_telemetry.record_advanced_search_step((item->>'id')::uuid,actor_scope,'account',p_test,item->'searchStep');
   end loop;
  exception when others then
   raise log 'CARVIO account search enrichment failed, SQLSTATE %', SQLSTATE;
  end;
 end if;
end;
$account$;$captured$;
end
$parity$;
