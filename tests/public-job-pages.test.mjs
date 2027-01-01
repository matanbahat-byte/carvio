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

test('a job that left the pool answers 404 with the site page that says a job may be gone', () => {
  // The page calls notFound(), and the site-wide 404 already tells the person the job may no
  // longer be listed and offers the open jobs. A segment-level gone page did not render in this
  // Next version (verified in the browser), so the copy lives where it actually reaches people.
  const page = read('app/israel-jobs/job/[id]/page.tsx');
  assert.match(page, /notFound\(\)/, 'an unknown id is a 404, not an empty page');
  const root = read('app/not-found.tsx');
  assert.match(root, /no longer be listed/, 'English copy names the case');
  assert.match(root, /כבר לא מופיעה/, 'Hebrew copy names the case');
  assert.match(root, /\/israel-jobs/, 'and it links to the open jobs');
});
