import test from 'node:test';
import assert from 'node:assert/strict';
import { findFormCountry } from '../lib/job-search.ts';

test('empty country defaults to Israel for the find form', () => {
  assert.equal(findFormCountry(''), 'Israel');
  assert.equal(findFormCountry('   '), 'Israel');
});

test('explicit country choices always win over the default', () => {
  assert.equal(findFormCountry('Germany'), 'Germany');
  assert.equal(findFormCountry('גרמניה'), 'Germany');
  assert.equal(findFormCountry('ישראל'), 'Israel');
});
