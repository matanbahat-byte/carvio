begin;

-- Restricted to the existing gateway and country-report admins. Nothing is backfilled.
create table carvio_telemetry.growth_accounts (
  event_id uuid primary key,
  account_id uuid not null references auth.users(id) on delete cascade,
  is_test boolean not null,
  event_name text not null check (event_name in (
    'session_started','return_visit','search_submitted','search_opened_by_source',
    'career_tool_opened','job_opened','job_saved','opportunity_saved','application_created',
    'application_updated','application_status_updated','application_action_completed','marked_applied',
    'interview_recorded','recommendation_completed','follow_up_completed','cv_analysis_completed',
    'cv_flow_completed','cv_exported','interview_answer_checked','indexed_search_concrete','indexed_search_empty'
  )),
  recorded_at timestamptz not null default statement_timestamp()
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
  indexed_search_starts_at timestamptz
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
  perform carvio_telemetry.require_country_gateway(p_key);
  if p_test is null or p_ids is null or cardinality(p_ids) not between 1 and 25 then
    raise invalid_parameter_value;
  end if;
  if not carvio_telemetry.growth_account_eligible(p_actor) then return; end if;
  -- Only accept recent owned events already acknowledged in the account database.
  -- Never copy user-supplied properties, timestamps, URLs, IPs, or free text.
  insert into carvio_telemetry.growth_accounts (event_id, account_id, event_name, is_test)
  select e.id, e.user_id,
    case when e.event_name = 'search_completed' then
      case when e.properties->'usableResult' = 'true'::jsonb then 'indexed_search_concrete' else 'indexed_search_empty' end
    else e.event_name end,
    p_test from public.product_events e
   where e.user_id = p_actor and e.id = any(p_ids)
     and e.created_at between statement_timestamp() - interval '1 hour' and statement_timestamp()
     and (e.event_name in (
       'session_started','return_visit','search_submitted','search_opened_by_source',
       'career_tool_opened','job_opened','job_saved','opportunity_saved','application_created',
       'application_updated','application_status_updated','application_action_completed','marked_applied',
       'interview_recorded','recommendation_completed','follow_up_completed','cv_analysis_completed',
       'cv_flow_completed','cv_exported','interview_answer_checked'
     ) or (e.event_name = 'search_completed' and e.properties->>'screen' = 'israel_jobs_index'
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
  perform carvio_telemetry.require_country_gateway(p_key);
  if p_test is null then raise invalid_parameter_value; end if;
  select starts_at, indexed_search_starts_at into coverage_start, indexed_start
    from carvio_telemetry.growth_coverage where is_test = p_test and starts_at < stop_at;
  with eligible_events as materialized (
    select e.account_id, e.recorded_at, e.event_name,
      e.event_name not in ('session_started','return_visit','search_submitted','search_opened_by_source','career_tool_opened','indexed_search_concrete','indexed_search_empty') as meaningful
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
) returns jsonb language plpgsql set search_path = '' as $$
begin
  if p_test is null or (p_channel is not null and p_channel not in (
    'direct','linkedin','meta','whatsapp','community','search','referral','email','telegram'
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
  perform carvio_telemetry.require_country_gateway(p_key);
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

commit;
