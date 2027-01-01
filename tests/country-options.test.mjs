import test from 'node:test';
import assert from 'node:assert/strict';
import { countryOptions, countryOptionsFor } from '../lib/country-options.ts';

test('the country picker reads in the language the reader sees, with Israel first', () => {
  const he = countryOptionsFor('he');
  const en = countryOptionsFor('en');
  assert.equal(he.length, countryOptions.length);
  assert.equal(en.length, countryOptions.length);
  assert.equal(he[0], 'Israel');
  assert.equal(en[0], 'Israel');
  assert.ok(he.indexOf('Netherlands') < he.indexOf('Nepal'), 'in Hebrew הולנד must come before נפאל');
  assert.ok(en.indexOf('Nepal') < en.indexOf('Netherlands'), 'in English Nepal must come before Netherlands');
  assert.deepEqual([...he].sort(), [...en].sort(), 'same countries, only the order changes');
});
