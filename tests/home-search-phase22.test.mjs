import test from 'node:test';
import assert from 'node:assert/strict';
import { chooseHomeCountry, homeFeaturedFields, homeInventory, verifiedHomeIndex } from '../lib/home-search.ts';

test('valid saved country beats the Israel hint; changing UI language is not a country choice', () => {
  assert.deepEqual(chooseHomeCountry('France', 'United States', true), { value: 'France', selection: 'restored' });
  assert.deepEqual(chooseHomeCountry('not-a-country', 'ארצות הברית', true), { value: 'United States', selection: 'restored' });
  assert.deepEqual(chooseHomeCountry('', '', true), { value: 'Israel', selection: 'default' });
  assert.deepEqual(chooseHomeCountry('', '', false), { value: '', selection: 'default' });
});

test('verified number is rejected for stale, far-future, incomplete and invalid snapshots', () => {
  const iso = '2026-12-24T06:00:00.000Z';
  const now = Date.parse(iso);
  const valid = { jobs: 4541, generatedAt: iso };
  assert.deepEqual(homeInventory(valid, now), valid);
  assert.equal(homeInventory(valid, now + 48 * 3600000 + 1), null);
  assert.equal(homeInventory(valid, now - 300001), null);
  for (const invalid of [null, {}, { ...valid, jobs: 0 }, { ...valid, jobs: '4541' }, { ...valid, jobs: 0.5 }, { ...valid, generatedAt: 'n/a' }]) {
    assert.equal(homeInventory(invalid, now), null);
  }
});

test('featured fields are allowlisted, ordered by editorial shortlist and never counted from an unavailable board', () => {
  assert.deepEqual(homeFeaturedFields(['customer-success', 'private text', 'data-analyst', 'data-analyst']).map(f => f.slug), ['data-analyst', 'customer-success']);
  assert.deepEqual(homeFeaturedFields('customer-success'), []);
  const jobs = [
    { id: 'greenhouse:available:1', company: 'Fixture employer' },
    { id: 'greenhouse:unavailable:1', company: 'Prior record' },
    { id: 'greenhouse:available:2', company: '  ' },
  ];
  assert.deepEqual(verifiedHomeIndex({ jobs, unavailableBoards: ['greenhouse:unavailable'] }).jobs, [jobs[0]]);
});

// The landing must never label the QA sample as current production inventory.
test('home inventory presentation uses live counts only when supported by the snapshot', async () => {
  const { homeInventoryStatus } = await import('../lib/home-search.ts');
  const now = Date.parse('2026-12-25T11:00:00Z');
  const raw = { jobs: 147, companies: 103, generatedAt: new Date(now - 3_600_000).toISOString(), unavailableBoards: 0 };
  assert.deepEqual(homeInventoryStatus(raw, false, now), { jobs: 147, companies: 103, generatedAt: raw.generatedAt, fresh: true, sample: false, new24h: null });
  assert.equal(homeInventoryStatus(raw, true, now).fresh, false);
  assert.equal(homeInventoryStatus({ ...raw, unavailableBoards: 1 }, false, now).fresh, false);
  assert.equal(homeInventoryStatus(raw, false, now + 86_400_000).fresh, false);
  assert.equal(homeInventoryStatus(raw, false, now + 172_800_000).jobs, null);
  assert.equal(homeInventoryStatus({ ...raw, companies: 148 }, false, now).companies, null);
});
