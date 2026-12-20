begin;

-- Separate verifier for the one isolated Preview. The legacy gateway row is untouched.
-- Provision the SHA-256 digest out of band in carvio-dev only, never in this file.
create function carvio_telemetry.require_funnel_gateway(p_key text, p_test boolean) returns void
language plpgsql stable security definer set search_path = '' as $$
begin
  if p_test is false then
    perform carvio_telemetry.require_country_gateway(p_key);
  elsif p_test is true and p_key is not null and length(p_key) >= 40 and exists (
    select 1 from carvio_telemetry.config where name = 'funnel_preview_gateway'
      and secret_hash = encode(extensions.digest(p_key, 'sha256'), 'hex')
  ) then
    return;
  else
    raise insufficient_privilege using message = 'Funnel gateway required';
  end if;
end;
$$;
revoke all on function carvio_telemetry.require_funnel_gateway(text,boolean) from public, anon, authenticated;

-- Shared acceptance vocabulary for Phase 2. No browser-supplied dimensions.
create function carvio_telemetry.phase2_stage_catalog()
returns table(stage text, audience text) language sql immutable set search_path = '' as $$
  values ('contextual_tool_impression','both'),
    ('contextual_tool_opened','both'),
    ('tool_started','both'),
    ('tool_completed','both'),
    ('autofill_used','both'),
    ('job_radar_offer_viewed','both'),
    ('job_radar_offer_dismissed','both'),
    ('job_radar_opt_in_success','account'),
    ('job_radar_opt_in_failed','account'),
    ('whatsapp_channel_clicked','both'),
    ('returning_user_home_viewed','both'),
    ('new_jobs_since_last_visit_viewed','both'),
    ('recommended_action_clicked','both'),
    ('recommended_action_completed','both'),
    ('continue_previous_activity','both'),
    ('application_status_updated','both'),
    ('follow_up_created','both');
$$;
revoke all on function carvio_telemetry.phase2_stage_catalog() from public, anon, authenticated;

-- Restricted to the existing gateway and country-report admins. Nothing is backfilled.
create table carvio_telemetry.growth_accounts (
  event_id uuid primary key,
  account_id uuid not null references auth.users(id) on delete cascade,
  is_test boolean not null,
  event_name text not null check (event_name in (
    'phase2_contextual_tool_impression','phase2_contextual_tool_opened','phase2_tool_started','phase2_tool_completed','phase2_autofill_used','phase2_job_radar_offer_viewed','phase2_job_radar_offer_dismissed','phase2_job_radar_opt_in_success','phase2_job_radar_opt_in_failed','phase2_whatsapp_channel_clicked','phase2_returning_user_home_viewed','phase2_new_jobs_since_last_visit_viewed','phase2_recommended_action_clicked','phase2_recommended_action_completed','phase2_continue_previous_activity','phase2_application_status_updated','phase2_follow_up_created',
    'landing_view','search_started','phase1_search_submitted','show_more_clicked','save_clicked','auth_prompt_viewed','auth_started','auth_cancelled','auth_failed','return_to_results',
    'session_started','return_visit','search_submitted','search_opened_by_source','radar_visit_verified',
    'career_tool_opened','job_opened','job_saved','opportunity_saved','application_created',
    'application_updated','application_status_updated','application_action_completed','marked_applied',
    'interview_recorded','recommendation_completed','follow_up_completed','cv_analysis_completed',
    'cv_flow_completed','cv_exported','interview_answer_checked','indexed_search_concrete','indexed_search_empty'
  )),
  recorded_at timestamptz not null default statement_timestamp(),
  channel text check (channel in ('direct','linkedin','facebook','meta','whatsapp','community','search','referral','email','telegram'))
);
create index growth_accounts_window on carvio_telemetry.growth_accounts(is_test, recorded_at);
create index growth_accounts_account on carvio_telemetry.growth_accounts(account_id, is_test, recorded_at);
alter table carvio_telemetry.growth_accounts enable row level security;
revoke all on carvio_telemetry.growth_accounts from public, anon, authenticated;

