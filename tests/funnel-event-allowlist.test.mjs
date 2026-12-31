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

// The return-prompt events (Dec 31) are allowed by the client but their database
// constraint and collector list land in migration 20261231140000_p04_measurement_events.sql,
// which is gated behind its own PR. Emission waits for NEXT_PUBLIC_CARVIO_P04_RETURN_PROMPT,
// so a name that the collector does not know yet is never sent.
const gatedUntilP04 = new Set([
  'employer_return_prompt_shown',
  'employer_return_applied_self_reported',
  'employer_return_not_yet',
  'employer_return_saved',
]);

test('every client-allowed legacy event name is allowed by the database constraint', () => {
  const legacy = clientNames.filter(name => !advancedOnly.has(name) && !gatedUntilP04.has(name));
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
  const legacy = clientNames.filter(name => !advancedOnly.has(name) && !gatedUntilP04.has(name));
  for (const name of legacy) assert.ok(names.includes(name), `${name} missing from the collector list`);
  for (const name of advancedOnly) assert.ok(!names.includes(name), `${name} must stay out of the collector list`);
});

// The four return-prompt names must be the ones the measurement migration defines, so the
// client and the database cannot drift apart. Until that migration is on the branch the
// client gate is what keeps them out of the collector.
test('return-prompt events stay behind the p04 gate', async () => {
  const client = await readFile(new URL('../lib/guest-analytics.ts', import.meta.url), 'utf8');
  for (const name of gatedUntilP04) assert.match(client, new RegExp(`"${name}"`), `${name} missing from the client allowlist`);
  const component = await readFile(new URL('../components/search-journey-analytics.tsx', import.meta.url), 'utf8');
  assert.match(component, /NEXT_PUBLIC_CARVIO_P04_RETURN_PROMPT/, 'emission must stay behind the p04 flag');
  let migration = null;
  try { migration = await readFile(new URL('../supabase/migrations/20261231140000_p04_measurement_events.sql', import.meta.url), 'utf8'); } catch { migration = null; }
  if (migration) for (const name of gatedUntilP04) assert.match(migration, new RegExp(`'${name}'`), `${name} missing from the p04 migration`);
});
