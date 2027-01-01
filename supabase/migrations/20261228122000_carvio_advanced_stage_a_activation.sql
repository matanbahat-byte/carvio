-- Parity capture: ledger version 20261228122000 (carvio_advanced_stage_a_activation)
--
-- This version exists in the hosted project's supabase_migrations ledger but had no file
-- in supabase/migrations, so the schema could not be rebuilt from the repository. The
-- statements below are the exact text the ledger records for this version; nothing was
-- re-derived or re-applied to the hosted database.
--
-- created_by in the ledger: None
--
-- Guarded: when the ledger already records this version the block returns without
-- running anything, so applying this file to an already-migrated database is a no-op.

do $parity$
begin
  if exists (select 1 from supabase_migrations.schema_migrations where version = '20261228122000') then
    raise notice 'parity 20261228122000: already recorded in schema_migrations, nothing to do';
    return;
  end if;
  execute $captured$UPDATE carvio_telemetry.advanced_search_runtime
     SET live_enabled = true, live_from = clock_timestamp()
   WHERE singleton AND NOT live_enabled AND live_from IS NULL AND NOT test_enabled AND test_from IS NULL;$captured$;
end
$parity$;