-- Store only verified account IDs. Report admins are excluded as operators even if not listed here.
create table carvio_telemetry.growth_internal_accounts (
  account_id uuid primary key references auth.users(id) on delete cascade
);
alter table carvio_telemetry.growth_internal_accounts enable row level security;
revoke all on carvio_telemetry.growth_internal_accounts from public, anon, authenticated;

-- The deployment operator sets this only after validating production capture and the QA roster.
-- No row (or a future time) means reportable coverage is not established.
create table carvio_telemetry.growth_coverage (
  is_test boolean primary key,
  starts_at timestamptz not null,
  indexed_search_starts_at timestamptz,
  phase1_observed_starts_at timestamptz,
  phase2_observed_starts_at timestamptz,
  phase2_verified_stages text[] not null default '{}',
  funnel_starts_at timestamptz
);
alter table carvio_telemetry.growth_coverage enable row level security;
revoke all on carvio_telemetry.growth_coverage from public, anon, authenticated;

create function carvio_telemetry.growth_account_eligible(p_actor uuid) returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (
    select 1 from auth.users u where u.id = p_actor and u.email_confirmed_at is not null
      and not u.is_anonymous
      and lower(btrim(coalesce(u.email,''))) !~ '^carvio[.]team([+][^@[:space:]]+)?@gmail[.]com$'
      and not exists (select 1 from carvio_telemetry.growth_internal_accounts i where i.account_id = u.id)
      and not exists (select 1 from carvio_telemetry.country_report_admins a where a.user_id = u.id)
  );
$$;
revoke all on function carvio_telemetry.growth_account_eligible(uuid) from public, anon, authenticated;

create function public.carvio_collect_growth_accounts(p_key text, p_actor uuid, p_ids uuid[], p_test boolean)
returns void language plpgsql security definer set search_path = '' as $$
begin
  perform carvio_telemetry.require_funnel_gateway(p_key,p_test);
  if p_test is null or p_ids is null or cardinality(p_ids) not between 1 and 25 then
    raise invalid_parameter_value;
  end if;
  if not carvio_telemetry.growth_account_eligible(p_actor) then return; end if;
  -- Only accept recent owned events already acknowledged in the account database.
  -- Never copy user-supplied properties, timestamps, URLs, IPs, or free text.
  insert into carvio_telemetry.growth_accounts (event_id, account_id, event_name, is_test, channel)
  select e.id, e.user_id,
    case when e.event_name = 'search_completed' then
      case when e.properties->'usableResult' = 'true'::jsonb then 'indexed_search_concrete' else 'indexed_search_empty' end
    else e.event_name end,
    p_test,
    case when e.event_name = 'session_started' and e.properties->>'channel' in
      ('direct','linkedin','facebook','meta','whatsapp','community','search','referral','email','telegram')
      then e.properties->>'channel' else null end
    from public.product_events e
   where e.user_id = p_actor and e.id = any(p_ids)
     and e.created_at between statement_timestamp() - interval '1 hour' and statement_timestamp()
     and (e.event_name in (
       'session_started','return_visit','search_submitted','search_opened_by_source',
       'career_tool_opened','job_opened','job_saved','opportunity_saved','application_created',
       'application_updated','application_status_updated','application_action_completed','marked_applied',
       'interview_recorded','recommendation_completed','follow_up_completed','cv_analysis_completed',
       'cv_flow_completed','cv_exported','interview_answer_checked'
     ) or (p_test is true and exists (select 1 from carvio_telemetry.phase2_stage_catalog() st
       where e.event_name = 'phase2_' || st.stage))
       or (p_test is true and e.event_name in ('landing_view','search_started','phase1_search_submitted','show_more_clicked','save_clicked','auth_prompt_viewed','auth_started','auth_cancelled','auth_failed','return_to_results'))
       or (e.event_name = 'radar_visit_verified' and e.properties->>'method' = 'job_radar')
       or (e.event_name = 'search_completed' and e.properties->>'screen' = 'israel_jobs_index'
       and jsonb_typeof(e.properties->'usableResult') = 'boolean'))
  on conflict (event_id) do nothing;
  delete from carvio_telemetry.growth_accounts where event_id in (
    select event_id from carvio_telemetry.growth_accounts
     where is_test = p_test and recorded_at < statement_timestamp() - interval '100 days' limit 100
  );
