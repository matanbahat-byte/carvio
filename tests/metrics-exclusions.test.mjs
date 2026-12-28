import assert from 'node:assert/strict';
import { test } from 'node:test';
import {
  INTERNAL_ACCOUNTS,
  INTERNAL_ACCOUNT_SQL,
  filterExternalAccounts,
  internalUserIdSql,
  isInternalAccount,
} from '../lib/metrics-exclusions.ts';

test('every account we created for testing is excluded from metrics', () => {
  for (const account of INTERNAL_ACCOUNTS) {
    assert.equal(isInternalAccount(account.email), true, account.email);
    assert.equal(isInternalAccount(account.email.toUpperCase()), true, account.email);
    assert.equal(isInternalAccount(`  ${account.email}  `), true, account.email);
  }
});

test('a new alias on our own mailbox is excluded without editing the list', () => {
  assert.equal(isInternalAccount('carvio.team+qa-anything-new@gmail.com'), true);
  assert.equal(isInternalAccount('carvio.team@gmail.com'), true);
  assert.equal(isInternalAccount('carvioqa1@guerrillamailblock.com'), true, 'numbered QA aliases are caught too');
  assert.equal(isInternalAccount('carvioqa28a@yopmail.com'), true);
});

test('real people are kept', () => {
  assert.equal(isInternalAccount('someone@gmail.com'), false);
  assert.equal(isInternalAccount('test@company.co.il'), false);
  assert.equal(isInternalAccount('matanbahat+work@gmail.com'), false);
});

test('rows without an email are never counted as external people', () => {
  assert.equal(isInternalAccount(''), false);
  assert.equal(isInternalAccount(null), false);
  assert.equal(isInternalAccount(undefined), false);
  const rows = [{ email: 'real@person.com' }, { email: 'carvio.team+qa1@gmail.com' }, { email: '' }, { email: null }];
  assert.deepEqual(filterExternalAccounts(rows), [{ email: 'real@person.com' }]);
});

test('the SQL predicate covers the same list, so a query cannot drift from the code', () => {
  for (const account of INTERNAL_ACCOUNTS) {
    assert.ok(INTERNAL_ACCOUNT_SQL.includes(`'${account.email.toLowerCase()}'`), account.email);
  }
  assert.ok(INTERNAL_ACCOUNT_SQL.includes("not like 'carvio.team+%'"));
  assert.ok(INTERNAL_ACCOUNT_SQL.includes("coalesce(email, '') <> ''"));
  assert.equal(internalUserIdSql('user_id'), `user_id not in (select id from auth.users where not (${INTERNAL_ACCOUNT_SQL}))`);
  assert.equal(internalUserIdSql('1; drop table auth.users'), `user_id not in (select id from auth.users where not (${INTERNAL_ACCOUNT_SQL}))`);
});
