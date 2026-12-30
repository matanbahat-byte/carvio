import test from 'node:test';
import assert from 'node:assert/strict';
import { summarizeJobInventory } from '../lib/daily-alert-inventory.ts';

const at = '2026-12-29T18:59:47.928Z';
const row = (key, extra = {}) => ({ id: `workday:acme:${key}`, title: 'Engineer', company: 'Acme', location: 'Tel Aviv, Israel', url: `https://ats.example/jobs/${key}`, provider: 'workday', postedAt: null, ...extra });

test('a verified carry-over counts in the API exactly as it counts on the site', () => {
  const fresh = row('fresh');
  const verified = row('verified', { verifiedAt: '2026-12-29T18:00:00.000Z' });
  const stale = row('stale', { verifiedAt: '2026-12-26T18:00:00.000Z' });
  const unverified = row('unverified');
  const index = { generatedAt: at, boardCount: 1, companyCount: 1, unavailableBoards: ['workday:acme'], jobs: [fresh, verified, stale, unverified] };
  const summary = summarizeJobInventory(index);
  assert.equal(summary.jobs, 1, 'only the verified carry-over comes back with the failed board');
});

test('without a failure the count is unchanged', () => {
  const index = { generatedAt: at, boardCount: 1, companyCount: 1, unavailableBoards: [], jobs: [row('a'), row('b')] };
  assert.equal(summarizeJobInventory(index).jobs, 2);
});
