import test from 'node:test';
import assert from 'node:assert/strict';
import { destinationById, destinationSearches } from '../lib/relocation-destinations.ts';

const lisbon = destinationById('lisbon');

test('a Lisbon search names Lisbon inside the LinkedIn keywords and keeps the location parameter', () => {
  const linkedin = destinationSearches('Customer Support', lisbon).find(link => link.id === 'linkedin');
  const url = new URL(linkedin.url);
  assert.match(url.searchParams.get('keywords'), /Customer Support Lisbon Portugal/);
  assert.equal(url.searchParams.get('location'), 'Lisbon, Portugal');
});

test('the Indeed link goes to the country site, never www, for a destination that has one', () => {
  const indeed = destinationSearches('Customer Support', lisbon).find(link => link.id === 'indeed');
  const url = new URL(indeed.url);
  assert.equal(url.hostname, 'pt.indeed.com');
  assert.equal(url.searchParams.get('l'), 'Lisbon, Portugal');
});

test('Glassdoor is not offered, because it answers a Lisbon search with United States results', () => {
  const ids = destinationSearches('Customer Support', lisbon).map(link => link.id);
  assert.deepEqual(ids, ['linkedin', 'indeed']);
});

test('a destination whose country has no Indeed site offers LinkedIn only', () => {
  const limassol = destinationById('limassol');
  const ids = destinationSearches('Customer Support', limassol).map(link => link.id);
  assert.deepEqual(ids, ['linkedin']);
});
