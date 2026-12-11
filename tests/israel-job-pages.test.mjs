import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import { jobPageNumber, jobPageBounds, professionPageHref } from '../lib/israel-job-pages.ts';
import { searchIsraelJobs } from '../lib/israel-jobs-index.ts';

test('profession pages preserve the complete exact ordered result set without overlap', () => {
  const index = JSON.parse(readFileSync(new URL('../data/israel-jobs-index.json', import.meta.url)));
  const result = searchIsraelJobs(index, { role: 'Software Engineer', limit: index.jobs.length, exact: true });
  assert.ok(result.total > 50);
  const jobs = [];
  for (let page = 1, bounds; (bounds = jobPageBounds(result.jobs.length, page)); page++) {
    const pageJobs = result.jobs.slice(bounds.start, bounds.end);
    assert.ok(pageJobs.length <= 50);
    jobs.push(...pageJobs);
  }
  assert.deepEqual(jobs.map(j => j.id), result.jobs.map(j => j.id));
  assert.equal(new Set(jobs.map(j => j.id)).size, result.total);
  assert.deepEqual(jobPageBounds(131, 3), { start: 100, end: 131, last: 3 });
  assert.equal(jobPageBounds(131, 4), null);
});

test('page parameters are bounded and category and language are preserved', () => {
  for (const input of [undefined, ['2','3'], '0', '1e4', '01', '-1']) assert.equal(jobPageNumber(input), 1);
  assert.equal(jobPageNumber('3'), 3);
  assert.equal(professionPageHref('software-engineer', 'en', 2), '/israel-jobs/software-engineer?lang=en&page=2');
  assert.equal(professionPageHref('software-engineer', 'he', 2), '/israel-jobs/software-engineer?page=2');
  assert.equal(professionPageHref('software-engineer', 'he', 1), '/israel-jobs/software-engineer');
});
