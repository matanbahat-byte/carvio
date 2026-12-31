import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile, readdir } from 'node:fs/promises';
import { validateGuestEvent } from '../lib/guest-analytics.ts';

const client = await readFile(new URL('../lib/guest-analytics.ts', import.meta.url), 'utf8');
// The newest migration that rewrites the events allowlist is the one in force. Reading the newest
// file rather than a fixed one keeps this parity check honest as names are added.
const migrationsDir = new URL('../supabase/migrations/', import.meta.url);
const migrationFiles = (await readdir(migrationsDir)).filter(name => name.endsWith('.sql')).sort();
let migration = '';
for (const name of migrationFiles.reverse()) {
  const text = await readFile(new URL(name, migrationsDir), 'utf8');
  if (text.includes('allowed_guest_events') && text.includes("eventName' not in (")) { migration = text; break; }
}
if (!migration) throw new Error('no migration defines both the events constraint and the collector list');
const setLiteral = client.match(/const events = new Set\(\[(.*?)\]\);/s)?.[1] ?? '';
const clientNames = [...setLiteral.matchAll(/"([a-z_]+)"/g)].map(m => m[1]);
const id = 'f3000000-0000-4100-8000-000000000001';

// These three never reach the events table: the advanced transport carries them
// separately and the collector strips them from the legacy batch.
const advancedOnly = new Set(['guest_activity_heartbeat', 'search_started', 'search_results_viewed']);

test('every client-allowed legacy event name is allowed by the database constraint', () => {
  const legacy = clientNames.filter(name => !advancedOnly.has(name));
  assert.ok(legacy.length >= 12);
  for (const name of legacy) assert.match(migration, new RegExp(`'${name}'`), `${name} missing from migration`);
  for (const name of advancedOnly) assert.doesNotMatch(migration, new RegExp(`'${name}'`), `${name} must stay out of the events allowlist`);
});

test('the new funnel events pass the client validator and unknown names do not', () => {
  for (const eventName of ['job_opened', 'signup_cta_viewed', 'signup_cta_clicked', 'signup_started', 'job_unsaved', 'signup_offer_dismissed', 'radar_offer_impression', 'radar_offer_clicked', 'employer_return_prompt_shown', 'employer_return_applied_self_reported', 'employer_return_not_yet', 'employer_return_saved']) {
    assert.deepEqual(validateGuestEvent({ id, eventName }), { id, eventName });
  }
  assert.equal(validateGuestEvent({ id, eventName: 'job_clicked_everywhere' }), null);
  assert.equal(validateGuestEvent({ id, eventName: 'job_opened', method: 'not_a_method' }), null);
});

// The table constraint is only the first gate. carvio_telemetry.collect keeps its own name
// list and raises invalid_parameter_value for anything outside it, which the route turns
// into a 503 and the client answers by dropping the whole batch.
test('the collector function allows every legacy name the table constraint allows', () => {
  const list = migration.match(/eventName' not in \(([^)]*)\)/)?.[1] ?? '';
  assert.ok(list.length > 0, 'collector event-name list not found in the migration');
  const names = [...list.matchAll(/'([a-z_]+)'/g)].map(m => m[1]);
  const legacy = clientNames.filter(name => !advancedOnly.has(name));
  for (const name of legacy) assert.ok(names.includes(name), `${name} missing from the collector list`);
  for (const name of advancedOnly) assert.ok(!names.includes(name), `${name} must stay out of the collector list`);
});
