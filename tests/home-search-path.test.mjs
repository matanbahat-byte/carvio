import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

const shared = readFileSync('app/_workspace/SharedViews.tsx', 'utf8');
const home = readFileSync('components/home-public-search.tsx', 'utf8');
const gate = readFileSync('components/workspace-access.tsx', 'utf8');

test('the landing bottom navigation sends its search tab to the public search page', () => {
  // On the landing the tab must open /find, not the workspace, or a phone visitor
  // who taps the most obvious search affordance never reaches the search page.
  const nav = shared.slice(shared.indexOf('export function renderMobileNavigation'));
  assert.match(nav, /if \(isLanding && view === "search"\) \{ window\.location\.assign\(`\/find\?lang=\$\{language\}`\); return; \}/);
  assert.match(nav, /return; \} openMobileView\(view\); \}\} type="button"/);
});

test('the home search form submits to /find as the home surface', () => {
  const form = readFileSync('components/public-search-form.tsx', 'utf8');
  assert.match(home, /<PublicSearchForm surface="home"/);
  assert.match(form, /action="\/find" method="get"/);
});

test('an empty country explains itself instead of silently blocking the search', () => {
  // preventDefault suppresses the browser's own bubble, which speaks the browser's language.
  assert.match(home, /onInvalid=\{event => \{ event\.preventDefault\(\); setNeedCountry\(true\); \}\}/);
  assert.match(home, /role="alert"[\s\S]{0,160}בחרו מדינה כדי להתחיל לחפש/);
  assert.match(home, /Choose a country to start searching\./);
});

// This one asserts the locked-workspace markup that ships in #391. It is red on a branch that
// does not contain #391 and green on the merge ref once #391 is in main: merge #391 first.
test('the locked workspace keeps a visible guest path to the job search', () => {
  assert.match(gate, /rounded-xl border border-\[#0f766e\] bg-white[\s\S]{0,400}Continue to job search as a guest|rounded-xl border border-\[#0f766e\] bg-white[\s\S]{0,400}המשך לחיפוש משרות כאורח/);
  assert.match(gate, /Searching jobs never needs an account\./);
});
