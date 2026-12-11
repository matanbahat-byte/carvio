import test from 'node:test';
import assert from 'node:assert/strict';
import { searchIsraelJobs } from '../lib/israel-jobs-index.ts';
import { indexedJobDates } from '../lib/indexed-job-dates.ts';

const now = Date.parse('2026-12-11T07:30:00Z');
const day = 86_400_000;
const ago = ms => new Date(now - ms).toISOString();
const job = (id, postedAt, firstSeenAt = null) => ({ id, title: 'Data Scientist', company: 'Fixture Co', location: 'Tel Aviv, Israel', provider: 'lever', url: 'https://example.test/' + id, postedAt, firstSeenAt });
const index = { generatedAt: ago(3 * day), boardCount: 1, companyCount: 1, jobs: [
  job('now', ago(0)), job('future', ago(-1)), job('one', ago(day)), job('three', ago(3 * day)), job('seven', ago(7 * day)), job('older', ago(7 * day + 1), ago(1)), job('first-seen-only', null, ago(1)), job('unknown', null), job('bad', 'not a date', ago(1)),
] };

test('24h, 3d and 7d filter on actual published time, relative to the visit', () => {
  const ids = since => searchIsraelJobs(index, { role: 'Data Scientist', city: 'תל אביב', since, now, freshnessBasis: 'published' }).jobs.map(j => j.id);
  assert.deepEqual(ids('24h'), ['now', 'one']);
  assert.deepEqual(ids('3d'), ['now', 'one', 'three']);
  assert.deepEqual(ids('7d'), ['now', 'one', 'three', 'seven']);
  assert.equal(ids(undefined).length, 9, 'All retains unknown dates');
  assert.equal(searchIsraelJobs(index, { role: '', since: '3d', now, freshnessBasis: 'published' }).total, 3);
});

test('publication, first seen and actual per-job verification are independent', () => {
  assert.deepEqual(indexedJobDates({ postedAt: ago(day), firstSeenAt: ago(1), verifiedAt: ago(2) }, now), { published: ago(day), firstSeen: ago(1), verified: ago(2) });
  assert.deepEqual(indexedJobDates({ postedAt: 'bad', firstSeenAt: ago(1), generatedAt: ago(2) }, now), { published: null, firstSeen: ago(1), verified: null });
  assert.deepEqual(indexedJobDates({ postedAt: ago(-1), verifiedAt: ago(-2) }, now), { published: null, firstSeen: null, verified: null });
});
