import { readFileSync } from 'node:fs';
import assert from 'node:assert/strict';
import test from 'node:test';
const json = (stem) => JSON.parse(readFileSync(new URL(`../data/${stem}.json`, import.meta.url)));
const base = json('israel-jobs-index');
const deltas = [json('israel-jobs-verified-additions'), json('israel-jobs-verified-additions-batch2'), json('israel-jobs-verified-additions-batch3'), json('israel-jobs-verified-additions-batch4')];
const canonical = (url) => {
  const parsed = new URL(url);
  // Employer board pages distinguish jobs only by query id (e.g. ?gh_jid=); keep it so distinct roles are not false duplicates.
  const jid = parsed.searchParams.get('gh_jid');
  return `${parsed.host.toLowerCase()}${parsed.pathname.toLowerCase().replace(/\/$/, '')}${jid ? `?gh_jid=${jid}` : ''}`;
};

test('each append has valid posting metadata and no internal duplicates', () => {
  const ids = new Set(), links = new Set();
  for (const delta of deltas) {
    assert.ok(Number.isFinite(Date.parse(delta.baseGeneratedAt)));
    for (const job of delta.jobs) {
      assert.ok(job.id && job.title && job.location && job.company);
      assert.equal(new URL(job.url).protocol, 'https:');
      assert.ok(Number.isFinite(Date.parse(job.firstSeenAt)));
      assert.ok(!ids.has(job.id) && !links.has(canonical(job.url)));
      ids.add(job.id); links.add(canonical(job.url));
    }
  }
});

test('the matching snapshot gets additive, duplicate-free batches from registered companies', () => {
  if (deltas.some(delta => base.generatedAt !== delta.baseGeneratedAt || base.jobs.length !== delta.baseJobCount)) return;
  const ids = new Set(base.jobs.map(job => job.id));
  const links = new Set(base.jobs.map(job => canonical(job.url)));
  const companies = new Set(base.jobs.map(job => job.company));
  for (const delta of deltas) {
    assert.ok(delta.jobs.length > 0);
    // New employers must be declared explicitly; each declared name must be genuinely new and used.
    const declared = new Set(delta.newCompanies || []);
    for (const name of declared) assert.ok(!companies.has(name) && delta.jobs.some(job => job.company === name));
    for (const job of delta.jobs) {
      assert.ok(!ids.has(job.id) && !links.has(canonical(job.url)));
      assert.ok(companies.has(job.company) || declared.has(job.company));
      ids.add(job.id); links.add(canonical(job.url));
    }
  }
});
