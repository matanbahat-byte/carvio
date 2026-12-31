import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';

const read = path => readFile(new URL(`../${path}`, import.meta.url), 'utf8');
const migration = await read('supabase/migrations/20261231090000_signed_visit_and_signup_completed.sql');
const client = await read('lib/guest-analytics.ts');
const route = await read('app/api/guest-events/route.ts');
const analytics = await read('components/guest-analytics.tsx');
const privacy = await read('app/privacy/page.tsx');

test('the two measurement rows are allowed by the database constraint', () => {
  for (const name of ['signup_completed', 'signed_visit']) {
    assert.match(migration, new RegExp(`'${name}'`), `${name} missing from the constraint`);
  }
});

test('the collector accepts the signed_visit action and guards it like identify', () => {
  assert.match(migration, /p_action not in \('bootstrap','events','identify','signed_visit'\)/);
  assert.match(migration, /p_action in \('identify','signed_visit'\) and \(actor is null or actor is distinct from p_expected\)/);
});

test('both rows are written server-side and are idempotent', () => {
  // Deterministic ids are what make a repeat identify or a second page load on the same day a no-op.
  assert.match(migration, /md5\(p_guest::text\|\|':signup_completed'\)::uuid/);
  assert.match(migration, /md5\(p_guest::text\|\|':signed_visit:'\|\|to_char\(now\(\) at time zone 'UTC','YYYY-MM-DD'\)\)::uuid/);
  assert.match(migration, /on conflict do nothing/);
  // signup_completed only when the visitor really was linked to an account created after it arrived.
  assert.match(migration, /where exists\(select 1 from carvio_telemetry\.visitors v where v\.id=p_guest and v\.user_id=actor and v\.signup_conversion\)/);
});

test('a browser cannot submit either name as a client event', () => {
  const setLiteral = client.match(/const events = new Set\(\[(.*?)\]\);/s)?.[1] ?? '';
  assert.ok(setLiteral.length > 0);
  for (const name of ['signup_completed', 'signed_visit']) {
    assert.doesNotMatch(setLiteral, new RegExp(`"${name}"`), `${name} must stay out of the client allowlist`);
  }
});

test('the route accepts both authenticated actions and nothing else', () => {
  assert.match(route, /if\(action!=="identify"&&action!=="signed_visit"\)return reply\(400\)/);
  assert.match(route, /p_action:action,p_events:\[\]/);
  // The flag that gates the identify call gates this too.
  assert.match(route, /CARVIO_GUEST_IDENTIFY_ENABLED/);
});

test('the client sends the signed-in visit on a load that is not the sign-in itself', () => {
  assert.match(analytics, /action:"signed_visit"/);
  assert.match(analytics, /if\(!linking\)signedVisit\(\)/);
});

test('the privacy page says what the new measurement is, in both languages', () => {
  assert.match(privacy, /ברמת יום בלבד/);
  assert.match(privacy, /at day level only/);
  assert.match(privacy, /December 31, 2026/);
});
