-- Guard table for radar watchdog alerts: one row per (day, kind) means one alert email a day,
-- however many watchdog ticks fire. Written and read only by the edge function's service role.
create table if not exists public.radar_alerts (
  day date not null,
  kind text not null,
  sent_at timestamptz not null default now(),
  primary key (day, kind)
);

alter table public.radar_alerts enable row level security;
-- Deliberately no policies: RLS denies anon/authenticated, the service role bypasses it.