end;
$$;
revoke all on function public.carvio_collect_growth_accounts(text,uuid,uuid[],boolean) from public, authenticated;
grant execute on function public.carvio_collect_growth_accounts(text,uuid,uuid[],boolean) to anon;

create function public.carvio_growth_account_report(p_key text, p_test boolean) returns jsonb
language plpgsql stable security definer set search_path = '' as $$
declare
  stop_at timestamptz := statement_timestamp();
  coverage_start timestamptz;
  indexed_start timestamptz;
  week_start timestamptz := stop_at - interval '168 hours';
  result jsonb;
begin
  perform carvio_telemetry.require_funnel_gateway(p_key,p_test);
  if p_test is null then raise invalid_parameter_value; end if;
  select starts_at, indexed_search_starts_at into coverage_start, indexed_start
    from carvio_telemetry.growth_coverage where is_test = p_test and starts_at < stop_at;
  with eligible_events as materialized (
    select e.account_id, e.recorded_at, e.event_name,
      e.event_name in ('job_saved','opportunity_saved','application_created','application_updated','application_status_updated','application_action_completed','marked_applied','interview_recorded','recommendation_completed','follow_up_completed','cv_analysis_completed','cv_flow_completed','cv_exported','interview_answer_checked') as meaningful
    from carvio_telemetry.growth_accounts e
    where e.is_test = p_test and e.recorded_at >= greatest(coverage_start, stop_at - interval '2160 hours')
      and coverage_start is not null and e.recorded_at < stop_at
      and carvio_telemetry.growth_account_eligible(e.account_id)
  ), registrations as materialized (
    select id, email_confirmed_at as at from auth.users u
    where email_confirmed_at >= greatest(coverage_start, stop_at - interval '2160 hours')
      and email_confirmed_at < stop_at and coverage_start is not null
      and carvio_telemetry.growth_account_eligible(u.id)
  ), retention as (
    select d.day, case when coverage_start is not null then count(r.id) end as eligible,
      case when coverage_start is not null then count(r.id) filter (where exists (
        select 1 from eligible_events e where e.account_id = r.id and e.meaningful
          and e.recorded_at >= r.at + d.day * interval '24 hours'
          and e.recorded_at < r.at + (d.day + 1) * interval '24 hours'
      )) end as retained
    from (values (1),(7),(30)) d(day) left join registrations r on r.at + (d.day + 1) * interval '24 hours' <= stop_at
    group by d.day
  )
  select jsonb_build_object(
    'asOf', stop_at, 'coverageStart', coverage_start,
    'confirmedEligibleAccounts', (select count(*) from auth.users u where carvio_telemetry.growth_account_eligible(u.id)),
    'weeklyEligibleConfirmations', (select count(*) from auth.users u
      where u.email_confirmed_at >= week_start and u.email_confirmed_at < stop_at
        and carvio_telemetry.growth_account_eligible(u.id)),
    'weeklyMeaningfullyActiveJobSeekers', case when coverage_start <= week_start then
      (select count(distinct account_id) from eligible_events where meaningful and recorded_at >= week_start) end,
    'weeklyAccountsWithQualifyingActionOrConcreteSearch', case when coverage_start <= week_start and indexed_start <= week_start then
      (select count(distinct account_id) from eligible_events where (meaningful or event_name = 'indexed_search_concrete') and recorded_at >= week_start) end,
    'weeklyObservedIndexedSearches', case when coverage_start <= week_start and indexed_start <= week_start then
      (select count(*) from eligible_events where event_name in ('indexed_search_concrete','indexed_search_empty') and recorded_at >= week_start) end,
    'weeklyIndexedSearchesWithConcreteResult', case when coverage_start <= week_start and indexed_start <= week_start then
      (select count(*) from eligible_events where event_name = 'indexed_search_concrete' and recorded_at >= week_start) end,
    'weeklyReturningAccounts', case when coverage_start <= week_start then
      (select count(distinct account_id) from eligible_events where event_name = 'return_visit' and recorded_at >= week_start) end,
    'weeklyToolCompleters', case when coverage_start <= week_start then
      (select count(distinct account_id) from eligible_events where event_name in ('cv_analysis_completed','cv_flow_completed','cv_exported','interview_answer_checked') and recorded_at >= week_start) end,
    'retention', (select jsonb_agg(jsonb_build_object('day',day,'eligible',eligible,'retained',retained,
      'rate',retained::numeric / nullif(eligible,0)) order by day) from retention)
  ) into result;
  return result;
