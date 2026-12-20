-- Reviewed migration candidate. Never applied by app startup or CI.
-- Apply only to a separately verified private Preview storage project, after approval.
begin;
create table public.joa_free_preview_state (
  slot text primary key check (slot = 'joa-free-israel-preview-v1'),
  version bigint not null check (version >= 0),
  intake jsonb not null check (jsonb_typeof(intake) = 'object' and intake?'revision' and jsonb_typeof(intake->'jobs') = 'array' and jsonb_array_length(intake->'jobs') <= 2000),
  removal jsonb not null check (jsonb_typeof(removal) = 'object' and removal?'revision')
);
alter table public.joa_free_preview_state enable row level security;
revoke all on table public.joa_free_preview_state from public, anon, authenticated;
grant select, insert, update on table public.joa_free_preview_state to service_role;
commit;
