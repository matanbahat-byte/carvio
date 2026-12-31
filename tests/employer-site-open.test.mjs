import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';

const read = path => readFile(new URL(`../${path}`, import.meta.url), 'utf8');
const migration = await read('supabase/migrations/20261231120000_employer_site_open.sql');
const route = await read('app/api/israel-jobs/open/route.ts');
const client = await read('lib/guest-analytics.ts');

test('the employer exit has a name the database accepts', () => {
  assert.match(migration, /'employer_site_opened'/);
  assert.match(migration, /method='employer_site'|'employer_site'/);
});

test('the collector accepts the server-only action and keeps the identity guard off it', () => {
  assert.match(migration, /p_action not in \('bootstrap','events','identify','signed_visit','employer_open'\)/);
  // employer_open is not an authenticated action: the guard must still name only the two that are.
  assert.match(migration, /p_action in \('identify','signed_visit'\) and \(actor is null or actor is distinct from p_expected\)/);
  assert.doesNotMatch(migration, /'employer_open'[^)]*actor is null/);
});

test('the row is one per visitor per day, so a visitor opening five postings counts once', () => {
  assert.match(migration, /md5\(p_guest::text\|\|':employer_open:'\|\|to_char\(now\(\) at time zone 'UTC','YYYY-MM-DD'\)\)::uuid/);
  assert.match(migration, /on conflict do nothing/);
});

test('every redirect to the employer records it first', () => {
  // The only bare 303 left may be the one inside the helper that records the exit.
  const handler = route.slice(route.indexOf('export async function POST'));
  assert.doesNotMatch(handler, /new Response\(null, \{ status: 303/, 'redirects in the handler must go through redirectToEmployer');
  const calls = handler.match(/return redirectToEmployer\(request,/g) || [];
  assert.equal(calls.length, 5, `expected the five live-posting redirects, found ${calls.length}`);
});

test('measurement can never delay or break the redirect', () => {
  assert.match(route, /catch \{ \/\* Measurement never blocks the redirect\. \*\/ \}/);
  // The record happens before the response is built, inside a try, and the redirect is returned either way.
  const helper = route.slice(route.indexOf('async function redirectToEmployer'), route.indexOf('export async function POST'));
  assert.match(helper, /try \{/);
  assert.match(helper, /return new Response\(null, \{ status: 303/);
});

test('a browser cannot submit the name as its own event', () => {
  const setLiteral = client.match(/const events = new Set\(\[(.*?)\]\);/s)?.[1] ?? '';
  assert.ok(setLiteral.length > 0);
  assert.doesNotMatch(setLiteral, /"employer_site_opened"/);
});
