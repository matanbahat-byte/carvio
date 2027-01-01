import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';

// The site moved from carvio-pi.vercel.app to carviojobs.com on 28 Dec. The old host kept
// answering 200 with the same pages and the home page carried no canonical, so the two origins
// competed in search. These two pins keep the fix in place.

const layout = await readFile(new URL('../app/layout.tsx', import.meta.url), 'utf8');
const move = await readFile(new URL('../components/domain-move.tsx', import.meta.url), 'utf8');

test('the root metadata canonicalises every route to itself', () => {
  assert.match(layout, /metadataBase: new URL\("https:\/\/carviojobs\.com"\)/);
  assert.match(layout, /alternates: \{ canonical: "\.\/" \}/);
});

test('the legacy host is kept out of the index without breaking the move', () => {
  assert.match(move, /isLegacyHost\(location\.hostname\)/);
  assert.match(move, /meta\.name="robots";meta\.content="noindex, follow"/);
  // The client-side move must stay: a server redirect would drop the saved-data carry-over.
  assert.match(move, /location\.replace\(moveTarget\(\)/);
});
