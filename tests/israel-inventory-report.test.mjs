import assert from 'node:assert/strict';
import { test } from 'node:test';
import { aggregateSnapshot, buildReport, canonicalRows, reconcile, snapshotDiff } from '../scripts/report-israel-inventory.mjs';
import { marketStats } from '../lib/israel-market-stats.ts';

const time = Date.parse('2026-12-16T20:00:00Z');
const generatedAt = '2026-12-16T09:00:00Z';
const row = (id, extra = {}) => ({ id, provider: 'lever', title: 'Software Engineer',
  company: 'Carvio Test', location: 'Tel Aviv', url: `https://jobs.example.org/t/${id}`, ...extra });
const index = (...jobs) => ({ jobs, generatedAt, companyCount: new Set(jobs.map(j => j.company)).size });
const state = (...jobs) => ({ sha: 'a'.repeat(40), time, index: index(...jobs) });

test('matches the loader all-batches guard and counts effective employers', () => {
  const base = index(row('a'));
  const addition = { baseGeneratedAt: generatedAt, baseJobCount: 1, jobs: [row('b', { company: 'Employer Two' })] };
  assert.equal(aggregateSnapshot(base, [addition]).companyCount, 2);
  assert.equal(aggregateSnapshot(base, [addition, { ...addition, baseJobCount: 2 }]), base);
});

test('joins stable ID and exact canonical URLs, preserves distinguishing query parameters, and compares membership', () => {
  const a = row('a');
  const alias = row('alias', { url: a.url + '?utm_campaign=test#application' });
  const moved = row('a', { url: 'https://jobs.example.org/t/renamed' });
  const another = row('other', { url: a.url + '?gh_jid=123' });
  const [latest, prior] = canonicalRows([index(a, alias, another), index(moved, row('old'))]);
  assert.equal(latest.size, 2);
  assert.deepEqual(snapshotDiff(latest, prior), { added: 1, removed: 1, net: 0 });
  assert.deepEqual(snapshotDiff(latest, null), { added: null, removed: null, net: null });
});

test('validates production proof against timestamp, raw rows, companies and every sector', () => {
  const snapshot = index(row('a'));
  const stats = marketStats(snapshot);
  assert.equal(reconcile(snapshot, stats), true);
  assert.equal(reconcile(snapshot, { ...stats, generatedAt: '2026-12-14T09:00:00Z' }), false);
  assert.equal(reconcile(snapshot, { ...stats, companies: 2 }), false);
  assert.equal(reconcile(snapshot, { ...stats, totalJobs: 2 }), false);
  assert.equal(reconcile(snapshot, { ...stats, sectors: [] }), false);
});

test('aggregates balance, separates report windows and preserves missing evidence as null', () => {
  const a = row('a');
  const noLocation = row('new', { location: 'Remote', company: ' CARVIO TEST', title: 'Magician' });
  const report = buildReport({ current: state(a, noLocation), cutoff: null, preceding: state(a), sprintBaseline: state(a), observedAt: time });
  const s = report.searchInventory;
  assert.equal(s.activeUniqueIndexed, 2);
  assert.equal(s.uniqueEmployerLabels, 1);
  assert.deepEqual(s.byCountry, { IL: 1, UNKNOWN_OR_NO_ISRAEL_EVIDENCE: 1 });
  for (const bucket of [s.byCountry, s.bySource, s.bySector]) assert.equal(Object.values(bucket).reduce((sum,x) => sum + x, 0), s.activeUniqueIndexed);
  assert.equal(s.hour24.added, null);
  assert.equal(s.sincePrecedingSnapshot.added, 1);
  assert.equal(s.exactEvents24h.closedByEmployer, null);
  assert.equal(s.growth.remaining, 1000);
  assert.equal(report.jobRadar.activeUnexpiredCacheRows, null);
  const encoded = JSON.stringify(report);
  assert.ok(!encoded.includes('jobs.example.org'));
  assert.ok(!encoded.includes('Carvio Test'));
  assert.ok(!encoded.includes('Magician'));
});
