import test from 'node:test';
import assert from 'node:assert/strict';
import { radarJobSaveHandoff } from '../lib/job-radar-workspace.ts';

const job = { title: ' Product Manager ', company: 'Acme', location: 'Tel Aviv', source_url: 'https://boards.greenhouse.io/acme/jobs/123' };

test('radar save handoff carries validated job details to the workspace quick-add', () => {
  const handoff = radarJobSaveHandoff(job, 'he');
  assert.equal(handoff.quick, true);
  assert.equal(handoff.commit, true);
  assert.equal(handoff.role, 'Product Manager');
  assert.equal(handoff.company, 'Acme');
  assert.equal(handoff.location, 'Tel Aviv');
  assert.equal(handoff.jobUrl, 'https://boards.greenhouse.io/acme/jobs/123');
  assert.equal(handoff.language, 'he');
});

test('radar save handoff requires a role and company and defaults language to en', () => {
  assert.equal(radarJobSaveHandoff({ ...job, title: '  ' }, 'he'), null);
  assert.equal(radarJobSaveHandoff({ ...job, company: '' }, 'en'), null);
  assert.equal(radarJobSaveHandoff(job, 'fr').language, 'en');
});

test('radar save handoff drops an unusable source URL and bounds field lengths', () => {
  const noUrl = radarJobSaveHandoff({ ...job, source_url: 'javascript:alert(1)' }, 'en');
  assert.equal('jobUrl' in noUrl, false);
  const emptyLocation = radarJobSaveHandoff({ ...job, location: ' ' }, 'en');
  assert.equal('location' in emptyLocation, false);
  const long = radarJobSaveHandoff({ ...job, title: 'x'.repeat(200), location: 'y'.repeat(200) }, 'en');
  assert.equal(long.role.length, 120);
  assert.equal(long.location.length, 120);
});
