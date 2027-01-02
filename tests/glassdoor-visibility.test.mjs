import test from 'node:test';
import assert from 'node:assert/strict';
import { glassdoorOffered } from '../lib/job-search.ts';

test('Glassdoor is offered when the search country is the visitor country', () => {
  assert.equal(glassdoorOffered('Israel', 'Israel'), true);
  assert.equal(glassdoorOffered('United States', 'United States'), true);
  assert.equal(glassdoorOffered('ישראל', 'Israel'), true);
});

test('Glassdoor is dropped when the visitor is somewhere else than the search', () => {
  assert.equal(glassdoorOffered('Austria', 'Israel'), false);
  assert.equal(glassdoorOffered('United States', 'Israel'), false);
  assert.equal(glassdoorOffered('Portugal', 'United States'), false);
});

test('with no visitor country we cannot judge, so the link stays with its caveat', () => {
  assert.equal(glassdoorOffered('Austria', ''), true);
  assert.equal(glassdoorOffered('', ''), true);
});
