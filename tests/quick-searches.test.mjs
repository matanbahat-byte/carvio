import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { QUICK_SEARCHES } from '../lib/popular-searches.ts';

// The visitor who lands on the search page with no query gets a blank form and nothing to click.
// Demand data cannot choose the chips yet (13 of 41 searches in 30 days carry a role key), so the
// list is what the index actually holds in quantity, and every chip must lead to real results.

test('every chip has one term and both labels', () => {
  assert.ok(QUICK_SEARCHES.length >= 6 && QUICK_SEARCHES.length <= 10);
  for (const item of QUICK_SEARCHES) {
    assert.ok(item.term.trim().length > 1, 'term missing');
    assert.ok(item.he.trim().length > 0, `he label missing for ${item.term}`);
    assert.ok(item.en.trim().length > 0, `en label missing for ${item.term}`);
  }
  assert.equal(new Set(QUICK_SEARCHES.map(item => item.term)).size, QUICK_SEARCHES.length, 'duplicate term');
});

test('the page renders the chips only when there is no query yet', async () => {
  const page = await readFile(new URL('../app/find/page.tsx', import.meta.url), 'utf8');
  assert.match(page, /import \{ QUICK_SEARCHES \} from "@\/lib\/popular-searches"/);
  assert.match(page, /\{!q && <div data-quick-searches/);
  assert.match(page, /data-quick-search=\{item\.term\}/);
  // The label follows the interface language, the query term does not.
  assert.match(page, /\{he \? item\.he : item\.en\}/);
});
