-- Parity capture: ledger version 20270101120000 (employer_site_method_check)
--
-- This version exists in the hosted project's supabase_migrations ledger but had no file
-- in supabase/migrations, so the schema could not be rebuilt from the repository. The
-- statements below are the exact text the ledger records for this version; nothing was
-- re-derived or re-applied to the hosted database.
--
-- created_by in the ledger: cli-apply
--
-- Guarded: when the ledger already records this version the block returns without
-- running anything, so applying this file to an already-migrated database is a no-op.

do $parity$
begin
  if exists (select 1 from supabase_migrations.schema_migrations where version = '20270101120000') then
    raise notice 'parity 20270101120000: already recorded in schema_migrations, nothing to do';
    return;
  end if;
  execute $captured$alter table carvio_telemetry.events drop constraint if exists events_method_check;

alter table carvio_telemetry.events add constraint events_method_check check (method in ('public_search','visibility_after_source_click','cv','outreach','interview','job_saved','standard','broadened','google','email_link','job_link_field','employer_site'));$captured$;
end
$parity$;
