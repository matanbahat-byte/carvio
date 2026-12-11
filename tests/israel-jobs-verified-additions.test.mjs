import { readFileSync } from 'node:fs';
import assert from 'node:assert/strict';
import test from 'node:test';
const json = (stem) => JSON.parse(readFileSync(new URL(`../data/${stem}.json`, import.meta.url)));
const base = json('israel-jobs-index');
const delta = json('israel-jobs-verified-additions');
const canonical = (url) => { const parsed = new URL(url); return `${parsed.host.toLowerCase()}${parsed.pathname.toLowerCase().replace(/\/$/, '')}`; };

test('the append has valid posting metadata and no internal duplicates', () => {
  assert.ok(Number.isFinite(Date.parse(delta.baseGeneratedAt)));
  const ids = new Set(), links = new Set();
  for (const job of delta.jobs) {
    assert.ok(job.id && job.title && job.location && job.company);
    assert.equal(new URL(job.url).protocol, 'https:');
    assert.ok(Number.isFinite(Date.parse(job.firstSeenAt)));
    assert.ok(!ids.has(job.id) && !links.has(canonical(job.url)));
    ids.add(job.id); links.add(canonical(job.url));
  }
});

test('the matching snapshot gets an additive, duplicate-free batch from registered companies', () => {
  if (base.generatedAt !== delta.baseGeneratedAt || base.jobs.length !== delta.baseJobCount) return;
  const ids = new Set(base.jobs.map(job => job.id));
  const links = new Set(base.jobs.map(job => canonical(job.url)));
  const companies = new Set(base.jobs.map(job => job.company));
  assert.ok(delta.jobs.length > 0);
  for (const job of delta.jobs) {
    assert.ok(!ids.has(job.id) && !links.has(canonical(job.url)));
    assert.ok(companies.has(job.company));
  }
});
