import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { ROLE_SUGGESTIONS, roleOptionValues, topIndexTitles } from '../lib/role-suggestions.ts';

// The job-title field on the search page had no suggestions at all. The home page had a datalist;
// /find, where people actually search, did not.

test('every suggestion carries the term and the Hebrew label', () => {
  assert.ok(ROLE_SUGGESTIONS.length >= 12);
  for (const item of ROLE_SUGGESTIONS) {
    assert.ok(item.term.trim().length > 1, 'term missing');
    assert.ok(item.he.trim().length > 0, `Hebrew label missing for ${item.term}`);
  }
});

test('the datalist carries both languages, deduped and capped', () => {
  const values = roleOptionValues(['QA', '  ', 'software engineer']);
  assert.ok(values.includes('Software Engineer'));
  assert.ok(values.includes('מהנדס תוכנה'));
  assert.equal(values.filter(value => value.toLowerCase() === 'qa').length, 1, 'duplicate across case');
  assert.equal(new Set(values.map(value => value.toLowerCase())).size, values.length);
  assert.ok(roleOptionValues(Array.from({ length: 200 }, (_, index) => `Role ${index}`)).length <= 80);
});

test('index titles are only offered when the index really repeats them', () => {
  const titles = ['QA Engineer', 'QA Engineer', 'Unique Title', 'Another', 'Another', 'Another'];
  assert.deepEqual(topIndexTitles(titles), ['Another', 'QA Engineer']);
});

test('the search page wires the suggestions to the field', async () => {
  const page = await readFile(new URL('../app/find/page.tsx', import.meta.url), 'utf8');
  assert.match(page, /import \{ roleOptionValues, topIndexTitles \} from "@\/lib\/role-suggestions"/);
  assert.match(page, /<input required name="q" list="find-role-options"/);
  assert.match(page, /<datalist id="find-role-options">\{roleOptions\.map/);
  assert.match(page, /roleOptionValues\(topIndexTitles\(publicIsraelJobsIndex\.jobs\.map\(job => job\.title\)\)\)/);
});
