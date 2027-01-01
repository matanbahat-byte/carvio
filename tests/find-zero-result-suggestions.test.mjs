import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { suggestRolesForQuery } from '../lib/role-intent-suggestions.ts';

// Four queries a first-time job seeker actually types — משרה ראשונה, משרות ללא ניסיון,
// משרות חלקיות, משרות היברידיות — returned zero matches in production, because the index holds
// job titles and these name an attribute. The page offered only "try a shorter title".

test('attribute phrasings map to title words the index can hold', () => {
  for (const query of ['משרה ראשונה', 'משרות ללא ניסיון', 'junior', 'entry level']) {
    const terms = suggestRolesForQuery(query);
    assert.ok(terms.length > 0, `${query} produced no suggestions`);
    assert.ok(terms.some(term => /student|junior|intern|graduate/i.test(term)), `${query} missed the junior family`);
  }
  assert.ok(suggestRolesForQuery('משרות חלקיות').includes('part time'));
  // The query itself is never suggested back, so "hybrid" suggests the roles that carry it.
  assert.ok(!suggestRolesForQuery('hybrid').some(term => term.toLowerCase() === 'hybrid'));
  assert.ok(suggestRolesForQuery('hybrid').length > 0);
});

test('a real role title is left alone, and an empty query suggests nothing', () => {
  assert.deepEqual(suggestRolesForQuery('מנהל מוצר'), []);
  assert.deepEqual(suggestRolesForQuery('Product Manager'), []);
  assert.deepEqual(suggestRolesForQuery(''), []);
  assert.deepEqual(suggestRolesForQuery('   '), []);
});

test('suggestions are deduplicated and capped', () => {
  const terms = suggestRolesForQuery('משרה ראשונה');
  assert.equal(new Set(terms.map(term => term.toLowerCase())).size, terms.length);
  assert.ok(terms.length <= 6);
});

test('the page only renders a suggestion the inventory can back', async () => {
  const page = await readFile(new URL('../app/find/page.tsx', import.meta.url), 'utf8');
  assert.match(page, /suggestRolesForQuery\(q\)/);
  // Every suggestion is counted against the live index and zero-total ones are dropped.
  assert.match(page, /searchPublicIsraelJobs\(publicIsraelJobsIndex, \{ role: term, city: cityFilter, limit: 1, since \}\)\.total/);
  assert.match(page, /\.filter\(item => item\.total > 0\)/);
  // And it only appears when the search really found nothing.
  assert.match(page, /q && matches && !matches\.total/);
  assert.match(page, /roleSuggestions\.length > 0 && <section id="find-related-roles"/);
});
