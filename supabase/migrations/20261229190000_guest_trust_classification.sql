-- #191: request-level trust classification for guest analytics.
--
-- Purpose: separate human traffic from automation without deleting anything, without
-- blocking anyone, and without touching production filtering. Every guest analytics
-- request gets one classification row; the reporting view counts humans only and shows
-- the automation share next to the numbers instead of hiding it inside them.
--
-- Retention policy (also in the PR description):
--   * `ip_hash` is a SHA-256 digest of the request address. The raw address is never stored.
--   * `ja4` is a TLS fingerprint digest, not an address and not a person.
--   * Rows are kept 30 days for classification only, then removed by
--     carvio_telemetry.prune_guest_request_trust(). No other process deletes rows.
--   * No row is ever used to block, throttle or identify a person.
--
-- Nothing here is applied automatically: the app writes to this table only when
-- CARVIO_GUEST_TRUST_ENABLED is "true".

begin;

create table if not exists carvio_telemetry.guest_request_trust (
  request_id uuid primary key,
  visitor_id uuid,
  verdict text not null check (verdict in ('human','automated','unclassified')),
  score integer not null,
  signals jsonb not null,
  ja4 text,
  ip_hash bytea,
  event_count integer not null check (event_count >= 0),
  country text,
  is_test boolean not null default false,
  created_at timestamptz not null default now()
);

create index if not exists guest_request_trust_created on carvio_telemetry.guest_request_trust (created_at);
create index if not exists guest_request_trust_ja4 on carvio_telemetry.guest_request_trust (ja4) where ja4 is not null;

alter table carvio_telemetry.guest_request_trust enable row level security;
revoke all on carvio_telemetry.guest_request_trust from public, anon, authenticated, service_role;

comment on table carvio_telemetry.guest_request_trust is
  'Request-level trust classification. ip_hash is a SHA-256 digest, never a raw address. 30-day retention, classification use only.';
comment on column carvio_telemetry.guest_request_trust.ip_hash is
  'SHA-256 of the request address. Cannot be reversed to an address; used only to spot repeated sources.';

-- Recording path. Same gateway guard as every other collector entry point.
create or replace function public.carvio_record_guest_trust(
  p_key text,
  p_request uuid,
  p_guest uuid,
  p_verdict text,
  p_score integer,
  p_signals jsonb,
  p_ja4 text,
  p_ip text,
  p_event_count integer,
  p_country text,
  p_test boolean
) returns void language plpgsql security definer set search_path = '' as $$
begin
  perform carvio_telemetry.require_country_gateway(p_key);
  if p_request is null or p_verdict not in ('human','automated','unclassified') then
    raise invalid_parameter_value;
  end if;
  insert into carvio_telemetry.guest_request_trust
    (request_id, visitor_id, verdict, score, signals, ja4, ip_hash, event_count, country, is_test)
  values
    (p_request, p_guest, p_verdict, p_score, coalesce(p_signals, '[]'::jsonb), nullif(p_ja4, ''),
     case when p_ip is null or p_ip = 'unknown' then null else extensions.digest(p_ip, 'sha256') end,
     greatest(0, coalesce(p_event_count, 0)), p_country, coalesce(p_test, false))
  on conflict (request_id) do nothing;
end;
$$;
revoke all on function public.carvio_record_guest_trust(text,uuid,uuid,text,integer,jsonb,text,text,integer,text,boolean) from public, anon, authenticated;

-- Retention. The only deletion in this design, and it removes classification rows only.
create or replace function carvio_telemetry.prune_guest_request_trust(p_days integer default 30)
returns integer language plpgsql security definer set search_path = '' as $$
declare removed integer;
begin
  if p_days is null or p_days < 1 or p_days > 90 then raise invalid_parameter_value; end if;
  delete from carvio_telemetry.guest_request_trust
   where created_at < now() - make_interval(days => p_days);
  get diagnostics removed = row_count;
  return removed;
end;
$$;
revoke all on function carvio_telemetry.prune_guest_request_trust(integer) from public, anon, authenticated;

-- Reporting. Human DAU/WAU with the automation share beside them; unclassified stays
-- visible and outside every human number.
create or replace view carvio_telemetry.growth_daily_trust as
with daily as (
  select (created_at at time zone 'Asia/Jerusalem')::date as report_day,
    count(distinct visitor_id) filter (where verdict = 'human' and not is_test) as human_visitors,
    count(distinct visitor_id) filter (where verdict = 'automated' and not is_test) as automated_visitors,
    count(*) filter (where verdict = 'automated' and not is_test) as automated_requests,
    count(*) filter (where verdict = 'unclassified' and not is_test) as unclassified_requests,
    count(*) filter (where is_test) as agent_test_requests
  from carvio_telemetry.guest_request_trust
  group by 1
),
wau as (
  select d.report_day,
    (select count(distinct w.visitor_id)
       from carvio_telemetry.guest_request_trust w
      where w.verdict = 'human' and not w.is_test
        and (w.created_at at time zone 'Asia/Jerusalem')::date between d.report_day - 6 and d.report_day) as human_wau
  from daily d
)
select d.report_day,
  d.human_visitors,
  w.human_wau,
  d.automated_visitors,
  d.automated_requests,
  d.unclassified_requests,
  d.agent_test_requests,
  case when d.human_visitors + d.automated_visitors = 0 then null
       else round(d.automated_visitors::numeric / (d.human_visitors + d.automated_visitors), 4) end as automation_share
from daily d join wau w using (report_day);

revoke all on carvio_telemetry.growth_daily_trust from public, anon, authenticated, service_role;

commit;
