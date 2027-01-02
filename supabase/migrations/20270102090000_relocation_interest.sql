-- Relocation pilot, phase 1: interest captured with explicit consent.
--
-- The page behind the relocation_pilot flag asks for one thing only — "tell me when there are
-- jobs for this destination" — and stores the email with the role and destination the visitor
-- chose. Nothing else is collected: no IP, no user id, no student data.
--
-- Written through a security-definer function rather than an anonymous insert policy, so the
-- validation lives in one place and the table itself stays closed to anon.
--
-- Rollback: drop function public.carvio_record_relocation_interest(text,text,text,boolean);
--           drop table public.relocation_interest;
-- Nothing existing is touched.

begin;

create table if not exists public.relocation_interest (
  id uuid primary key default gen_random_uuid(),
  email text not null,
  role text,
  destination text,
  consent_at timestamptz not null default now(),
  source text not null default 'relocation_pilot',
  created_at timestamptz not null default now(),
  unique (email, destination)
);

alter table public.relocation_interest enable row level security;
-- No policies: only the service role and the function below reach this table.

create or replace function public.carvio_record_relocation_interest(
  p_email text,
  p_role text,
  p_destination text,
  p_consent boolean
)
returns void
language plpgsql
security definer
set search_path to ''
as $fn$
declare
  v_email text := lower(btrim(coalesce(p_email, '')));
  v_role text := left(btrim(coalesce(p_role, '')), 120);
  v_destination text := nullif(btrim(coalesce(p_destination, '')), '');
begin
  if not coalesce(p_consent, false) then
    raise exception 'consent required' using errcode = '22023';
  end if;
  if v_email !~ '^[^[:space:]@]{1,64}@[^[:space:]@]{1,190}\.[^[:space:]@]{2,24}$' then
    raise exception 'invalid email' using errcode = '22023';
  end if;
  if v_destination is not null and v_destination not in (
    'madrid','barcelona','lisbon','porto','amsterdam','london','berlin','dublin','limassol','new-york','new-jersey','san-francisco'
  ) then
    raise exception 'unknown destination' using errcode = '22023';
  end if;
  insert into public.relocation_interest (email, role, destination, consent_at)
  values (v_email, nullif(v_role, ''), v_destination, now())
  on conflict (email, destination) do update
    set role = coalesce(excluded.role, public.relocation_interest.role),
        consent_at = now();
end;
$fn$;

revoke all on function public.carvio_record_relocation_interest(text, text, text, boolean) from public;
grant execute on function public.carvio_record_relocation_interest(text, text, text, boolean) to anon, authenticated;

commit;
