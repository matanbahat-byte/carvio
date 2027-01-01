import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

const read = path => readFileSync(new URL(`../${path}`, import.meta.url), 'utf8');

test('the CV-match handoff carries the job id in the link, not only in session storage', () => {
  const tailor = read('components/tailor-cv-for-job.tsx');
  assert.match(tailor, /jobId\?/, 'the button takes a job id');
  assert.match(tailor, /job: jobId/, 'the id travels in the URL');
  assert.match(read('app/find/page.tsx'), /jobId=\{job\.id\}/, 'find results pass the id');
  assert.match(read('app/israel-jobs/job/[id]/page.tsx'), /jobId=\{job\.id\}/, 'the job page passes the id');
});

test('the workspace can resolve a job from the id alone', () => {
  const workspace = read('app/_workspace/useWorkspace.tsx');
  assert.match(workspace, /params\.get\("job"\)/, 'the workspace reads the id');
  assert.match(workspace, /\/api\/israel-jobs\/job\?id=/, 'and asks the public endpoint for the job');
  const route = read('app/api/israel-jobs/job/route.ts');
  assert.match(route, /status: 404/, 'an unknown id is not described as a job');
  assert.doesNotMatch(route, /contactName|email|user/i, 'the endpoint returns public job facts only');
});
