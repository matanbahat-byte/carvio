import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile, readdir } from 'node:fs/promises';

// The search steps are captured by the advanced path, not by the events table:
// public.carvio_collect_guest_country strips search_started and search_results_viewed out of the
// legacy batch and record_advanced_search_step writes them to advanced_funnel_facts as stage 2 and
// stage 4. carvio_telemetry.conversion_funnel reports a stage only when
// advanced_funnel_coverage has a row for it, and until now nothing wrote those per-stage rows, so
// the funnel read "not covered" even though the facts were there.

const migrationsDir = new URL('../supabase/migrations/', import.meta.url);
const migrationFiles = (await readdir(migrationsDir)).filter(name => name.endsWith('.sql')).sort();

async function newestMigrationContaining(needle) {
  for (const name of [...migrationFiles].reverse()) {
    const text = await readFile(new URL(name, migrationsDir), 'utf8');
    if (text.includes(needle)) return { name, text };
  }
  return null;
}

const stageMarker = await newestMigrationContaining('mark_funnel_stage_coverage');

test('a migration defines the per-stage coverage marker', () => {
  assert.ok(stageMarker, 'no migration defines mark_funnel_stage_coverage');
  assert.match(stageMarker.text, /insert into carvio_telemetry\.advanced_funnel_coverage\(report_day, actor_type, stage\)/);
  // One row per stage that actually has facts, never a blanket insert.
  assert.match(stageMarker.text, /from carvio_telemetry\.advanced_funnel_facts f\s+where f\.report_day = p_day and f\.is_test = p_is_test\s+group by f\.actor_type, f\.stage/);
  assert.match(stageMarker.text, /on conflict \(report_day, actor_type, stage\) do nothing/);
});

test('the marker refuses the current day and never marks a partially covered day', () => {
  assert.ok(stageMarker, 'no migration defines mark_funnel_stage_coverage');
  assert.match(stageMarker.text, /p_day >= \(now\(\) at time zone 'Asia\/Jerusalem'\)::date/);
  assert.match(stageMarker.text, /live_from is null or live_from > \(p_day::timestamp at time zone 'Asia\/Jerusalem'\)/);
});

test('the daily coverage job marks the stages, so one scheduled call keeps the funnel reporting', () => {
  assert.ok(stageMarker, 'no migration defines mark_funnel_stage_coverage');
  const body = stageMarker.text.slice(stageMarker.text.indexOf('create or replace function carvio_telemetry.mark_daily_coverage'));
  assert.match(body, /perform carvio_telemetry\.mark_funnel_stage_coverage\(p_day, p_is_test\);/);
  // The stream marking it already did must survive the replace.
  for (const stream of ['entry', 'search', 'funnel']) assert.match(body, new RegExp(`select '${stream}', count\\(\\*\\)`));
});

test('the stage marker is not callable by anon or authenticated', () => {
  assert.ok(stageMarker, 'no migration defines mark_funnel_stage_coverage');
  assert.match(stageMarker.text, /revoke all on function carvio_telemetry\.mark_funnel_stage_coverage\(date, boolean\) from public, anon, authenticated/);
  assert.match(stageMarker.text, /grant execute on function carvio_telemetry\.mark_funnel_stage_coverage\(date, boolean\) to service_role/);
});

test('the daily report reads the two search steps from the advanced facts, not from events', async () => {
  const report = await readFile(new URL('../supabase/reports/p0_daily_report.sql', import.meta.url), 'utf8');
  assert.match(report, /from carvio_telemetry\.advanced_funnel_facts/);
  assert.match(report, /stage in \(2, 4\)/);
  assert.match(report, /case stage when 2 then 'search_start' else 'results_viewed' end/);
  assert.match(report, /from ff_metric/);
});

test('the step names stay out of the events allowlist, as the collector intends', async () => {
  const constraintMigration = await newestMigrationContaining('allowed_guest_events');
  assert.ok(constraintMigration, 'no migration defines the events constraint');
  for (const name of ['search_started', 'search_results_viewed']) {
    assert.doesNotMatch(constraintMigration.text, new RegExp(`'${name}'`), `${name} must stay out of the events allowlist`);
  }
});