end;
$$;
revoke all on function public.carvio_growth_account_report(text,boolean) from public, authenticated;
grant execute on function public.carvio_growth_account_report(text,boolean) to anon;

-- Only allow coarse channel labels. Old rows stay unknown: there is no inferred backfill.
alter table carvio_telemetry.visitors add column growth_first_channel text,
  add column growth_last_channel text;
alter table carvio_telemetry.events add column growth_channel text;

create function carvio_telemetry.growth_set_channel() returns trigger
language plpgsql security definer set search_path = '' as $$
declare channel text := nullif(current_setting('carvio.growth_channel', true), '');
begin
  if channel is not null and new.event_name in ('guest_visit','return_visit') then
    new.growth_channel := channel;
    if new.event_name = 'guest_visit' then
      update carvio_telemetry.visitors set
        growth_first_channel = coalesce(growth_first_channel, channel),
        growth_last_channel = channel where id = new.visitor_id;
    end if;
  end if;
  return new;
end;
$$;
revoke all on function carvio_telemetry.growth_set_channel() from public, anon, authenticated;
create trigger guest_event_growth_channel before insert on carvio_telemetry.events
for each row execute function carvio_telemetry.growth_set_channel();

create function public.carvio_collect_growth_guests(
  p_key text, p_guest uuid, p_events jsonb, p_ip text, p_test boolean, p_country text, p_channel text
) returns jsonb language plpgsql security definer set search_path = '' as $$
begin
  perform carvio_telemetry.require_funnel_gateway(p_key,p_test);
  if p_test is null or (p_channel is not null and p_channel not in (
    'direct','linkedin','facebook','meta','whatsapp','community','search','referral','email','telegram'
  )) then raise invalid_parameter_value; end if;
  perform set_config('carvio.growth_channel', coalesce(p_channel, ''), true);
  return public.carvio_collect_guest_country(p_key,p_guest,'events',p_events,p_ip,p_test,null,p_country);
end;
$$;
revoke all on function public.carvio_collect_growth_guests(text,uuid,jsonb,text,boolean,text,text) from public, authenticated;
grant execute on function public.carvio_collect_growth_guests(text,uuid,jsonb,text,boolean,text,text) to anon;

create function public.carvio_growth_guest_report(p_key text, p_day date, p_test boolean) returns jsonb
language plpgsql stable security definer set search_path = '' as $$
declare
  starts_at timestamptz := p_day::timestamp at time zone 'Asia/Jerusalem';
  ends_at timestamptz := (p_day + 1)::timestamp at time zone 'Asia/Jerusalem';
  coverage_start timestamptz;
  result jsonb;
