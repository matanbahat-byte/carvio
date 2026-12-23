-- Auth-project-only disposable rehearsal. Apply only after verifying the hosted auth
-- project OID/schema and owner-approved rollout. No auth client/callback changes.
-- The switch is explicitly OFF at installation and has no client grant.
create table carvio_telemetry.registration_settings (
 singleton boolean primary key default true check(singleton),
 active_from timestamptz,
 unsafe_since date
);
insert into carvio_telemetry.registration_settings(singleton,active_from) values(true,null);
alter table carvio_telemetry.registration_settings enable row level security;
revoke all on carvio_telemetry.registration_settings from public,anon,authenticated,service_role;

-- A row is created only when auth registers a new eligible account while capture is active.
-- It is anonymous after account deletion (no guest ID, acquisition fields or address).
create table carvio_telemetry.registration_events (
 id bigint generated always as identity primary key,
 user_id uuid unique references auth.users(id) on delete set null,
 completed_day date
);
create index registration_day_summary on carvio_telemetry.registration_events(completed_day) where completed_day is not null;
alter table carvio_telemetry.registration_events enable row level security;
revoke all on carvio_telemetry.registration_events from public,anon,authenticated,service_role;

create function carvio_telemetry.capture_registration_transition() returns trigger
language plpgsql security definer set search_path='' as $registration$
declare
 active timestamptz;
 day date;
begin
 -- Normal session refreshes and sign-ins do not change confirmation. Explicitly ignore
 -- same-state updates and later reconfirmations for completed records.
 if TG_OP='UPDATE' then
  if old.email_confirmed_at is not null or new.email_confirmed_at is null then return new; end if;
 end if;
 select active_from into active from carvio_telemetry.registration_settings where singleton;
 if active is null or clock_timestamp()<active then return new; end if;

 -- Never store addresses. Exclude anonymous and established internal accounts before
 -- recording even a pending fact. An internal transition cannot become a completed one.
 if coalesce(new.is_anonymous,false) or new.email is null or btrim(new.email)='' or
    lower(btrim(new.email)) ~ '^carvio[.]team([+][^@[:space:]]+)?@gmail[.]com$' then
  if TG_OP='UPDATE' then
   delete from carvio_telemetry.registration_events r where r.user_id=new.id and r.completed_day is null;
  end if;
  return new;
 end if;
 day := (clock_timestamp() at time zone 'Asia/Jerusalem')::date;
 if TG_OP='INSERT' then
  insert into carvio_telemetry.registration_events(user_id,completed_day)
   values(new.id,case when new.email_confirmed_at is null then null else day end)
   on conflict(user_id) do nothing;
 else
  update carvio_telemetry.registration_events r set completed_day=day
   where r.user_id=new.id and r.completed_day is null;
 end if;
 return new;
exception when others then
 -- Analytics must not block account creation or verification. Fixed warning only; no row
 -- details. A capture fault invalidates exact report coverage until investigated.
 raise log 'CARVIO registration telemetry failed, SQLSTATE %', SQLSTATE;
 begin
  update carvio_telemetry.registration_settings
    set unsafe_since=least(coalesce(unsafe_since,(clock_timestamp() at time zone 'Asia/Jerusalem')::date),
      (clock_timestamp() at time zone 'Asia/Jerusalem')::date)
    where singleton;
 exception when others then
  raise log 'CARVIO registration coverage fault marker unavailable, SQLSTATE %', SQLSTATE;
 end;
 return new;
end;
$registration$;
revoke all on function carvio_telemetry.capture_registration_transition() from public,anon,authenticated,service_role;
create trigger carvio_registration_capture_insert after insert on auth.users
 for each row execute function carvio_telemetry.capture_registration_transition();
create trigger carvio_registration_capture_confirm after update of email_confirmed_at on auth.users
 for each row execute function carvio_telemetry.capture_registration_transition();

-- Read-only day aggregate. A later role-specific adapter performs the existing
-- approved access check. No default grant to the connector or app roles.
create view carvio_telemetry.registration_daily_counts as
select c.report_day,count(r.id) as completed_signups
from carvio_telemetry.advanced_coverage c
join carvio_telemetry.registration_settings s on s.singleton and s.active_from is not null
 and (c.report_day::timestamp at time zone 'Asia/Jerusalem')>=s.active_from
 and (s.unsafe_since is null or c.report_day<s.unsafe_since)
left join carvio_telemetry.registration_events r on r.completed_day=c.report_day
where c.stream='signup' and not c.is_test
group by c.report_day;
revoke all on carvio_telemetry.registration_daily_counts from public,anon,authenticated,service_role;
