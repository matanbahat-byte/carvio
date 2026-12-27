import { test } from 'node:test';
import assert from 'node:assert/strict';
import { searchSignupReturnPath } from '../lib/public-search-auth-return.ts';

test('search signup permits only a fresh, fixed internal search route', () => {
  const startedAt = 100000000;
  const state = { startedAt, role: 'Data Analyst', country: 'Israel', city: 'Tel Aviv', language: 'he', href: 'https://example.invalid' };
  assert.equal(searchSignupReturnPath(JSON.stringify(state), startedAt + 1000), '/find?lang=he&q=Data+Analyst&country=Israel&city=Tel+Aviv');
  for (const candidate of ['', 'oops', JSON.stringify({ ...state, role: '  ' }), JSON.stringify({ ...state, language: 'zz' })]) assert.equal(searchSignupReturnPath(candidate, startedAt), null);
  assert.equal(searchSignupReturnPath(JSON.stringify({...state, since:'7d'}), startedAt + 1000), '/find?lang=he&q=Data+Analyst&country=Israel&city=Tel+Aviv&since=7d');
  assert.equal(searchSignupReturnPath(JSON.stringify(state), startedAt - 1), null);
  assert.equal(searchSignupReturnPath(JSON.stringify(state), startedAt + 1800001), null);
});
