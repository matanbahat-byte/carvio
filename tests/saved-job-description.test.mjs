import test from 'node:test';
import assert from 'node:assert/strict';
import { withFetchedJobDescription } from '../lib/saved-job-description.ts';

const POSTING = `Global Procurement Manager
Transmit Security · Tel Aviv
Requirements:
8+ years of procurement experience in SaaS companies
Proven negotiation record with enterprise vendors
Bachelor's degree in a relevant field
Advantage: experience with licensing models`;

test('fills a saved job with no description from the fetched posting', () => {
  const job = { id: 'a1', role: 'Global Procurement Manager', company: 'Transmit Security', jobUrl: 'https://jobs.lever.co/x/11111111-1111-1111-1111-111111111111', requirements: '', jobDescription: '', requirementEvidence: [] };
  const next = withFetchedJobDescription(job, POSTING);
  assert.notEqual(next, job);
  assert.equal(next.jobDescription, POSTING.trim());
  assert.ok(next.requirements.includes('8+ years of procurement experience'));
  assert.ok(next.requirementEvidence.length > 0);
  assert.ok(next.requirementEvidence.every(r => r.evidence === '' && r.requirement));
  assert.equal(next.role, job.role);
});

test('never overwrites requirements or description the job already has', () => {
  const job = { id: 'a2', requirements: 'Existing requirement', jobDescription: '', requirementEvidence: [{ requirement: 'Existing requirement', evidence: 'My evidence', category: 'experience' }] };
  const next = withFetchedJobDescription(job, POSTING);
  assert.equal(next, job);
  const described = { id: 'a3', requirements: '', jobDescription: 'Already pasted', requirementEvidence: [] };
  assert.equal(withFetchedJobDescription(described, POSTING), described);
});

test('keeps existing evidence rows and ignores empty postings', () => {
  const existing = [{ requirement: 'Old', evidence: 'Proof', category: 'skill' }];
  const job = { id: 'a4', requirements: '', jobDescription: '', requirementEvidence: existing };
  const next = withFetchedJobDescription(job, POSTING);
  assert.equal(next, job);
  assert.equal(withFetchedJobDescription({ id: "partial" }, "A short company intro.").requirements, undefined);
  assert.equal(withFetchedJobDescription(job, '   '), job);
  assert.equal(withFetchedJobDescription(job, ''), job);
});


import { indexedJobAvailabilityUrl } from '../lib/indexed-job-availability-url.ts';
test('matches only a trusted exact indexed branded URL, leaving unsupported URLs unsupported', () => {
  const url = 'https://careers.example.test/opening?job=12345';
  const jobs = [{ id: 'greenhouse:sampleboard:12345', provider: 'greenhouse', url }];
  const canonical = 'https://job-boards.greenhouse.io/sampleboard/jobs/12345';
  assert.equal(indexedJobAvailabilityUrl(url, jobs), canonical);
  assert.equal(indexedJobAvailabilityUrl(canonical, jobs), canonical);
  assert.equal(indexedJobAvailabilityUrl(url + '&other=1', jobs), url + '&other=1');
  assert.equal(indexedJobAvailabilityUrl(url, [{ ...jobs[0], id: 'greenhouse:bad/slug:12345' }]), url);
});
