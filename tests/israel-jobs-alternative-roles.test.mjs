import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import { searchIsraelJobs } from '../lib/israel-jobs-index.ts';

const job = (id, title, location = 'Tel Aviv', postedAt = '2026-12-25T00:00:00Z') => ({ id, title, company: `Co ${id}`, location, postedAt, provider: 'greenhouse', url: `https://example.com/${id}` });
const index = { generatedAt: '2026-12-26T00:00:00Z', boardCount: 1, companyCount: 7, jobs: [
  job('ops', 'Operations Manager'),
  job('proc', 'מנהל רכש'),
  job('both', 'מנהל רכש, Operations Manager'),
  job('near', 'Sales Operations Manager'),
  job('other', 'Account Manager'),
  job('far', 'מנהל רכש', 'Haifa'),
  job('old', 'Operations Manager', 'Tel Aviv', '2026-11-01T00:00:00Z'),
] };
const role = 'מנהל רכש, מנהל תפעול';
const optedIn = { role, commaSeparatedRoles: true };

test('public jobs directory opts in to comma alternatives without changing other callers', () => {
  const page = readFileSync(new URL('../app/israel-jobs/page.tsx', import.meta.url), 'utf8');
  assert.match(page, /searchPublicIsraelJobs\(publicIsraelJobsIndex,/);
  assert.equal(searchIsraelJobs(index, { role }).total, 0);
  for (const singular of ['Operations Manager', 'מנהל רכש', 'Account Manager', '']) {
    const original = { role: singular, city: 'תל אביב', since: '7d' };
    assert.deepEqual(searchIsraelJobs(index, { ...original, commaSeparatedRoles: true }), searchIsraelJobs(index, original));
  }
});

test('comma alternatives match either role, keep the strongest label and count each job once', () => {
  const criteria = { ...optedIn, city: 'תל אביב', since: '7d' };
  const result = searchIsraelJobs(index, criteria);
  // Ordering inside direct matches follows match strength: the job whose title contains the
  // exact query phrase comes before one matched through a translated concept.
  assert.deepEqual(result.jobs.map(({ id, direct }) => [id, direct]), [['both', true], ['proc', true], ['ops', true], ['near', false]]);
  assert.equal(result.total, 4);
  assert.equal(result.directTotal, 3);
  assert.equal(result.companies, 4);
  assert.deepEqual(searchIsraelJobs(index, { ...criteria, role: ' , מנהל תפעול ， מנהל רכש, מנהל תפעול, ' }), result);
  assert.deepEqual(searchIsraelJobs(index, { ...criteria, limit: 1 }), { ...result, jobs: result.jobs.slice(0, 1) });
  assert.equal(searchIsraelJobs(index, { ...criteria, role: ',, ，' }).total, 0);
});

test('a direct alternative wins over a related one regardless of input order', () => {
  for (const role of ['Operations Manager, Sales Operations Manager', 'Sales Operations Manager, Operations Manager']) {
    const r = searchIsraelJobs(index, { role, commaSeparatedRoles: true });
    const sales = r.jobs.filter(j => j.id === 'near');
    assert.equal(sales.length, 1);
    assert.equal(sales[0].direct, true);
  }
});