begin
  perform carvio_telemetry.require_funnel_gateway(p_key,p_test);
  if p_test is null or p_day is null then raise invalid_parameter_value; end if;
  select c.starts_at into coverage_start from carvio_telemetry.growth_coverage c where c.is_test = p_test;
  if coverage_start is null or starts_at < coverage_start or starts_at < now() - interval '89 days'
     or starts_at >= now() then return null; end if;
  select coalesce(jsonb_agg(to_jsonb(q) order by q.country nulls last, q.channel nulls last), '[]'::jsonb)
    into result from (
      select e.country, e.growth_channel as channel,
        count(distinct e.visitor_id) filter(where e.event_name = 'guest_visit') as visitors,
        count(distinct e.visitor_id) filter(where e.event_name = 'return_visit') as returning
      from carvio_telemetry.events e join carvio_telemetry.visitors v on v.id = e.visitor_id
      where v.is_test = p_test and e.created_at >= starts_at and e.created_at < ends_at
        and e.event_name in ('guest_visit','return_visit')
        and (v.user_id is null or carvio_telemetry.growth_account_eligible(v.user_id))
      group by e.country, e.growth_channel
    ) q;
  return result;
end;
$$;
revoke all on function public.carvio_growth_guest_report(text,date,boolean) from public, authenticated;
grant execute on function public.carvio_growth_guest_report(text,date,boolean) to anon;

-- Keep the existing gateway and rate limits; extend only the coarse event vocabulary.
alter table carvio_telemetry.events drop constraint allowed_guest_events;
alter table carvio_telemetry.events add constraint allowed_guest_events check(event_name in ('guest_visit','search_submitted','search_opened_by_source','return_visit','search_return_observed','job_link_pasted','job_link_review_started','opportunity_saved','job_opened','indexed_search_concrete','indexed_search_empty','first_meaningful_action','career_tool_opened','landing_cta_clicked','landing_view','search_started','phase1_search_submitted','show_more_clicked','save_clicked','auth_prompt_viewed','auth_started','auth_cancelled','auth_failed','return_to_results','phase2_contextual_tool_impression','phase2_contextual_tool_opened','phase2_tool_started','phase2_tool_completed','phase2_autofill_used','phase2_job_radar_offer_viewed','phase2_job_radar_offer_dismissed','phase2_whatsapp_channel_clicked','phase2_returning_user_home_viewed','phase2_new_jobs_since_last_visit_viewed','phase2_recommended_action_clicked','phase2_recommended_action_completed','phase2_continue_previous_activity','phase2_application_status_updated','phase2_follow_up_created'));
CREATE OR REPLACE FUNCTION carvio_telemetry.collect(p_key text, p_guest uuid, p_action text, p_events jsonb, p_ip text, p_test boolean, p_expected uuid)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare actor uuid := auth.uid(); visitor carvio_telemetry.visitors%rowtype; e jsonb;
 amount integer; max_requests integer; limit_key text; requests integer; added integer:=0;
 minute_at timestamptz:=date_trunc('minute',now()); was_return boolean; row_id uuid; phase1 boolean; phase2 boolean;
