import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';

// 18 Job Radar subscribers out of 111 verified accounts. The offer existed only on the results
// page; opening a job is the strongest intent moment the site has and it was unmonetised.

const page = await readFile(new URL('../app/israel-jobs/job/[id]/page.tsx', import.meta.url), 'utf8');

test('the job page carries the alert offer, in context mode', () => {
  assert.match(page, /import \{ JobRadar \} from '@\/components\/job-radar'/);
  assert.match(page, /<JobRadar language=\{language\} profile=\{radarProfile\} contextOffer matchCounts=\{radarCounts\} \/>/);
});

test('the counts are real index numbers for the search that led here', () => {
  assert.match(page, /const radarRole = role \|\| job\.title;/);
  assert.match(page, /searchPublicIsraelJobs\(publicIsraelJobsIndex, \{ role: radarRole, city, limit: 1 \}\)/);
  assert.match(page, /direct: radarMatch\.directTotal/);
  assert.match(page, /related: Math\.max\(0, radarMatch\.total - radarMatch\.directTotal\)/);
});

test('no offer when the index holds nothing for this role', () => {
  assert.match(page, /radarMatch\.total > 0 && <section id="job-radar-offer"/);
});

test('the profile handed to the offer is complete and Israel-scoped', () => {
  const profile = page.match(/const radarProfile = \{[^}]*\}/)?.[0] ?? '';
  for (const key of ['role', 'filterRole', 'location', 'country', 'radius', 'skills', 'seniority', 'workModel', 'employmentType', 'datePosted', 'industry', 'exclude']) {
    assert.ok(profile.includes(`${key}:`), `radarProfile missing ${key}`);
  }
  assert.match(profile, /country: 'Israel'/);
});
