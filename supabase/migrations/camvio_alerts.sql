-- CAMVIO accounts and alerts. One account, two products: the tag is what decides
-- which product's mail a person gets, and consent is recorded per product so a
-- CARVIO alert opt-in can never be read as a CAMVIO one.
-- Every table denies client access; only the server (service role) reads and writes.

create table if not exists public.camvio_product_tags (
  user_id uuid not null references auth.users (id) on delete cascade,
  product text not null check (product in ('carvio', 'camvio')),
  tagged_at timestamptz not null default now(),
  primary key (user_id, product)
);

create table if not exists public.camvio_alert_consents (
  id bigserial primary key,
  user_id uuid not null references auth.users (id) on delete cascade,
  product text not null check (product in ('camvio')),
  consent boolean not null,
  at timestamptz not null default now(),
  source text not null check (source in ('signup', 'settings'))
);
create index if not exists camvio_alert_consents_user_at on public.camvio_alert_consents (user_id, at desc);

create table if not exists public.camvio_alert_watches (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users (id) on delete cascade,
  label text not null,
  query jsonb not null,
  since date not null,
  sent_urls text[] not null default '{}',
  created_at timestamptz not null default now(),
  last_sent_at timestamptz
);
create index if not exists camvio_alert_watches_user on public.camvio_alert_watches (user_id);

-- One row per watch per run, so a silent failure is visible instead of invisible.
create table if not exists public.camvio_alert_runs (
  id bigserial primary key,
  watch_id uuid not null,
  user_id uuid not null,
  outcome text not null,
  reason text not null,
  items integer,
  at timestamptz not null default now()
);
create index if not exists camvio_alert_runs_at on public.camvio_alert_runs (at desc);

alter table public.camvio_product_tags enable row level security;
alter table public.camvio_alert_consents enable row level security;
alter table public.camvio_alert_watches enable row level security;
alter table public.camvio_alert_runs enable row level security;

-- No policies on purpose: deny-all for anon and authenticated. The alert job runs
-- with the service role, which bypasses RLS.
revoke all on public.camvio_product_tags from anon, authenticated;
revoke all on public.camvio_alert_consents from anon, authenticated;
revoke all on public.camvio_alert_watches from anon, authenticated;
revoke all on public.camvio_alert_runs from anon, authenticated;
revoke all on sequence public.camvio_alert_consents_id_seq from anon, authenticated;
revoke all on sequence public.camvio_alert_runs_id_seq from anon, authenticated;