begin
 -- Preserve the existing gateway and authorize the separate key only for Preview events.
 if p_key is null or length(p_key)<40 or not exists(select 1 from carvio_telemetry.config where name='gateway' and secret_hash=encode(extensions.digest(p_key,'sha256'),'hex')) then
  if p_test is not true or p_action is distinct from 'events' then
   raise insufficient_privilege using message='Telemetry gateway required';
  end if;
  perform carvio_telemetry.require_funnel_gateway(p_key,true);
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
  phase1 := coalesce(e->>'eventName' in ('landing_view','search_started','phase1_search_submitted','show_more_clicked','save_clicked','auth_prompt_viewed','auth_started','auth_cancelled','auth_failed','return_to_results'), false);
  select exists(select 1 from carvio_telemetry.phase2_stage_catalog() st
    where e->>'eventName' = 'phase2_' || st.stage and st.audience = 'both') into phase2;
  if phase1 or phase2 then
   if p_test is not true or p_action is distinct from 'events' then raise insufficient_privilege; end if;
   perform carvio_telemetry.require_funnel_gateway(p_key,true);
  end if;
  -- Defense in depth behind the server validator, not an arbitrary JSON ingestion function.
  if e->>'id' !~* '^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$'
   or (not (phase1 or phase2) and e->>'eventName' not in ('guest_visit','search_submitted','search_opened_by_source','return_visit','search_return_observed','job_link_pasted','job_link_review_started','opportunity_saved','job_opened','indexed_search_concrete','indexed_search_empty','first_meaningful_action','career_tool_opened','landing_cta_clicked'))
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
  insert into carvio_telemetry.events(id,visitor_id,event_name,source_type,method,elapsed_seconds)
   values(row_id,p_guest,e->>'eventName',case when e->>'eventName'='search_opened_by_source' then e->>'sourceType' end,case when not (phase1 or phase2) then e->>'method' end,case when not (phase1 or phase2) then (e->>'elapsedSeconds')::integer end) on conflict do nothing;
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
end $function$
;
-- Restricted aggregate for the existing daily report. No cross-cohort identity join.
create function public.carvio_funnel_daily(p_key text, p_day date, p_test boolean) returns jsonb
language plpgsql stable security definer set search_path = '' as $$
declare
  from_at timestamptz := p_day::timestamp at time zone 'Asia/Jerusalem';
  thru_at timestamptz := least((p_day + 1)::timestamp at time zone 'Asia/Jerusalem', statement_timestamp());
  coverage_at timestamptz;
  search_coverage_at timestamptz;
  observed_coverage_at timestamptz;
  phase2_coverage_at timestamptz;
  phase2_verified text[];
  result jsonb;
