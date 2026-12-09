import test from 'node:test';
import assert from 'node:assert/strict';
import { isIsraelLocation, searchIsraelJobs } from '../lib/israel-jobs-index.ts';

const job = (id, title, location, postedAt = '2026-12-01T00:00:00.000Z') => ({ id, title, company: 'Co' + id, location, url: `https://example.com/${id}`, provider: 'greenhouse', postedAt });
const index = { generatedAt: '2026-12-09T00:00:00.000Z', boardCount: 1, companyCount: 4, jobs: [
  job('1', 'Senior Product Manager', 'Tel Aviv, Israel'),
  job('2', 'Product Manager - Growth', 'Herzliya'),
  job('3', 'Manager, Product Marketing', 'Tel Aviv', '2026-12-05T00:00:00.000Z'),
  job('4', 'Software Engineer', 'Tel Aviv'),
] };

test('Israel location needs explicit evidence', () => {
  assert.equal(isIsraelLocation('Tel Aviv'), true);
  assert.equal(isIsraelLocation('Herzliya, Israel'), true);
  assert.equal(isIsraelLocation('Tel Aviv, Germany'), false);
  assert.equal(isIsraelLocation('Remote'), false);
  assert.equal(isIsraelLocation('New York, NY'), false);
  assert.equal(isIsraelLocation(''), false);
});
test('role search ranks exact matches before similar ones and filters by city', () => {
  const all = searchIsraelJobs(index, { role: 'Product Manager' });
  assert.deepEqual(all.jobs.map(j => j.id).slice(0, 2).sort(), ['1', '2']);
  assert.equal(all.jobs.find(j => j.id === '4'), undefined);
  assert.equal(all.jobs.find(j => j.id === '3')?.tier, 2);
  const tlv = searchIsraelJobs(index, { role: 'Product Manager', city: 'תל אביב' });
  assert.ok(tlv.jobs.every(j => j.location.includes('Tel Aviv')));
  assert.equal(tlv.jobs.find(j => j.id === '2'), undefined);
});
test('empty role returns nothing and limit is respected', () => {
  assert.equal(searchIsraelJobs(index, { role: ' ' }).total, 0);
  assert.equal(searchIsraelJobs(index, { role: 'Product Manager', limit: 1 }).jobs.length, 1);
});
