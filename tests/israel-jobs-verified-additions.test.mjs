import { isHeldIsraelJob } from '../lib/israel-jobs-index.ts';
import { ISRAEL_WORKDAY_BOARDS } from '../lib/israel-workday-registry.ts';
import { readFileSync } from 'node:fs';
import assert from 'node:assert/strict';
import test from 'node:test';
import { ISRAEL_JOB_BOARDS } from '../lib/israel-job-registry.ts';
import { ISRAEL_COMEET_BOARDS } from '../lib/israel-comeet-registry.ts';
import { ISRAEL_ASHBY_BOARDS } from '../lib/israel-ashby-registry.ts';
import { ISRAEL_APPLY_ASHBY_BOARDS, ISRAEL_APPLY_PUBLIC_BOARDS } from '../lib/israel-apply-board-registry.ts';
const json = (stem) => JSON.parse(readFileSync(new URL(`../data/${stem}.json`, import.meta.url)));
const base = json('israel-jobs-index');
const deltas = [json('israel-jobs-verified-additions'), json('israel-jobs-verified-additions-batch2'), json('israel-jobs-verified-additions-batch3')];
import { additionalBoards } from '../lib/additional-boards.ts';
const fourth = json('israel-jobs-verified-additions-batch4');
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

// The index can render a manifest row even when the Apply route cannot resolve its board.
test('every indexed job has a board supported by the employer-open route', () => {
  const prefixes = [
    ...additionalBoards.map(key => key + ':'),
    ...ISRAEL_WORKDAY_BOARDS.map(board => "workday:" + board.tenant + ":"),
    ...[...ISRAEL_JOB_BOARDS, ...ISRAEL_APPLY_PUBLIC_BOARDS].map(board => `${board.provider}:${board.token}:`),
    ...ISRAEL_COMEET_BOARDS.map(board => `comeet:${board.slug}:`),
    ...[...ISRAEL_ASHBY_BOARDS, ...ISRAEL_APPLY_ASHBY_BOARDS].map(board => `ashby:${board.token}:`),
  ];
  for (const job of [base, ...deltas, fourth].flatMap(data => data.jobs)) {
    if (isHeldIsraelJob(job.id)) {
      assert.ok(!prefixes.some(prefix => job.id.startsWith(prefix)), `Held board is still registered for ${job.id}`);
      continue;
    }
    assert.ok(prefixes.some(prefix => job.id.startsWith(prefix)), `No routed board for ${job.id}`);
  }
});

test('display hold is scoped to the exact two provider and board tokens', () => {
  for (const id of ['ashby:brandlight:posting', 'greenhouse:khealthcareers:posting']) assert.equal(isHeldIsraelJob(id), true);
  for (const id of ['ashby:brandlights:posting', 'greenhouse:brandlight:posting', 'greenhouse:khealth:posting', 'ashby:khealthcareers:posting']) assert.equal(isHeldIsraelJob(id), false);
  assert.ok(!ISRAEL_ASHBY_BOARDS.some(board => board.token === 'brandlight'));
  assert.ok(!ISRAEL_JOB_BOARDS.some(board => board.provider === 'greenhouse' && board.token === 'khealthcareers'));
});

test('fourth batch contains 750 unique additions to its matching snapshot', () => {
  assert.equal(fourth.jobs.length, 750);
  const matches = base.generatedAt === fourth.baseGeneratedAt && base.jobs.length === fourth.baseJobCount;
  const ids = new Set(), links = new Set();
  if (matches) for (const j of base.jobs) { ids.add(j.id); links.add(canonical(j.url)); }
  for (const j of fourth.jobs) {
    const id = j.id.replace(/^eightfold:nvidia:/, 'workday:nvidia:');
    assert.ok(!ids.has(id) && !links.has(canonical(j.url)), j.id);
    assert.ok(!isHeldIsraelJob(j.id) && j.title && j.company && j.location && Number.isFinite(Date.parse(j.firstSeenAt)));
    assert.equal(new URL(j.url).protocol, 'https:');
    ids.add(id); links.add(canonical(j.url));
  }
});
