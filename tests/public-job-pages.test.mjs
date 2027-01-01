import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

const read = path => readFileSync(new URL(`../${path}`, import.meta.url), 'utf8');

test('a job page is indexable and carries canonical plus language alternates', () => {
  const page = read('app/israel-jobs/job/[id]/page.tsx');
  assert.match(page, /robots: \{ index: true, follow: true \}/, 'the approved surface is indexable');
  assert.match(page, /alternates: \{ canonical, languages \}/, 'canonical and hreflang are set');
  assert.match(page, /jobsAlternates\(path, language\)/, 'the alternates come from the shared helper');
});

test('the sitemap lists jobs with their own lastmod and both languages', () => {
  const sitemap = read('app/sitemap.ts');
  assert.match(sitemap, /publicIsraelJobsIndex\.jobs\.flatMap/, 'jobs come from the pool');
  assert.match(sitemap, /lastModified/, 'each entry carries a real change date');
  assert.match(sitemap, /israel-jobs\/job\//, 'the job path is built once');
});

test('a job that left the pool gets its own gone page, not the generic one', () => {
  const gone = read('app/israel-jobs/job/[id]/not-found.tsx');
  assert.match(gone, /no longer open/, 'English copy is present');
  assert.match(gone, /כבר לא פתוחה/, 'Hebrew copy is present');
  assert.match(gone, /JOBS_HUB/, 'it points back at the open jobs');
});
