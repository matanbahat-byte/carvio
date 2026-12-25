begin;

-- Same guest telemetry gateway and limits, with daily counts that cannot be
-- joined to guest visitor rows or signed-in account analytics.
create table carvio_telemetry.demo_metric_daily (
  day date not null,
  event_name text not null check (event_name in (
    'view', 'completion', 'abandonment', 'search', 'signup'
  )),
  language text not null check (language in ('he', 'en')),
  layout text not null check (layout in ('mobile', 'desktop')),
  is_test boolean not null,
  total bigint not null check (total > 0),
  primary key (day, event_name, language, layout, is_test)
);
alter table carvio_telemetry.demo_metric_daily enable row level security;
revoke all on carvio_telemetry.demo_metric_daily from public, anon, authenticated;

create function public.carvio_count_demo_metric(p_event text, p_language text, p_layout text, p_ip text, p_test boolean, p_key text)
returns jsonb language plpgsql security definer set search_path = '' as $$
declare
  current_minute timestamptz := date_trunc('minute', now());
  report_day date := (now() at time zone 'Asia/Jerusalem')::date;
  limit_key text;
  requests integer;
  max_requests integer;
begin
  perform carvio_telemetry.require_country_gateway(p_key);
  if p_ip is null or p_ip !~ '^[a-f0-9]{64}$' or p_test is null
    or p_language is null or p_language not in ('he', 'en') or p_layout is null or p_layout not in ('mobile', 'desktop')
    or p_event is null or p_event not in ('view', 'completion', 'abandonment', 'search', 'signup') then
    raise invalid_parameter_value;
  end if;

  -- Rate keys come from the existing gateway, are not counted as event fields,
  -- and are cleaned up by the existing collector and this path.
  for limit_key, max_requests in
    select * from (values ('product-demo:global', 600), ('product-demo:ip:' || p_ip, 120)) as thresholds(bucket, max_calls)
  loop
    insert into carvio_telemetry.limits as limiter (bucket, window_at, used)
    values (limit_key, current_minute, 1)
    on conflict (bucket) do update set
      used = case when limiter.window_at = current_minute then limiter.used + 1 else 1 end,
      window_at = current_minute
    returning used into requests;
    if requests > max_requests then return jsonb_build_object('limited', true); end if;
  end loop;
  delete from carvio_telemetry.limits where window_at < now() - interval '1 hour';
  delete from carvio_telemetry.demo_metric_daily where day < report_day - 89;
  insert into carvio_telemetry.demo_metric_daily as counts (day, event_name, language, layout, is_test, total)
  values (report_day, p_event, p_language, p_layout, p_test, 1)
  on conflict (day, event_name, language, layout, is_test) do update set total = counts.total + 1;
  return jsonb_build_object('accepted', true);
end;
$$;
revoke all on function public.carvio_count_demo_metric(text,text,text,text,boolean,text) from public, authenticated;
grant execute on function public.carvio_count_demo_metric(text,text,text,text,boolean,text) to anon;

commit;
