-- Parity capture: ledger version 20260810195849 (carvio_cloud_accounts_v2)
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
  if exists (select 1 from supabase_migrations.schema_migrations where version = '20260810195849') then
    raise notice 'parity 20260810195849: already recorded in schema_migrations, nothing to do';
    return;
  end if;
  execute $captured$create extension if not exists pgcrypto;

alter table public.profiles add column if not exists avatar_url text;
alter table public.profiles add column if not exists headline text;
alter table public.profiles add column if not exists updated_at timestamptz not null default now();

create table if not exists public.user_workspaces (
  user_id uuid primary key references auth.users(id) on delete cascade,
  workspace_data jsonb not null default '{}'::jsonb,
  schema_version integer not null default 1 check (schema_version > 0),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.product_events (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  event_name text not null check (char_length(event_name) between 1 and 80),
  properties jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now()
);

create index if not exists idx_product_events_user_created_at
  on public.product_events(user_id, created_at desc);

alter table public.user_workspaces enable row level security;
alter table public.product_events enable row level security;

drop policy if exists "Users can manage their own workspace" on public.user_workspaces;
create policy "Users can manage their own workspace"
  on public.user_workspaces for all
  using (auth.uid() = user_id)
  with check (auth.uid() = user_id);

drop policy if exists "Users can manage their own product events" on public.product_events;
create policy "Users can manage their own product events"
  on public.product_events for all
  using (auth.uid() = user_id)
  with check (auth.uid() = user_id);

create or replace function public.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  insert into public.profiles (id, full_name, avatar_url)
  values (
    new.id,
    coalesce(new.raw_user_meta_data->>'full_name', new.email),
    new.raw_user_meta_data->>'avatar_url'
  )
  on conflict (id) do update
  set full_name = coalesce(excluded.full_name, public.profiles.full_name),
      avatar_url = coalesce(excluded.avatar_url, public.profiles.avatar_url),
      updated_at = now();
  return new;
end;
$$;

drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created
after insert on auth.users
for each row execute function public.handle_new_user();$captured$;
end
$parity$;
