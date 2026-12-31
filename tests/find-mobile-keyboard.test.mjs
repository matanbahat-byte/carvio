import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';

// On a phone the search field is the whole product: the keyboard that opens decides whether a
// Hebrew or English job title can be typed without fighting autocorrect. The /find inputs carried
// no keyboard hints at all, while the home search field already asked for type="search".

const page = await readFile(new URL('../app/find/page.tsx', import.meta.url), 'utf8');
const field = (name) => {
  const match = page.match(new RegExp(`<input [^>]*name="${name}"[^>]*>`));
  assert.ok(match, `no input named ${name}`);
  return match[0];
};

test('the job title field asks for a search key, not a sentence keyboard', () => {
  const q = field('q');
  assert.match(q, /enterKeyHint="search"/);
  assert.match(q, /inputMode="search"/);
  // A role name is not a sentence: no auto-capitalisation, no autocorrect, no spell squiggles.
  assert.match(q, /autoCapitalize="none"/);
  assert.match(q, /autoCorrect="off"/);
  assert.match(q, /spellCheck=\{false\}/);
  // The browser must not autofill a saved address or email over the job title.
  assert.match(q, /autoComplete="off"/);
});

test('the city field capitalises words but still submits on a search key', () => {
  const city = field('city');
  assert.match(city, /enterKeyHint="search"/);
  assert.match(city, /autoCapitalize="words"/);
  assert.match(city, /autoComplete="off"/);
});

test('the search still submits as a plain GET to /find', async () => {
  const form = await readFile(new URL('../components/public-search-form.tsx', import.meta.url), 'utf8');
  assert.match(form, /action="\/find" method="get"/);
});

test('the home search field keeps the attributes it already had', async () => {
  const home = await readFile(new URL('../components/home-public-search.tsx', import.meta.url), 'utf8');
  assert.match(home, /<input name="q" type="search"/);
  assert.match(home, /autoComplete="off"/);
});
