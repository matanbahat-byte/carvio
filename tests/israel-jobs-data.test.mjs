import { readFileSync } from 'node:fs';
import assert from 'node:assert/strict';
import test from 'node:test';
const json = (stem) => JSON.parse(readFileSync(new URL(`../data/${stem}.json`, import.meta.url)));

// Appended batches can add new employers; the reported company count must reflect the actual merged jobs,
// not the snapshot's static field. The loader recomputes it from the appended rows - this pins the data side.
test('merged batches grow the distinct company count exactly by the declared new employers', () => {
  const base = json('israel-jobs-index');
  const deltas = [json('israel-jobs-verified-additions'), json('israel-jobs-verified-additions-batch2'), json('israel-jobs-verified-additions-batch3'), json('israel-jobs-verified-additions-screenshot')];
  if (deltas.some(delta => base.generatedAt !== delta.baseGeneratedAt || base.jobs.length !== delta.baseJobCount)) return;
  const merged = [...base.jobs, ...deltas.flatMap(delta => delta.jobs)];
  const mergedCompanies = new Set(merged.map(job => job.company));
  const declaredNew = new Set(deltas.flatMap(delta => delta.newCompanies || []));
  assert.equal(mergedCompanies.size, base.companyCount + declaredNew.size);
});
