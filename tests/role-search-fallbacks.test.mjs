import assert from 'node:assert/strict';
import { test } from 'node:test';
import { roleSearchFallbacks } from '../lib/role-search-fallbacks.ts';

test('a field name a job seeker types finds a title the index actually holds', () => {
  assert.deepEqual(roleSearchFallbacks('פיתוח תוכנה').slice(0, 2), ['מפתח תוכנה', 'software developer']);
  assert.deepEqual(roleSearchFallbacks('פיננסים').slice(0, 2), ['finance', 'חשבונאות']);
  assert.deepEqual(roleSearchFallbacks('רו״ח').slice(0, 1), ['accountant']);
  assert.deepEqual(roleSearchFallbacks('הייטק').slice(0, 1), ['software']);
  assert.deepEqual(roleSearchFallbacks('משאבי אנוש').slice(0, 1), ['HR']);
});

test('a query that already works is not rewritten into itself', () => {
  const list = roleSearchFallbacks('מפתח תוכנה');
  assert.ok(!list.some(item => item.toLowerCase() === 'מפתח תוכנה'));
  assert.deepEqual(list, [], 'a query that already matches is left alone');
  assert.deepEqual(roleSearchFallbacks(''), []);
  assert.deepEqual(roleSearchFallbacks('רופא שיניים'), []);
});

test('the list stays short so one search never fans out', () => {
  for (const query of ['פיתוח תוכנה', 'פיננסים', 'רו״ח', 'תפעול', 'שיווק']) {
    assert.ok(roleSearchFallbacks(query).length <= 4, query);
  }
});