begin
  perform carvio_telemetry.require_funnel_gateway(p_key,p_test);
  if p_day is null or p_test is null then raise invalid_parameter_value; end if;
  select funnel_starts_at,indexed_search_starts_at,phase1_observed_starts_at,
      phase2_observed_starts_at,phase2_verified_stages
    into coverage_at,search_coverage_at,observed_coverage_at,phase2_coverage_at,phase2_verified
    from carvio_telemetry.growth_coverage where is_test = p_test;
  if coverage_at is null or coverage_at > from_at or thru_at <= from_at
     or from_at < statement_timestamp() - interval '89 days' then return null; end if;
  with guests as materialized (
    select e.visitor_id, e.event_name, e.growth_channel as channel
    from carvio_telemetry.events e join carvio_telemetry.visitors v on e.visitor_id = v.id
    where e.created_at >= from_at and e.created_at < thru_at and v.is_test = p_test
      and (v.user_id is null or carvio_telemetry.growth_account_eligible(v.user_id))
  ), accounts as materialized (
    select account_id, event_name, channel from carvio_telemetry.growth_accounts e
    where recorded_at >= from_at and recorded_at < thru_at and is_test = p_test
      and carvio_telemetry.growth_account_eligible(e.account_id)
  ), guest_channels as (
    select coalesce(channel,'unknown') channel, count(distinct visitor_id) total
    from guests where event_name = 'guest_visit' group by 1
  ), account_channels as (
    select coalesce(channel,'unknown') channel, count(distinct account_id) total
    from accounts where event_name = 'session_started' group by 1
  ) select jsonb_build_object(
    'from', from_at, 'through', thru_at,
    'guests', (select jsonb_build_object(
      'visit', count(distinct visitor_id) filter (where event_name = 'guest_visit'),
      'search', case when search_coverage_at <= from_at then count(distinct visitor_id)
        filter (where event_name in ('indexed_search_concrete','indexed_search_empty')) end,
      'searchWithResults', case when search_coverage_at <= from_at then count(distinct visitor_id)
        filter (where event_name = 'indexed_search_concrete') end,
      'searchEmpty', case when search_coverage_at <= from_at then count(distinct visitor_id)
        filter (where event_name = 'indexed_search_empty') end,
      'jobOpen', count(distinct visitor_id) filter (where event_name = 'job_opened'),
      'save', null,
      'return', count(distinct visitor_id) filter (where event_name = 'return_visit')
    ) from guests),
    'accounts', (select jsonb_build_object(
      'visit', count(distinct account_id) filter (where event_name = 'session_started'),
      'search', case when search_coverage_at <= from_at then count(distinct account_id)
        filter (where event_name in ('indexed_search_concrete','indexed_search_empty')) end,
      'searchWithResults', case when search_coverage_at <= from_at then count(distinct account_id)
        filter (where event_name = 'indexed_search_concrete') end,
      'searchEmpty', case when search_coverage_at <= from_at then count(distinct account_id)
        filter (where event_name = 'indexed_search_empty') end,
      'jobOpen', count(distinct account_id) filter (where event_name = 'job_opened'),
      'save', null,
      'return', count(distinct account_id) filter (where event_name = 'return_visit'),
      'verifiedRadarReturn', null,
      'radarLinkAcknowledgment', count(distinct account_id) filter (where event_name = 'radar_visit_verified')
    ) from accounts),
    -- Stage counts are independent, not ordered same-attempt progressions. No ratio of these columns is an attribution claim.
    'phase1Observed', case when p_test and observed_coverage_at <= from_at then (
      select jsonb_object_agg(stage, jsonb_build_object(
        'guestBrowsers', (select count(distinct visitor_id) from guests where event_name = stage),
        'accounts', (select count(distinct account_id) from accounts where event_name = stage)))
      from unnest(array['landing_view','search_started','phase1_search_submitted','show_more_clicked','save_clicked','auth_prompt_viewed','auth_started','auth_cancelled','auth_failed','return_to_results']) stage
    ) end,
    'phase2Observed', case when p_test and phase2_coverage_at <= from_at then (
      select jsonb_object_agg(st.stage, jsonb_build_object(
        'guestBrowsers', case when st.audience = 'both' and (st.stage || ':guest') = any(phase2_verified) then
          (select count(distinct visitor_id) from guests where event_name = 'phase2_' || st.stage) end,
        'accounts', case when (st.stage || ':account') = any(phase2_verified) then
          (select count(distinct account_id) from accounts where event_name = 'phase2_' || st.stage) end
      )) from carvio_telemetry.phase2_stage_catalog() st
    ) end,
    'phase2RadarLinkAcknowledgmentAccounts', case when p_test and phase2_coverage_at <= from_at
      and 'radar_link_acknowledgment:account' = any(phase2_verified) then
        (select count(distinct account_id) from accounts where event_name = 'radar_visit_verified') end,
    'phase2Unavailable', jsonb_build_object(
      'relevanceQualifiedOpen', null, 'toolUsageRate', null, 'toolCompletionRate', null,
      'radarOptInRate', null, 'radarEmailReturnRate', null, 'actualRadarWorkspaceReturns', null,
      'revisitD1D7D30', null, 'returningUserMeaningfulActionRate', null,
      'saveToReportedApplicationRate', null, 'mobileNavigationImpact', null, 'whatsappJoins', null),
    'phase1Unavailable', jsonb_build_object('searchLatency', null, 'matchedProgressions', null,
      'authCompleted', null, 'jobSavedSuccess', null, 'jobSavedFailed', null),
    'newSignups', null,
    'savePromptShown', null,
    'matchedContinuation', null,
    'firstCloudApplication', null,
    'eligibleAccountConfirmations', (select count(*) from auth.users u
      where u.email_confirmed_at >= from_at and u.email_confirmed_at < thru_at
        and carvio_telemetry.growth_account_eligible(u.id)),
    'guestVisitSources', (select coalesce(jsonb_object_agg(channel,total),'{}'::jsonb) from guest_channels),
    'accountVisitSources', (select coalesce(jsonb_object_agg(channel,total),'{}'::jsonb) from account_channels)
  ) into result;
  return result;
end;
$$;
revoke all on function public.carvio_funnel_daily(text,date,boolean) from public, authenticated;
grant execute on function public.carvio_funnel_daily(text,date,boolean) to anon;
commit;
