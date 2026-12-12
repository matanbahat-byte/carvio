// Proves the EXACT trigger command body from scripts/radar-dryrun-once.sql against a real Postgres
// engine (PGlite), with net.http_post and cron.schedule/unschedule stubbed to record their calls.
// Covered: first execution enqueues exactly once and records the request id; a duplicate execution
// (scheduler anomaly) enqueues nothing; a run executed outside its authorized window is consumed
// with zero enqueues; self-unschedule is attempted on every execution. The single-minute schedule
// string passed to cron.schedule is asserted to match exactly one minute. What this does NOT cover:
// pg_cron's own scheduling semantics (it runs the stub, not real cron) — those are bounds stated in
// docs/job-radar-edge-cron.md, pending hosted proof at G2.
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { createRequire } from 'node:module';
// PGlite is a local-proof harness dependency (same pattern as tests/job-radar-database.mjs): the proof
// runs where it is installed (CARVIO_QA_NODE_MODULES or /tmp/carvio-db-qa). In environments without it
// (CI unit-tests) this file SKIPS rather than fails - the runbook claims rest on the local run.
let PGlite = null;
try {
  PGlite = createRequire(`${process.env.CARVIO_QA_NODE_MODULES || '/tmp/carvio-db-qa/node_modules'}/../package.json`)('@electric-sql/pglite').PGlite;
} catch { console.log('SKIP: @electric-sql/pglite not installed here; run locally for the trigger proof'); }
if (!PGlite) process.exit(0);

const sqlFile = await readFile(new URL('../scripts/radar-dryrun-once.sql', import.meta.url), 'utf8');
const commandBody = sqlFile.match(/\$cmd\$([\s\S]*?)\$cmd\$/)[1];
const today = new Date();
const iso = d => d.toISOString().slice(0, 10);
const plusDays = (d, n) => new Date(d.getTime() + n * 86400000);

// The template's fixed window edges are the two `timestamp ... at time zone` expressions. The test
// replaces them with instants relative to clock_timestamp() so the gating logic is exercised
// deterministically; the real authorized-window boundaries (09:00/10:30 Asia/Jerusalem incl. DST)
// are proven separately in tests/job-radar-schedule-window.test.mjs against the function code.
function fill(runId, lowerExpr, upperExpr) {
  const body = commandBody
    .replaceAll('<RUN_ID>', runId)
    .replaceAll('<FUNCTION_URL>', 'https://devref.supabase.co/functions/v1/radar-live?mode=dry-run')
    .replaceAll('<RADAR_CRON_SECRET>', 'test-secret');
  const replaced = body
    .replace("timestamp '<RUN_DATE> 09:00:00' at time zone 'Asia/Jerusalem'", lowerExpr)
    .replace("timestamp '<RUN_DATE> 10:30:00' at time zone 'Asia/Jerusalem'", upperExpr);
  assert.ok(!replaced.includes('<RUN_DATE>'), 'both window edges substituted');
  return replaced;
}
const IN = ["(clock_timestamp() - interval '5 minutes')", "(clock_timestamp() + interval '5 minutes')"];
const PAST = ["(clock_timestamp() - interval '2 hours')", "(clock_timestamp() - interval '1 hour')"];
const FUTURE = ["(clock_timestamp() + interval '1 hour')", "(clock_timestamp() + interval '2 hours')"];

const db = new PGlite();
try {
  await db.exec(`
    create schema net;
    create table net.calls(id bigint generated always as identity primary key, url text, headers jsonb);
    create function net.http_post(url text, headers jsonb) returns bigint language plpgsql as $f$
    declare new_id bigint;
    begin
      insert into net.calls(url, headers) values (url, headers) returning id into new_id;
      return new_id;
    end $f$;
    create schema cron;
    create table cron.scheduled(jobname text, schedule text, command text);
    create table cron.unscheduled(jobname text, at timestamptz default clock_timestamp());
    create function cron.schedule(jobname text, schedule text, command text) returns bigint language sql as $f$
      insert into cron.scheduled values (jobname, schedule, command) returning 1
    $f$;
    create function cron.unschedule(jobname text) returns boolean language plpgsql as $f$
    begin
      insert into cron.unscheduled(jobname) values (jobname);
      return true;
    end $f$;
  `);

  // The scheduling statement itself: single-minute expression recorded verbatim.
  const schedMatch = sqlFile.match(/cron\.schedule\('radar-dryrun-once', '([^']+)'/);
  assert.ok(schedMatch, 'schedule statement present');
  const scheduleExpr = schedMatch[1]
    .replaceAll('<TICK_MINUTE>', '37').replaceAll('<TICK_HOUR_UTC>', '7')
    .replaceAll('<TICK_DAY>', '13').replaceAll('<TICK_MONTH>', '12');
  await db.query('select cron.schedule($1, $2, $3)', ['radar-dryrun-once', scheduleExpr, commandBody]);
  // The table-creation statement from the .sql file runs outside cron, as it would in the editor.
  await db.exec('create table if not exists public.radar_dryrun_guard(run_id text primary key, enqueued_request_id bigint, enqueued_at timestamptz)');
  const scheduled = (await db.query('select * from cron.scheduled')).rows;
  assert.equal(scheduled.length, 1);
  assert.match(scheduled[0].schedule, /^37 7 13 12 \*$/, 'single scheduled minute, no repeating expression');

  // 1) In-window first execution: exactly one enqueue, guard records the request id.
  await db.exec(fill('g2-test-1', ...IN));
  let calls = (await db.query('select * from net.calls')).rows;
  assert.equal(calls.length, 1, 'first execution enqueues exactly once');
  assert.equal(calls[0].url, 'https://devref.supabase.co/functions/v1/radar-live?mode=dry-run');
  assert.equal(calls[0].headers.authorization, 'Bearer test-secret');
  let guard = (await db.query('select * from public.radar_dryrun_guard order by run_id')).rows;
  assert.equal(guard.length, 1);
  assert.equal(guard[0].run_id, 'g2-test-1');
  assert.equal(Number(guard[0].enqueued_request_id), 1, 'guard stores the pg_net request id (enqueue count)');
  assert.ok(guard[0].enqueued_at, 'enqueue wall clock recorded');

  // 2) Duplicate execution of the same run (scheduler anomaly): no second enqueue.
  await db.exec(fill('g2-test-1', ...IN));
  calls = (await db.query('select * from net.calls')).rows;
  assert.equal(calls.length, 1, 'duplicate execution inserts no guard row and enqueues nothing');

  // 3) A run executed after its authorized window: consumed with zero enqueues.
  await db.exec(fill('g2-test-2', ...PAST));
  // 4) A run executed before its authorized window: consumed with zero enqueues.
  await db.exec(fill('g2-test-3', ...FUTURE));
  calls = (await db.query('select * from net.calls')).rows;
  assert.equal(calls.length, 1, 'out-of-window executions enqueue nothing');
  guard = (await db.query('select * from public.radar_dryrun_guard order by run_id')).rows;
  assert.equal(guard.length, 3, 'every executed run is consumed exactly once');
  assert.equal(guard.filter(g => g.enqueued_request_id !== null).length, 1, 'only the in-window run enqueued');

  // 5) Self-unschedule attempted on every execution (hygiene), including non-enqueuing ones.
  const unsched = (await db.query('select * from cron.unscheduled')).rows;
  assert.equal(unsched.length, 4, 'unschedule attempted on all four executions');

  console.log('PASS: one enqueue per run-id, duplicate contained, out-of-window consumed, unschedule hygiene, single-minute schedule');
} finally { await db.close(); }
