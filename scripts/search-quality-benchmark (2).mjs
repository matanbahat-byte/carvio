// Search quality benchmark for the CARVIO Israel job index.
//
// Runs one fixed query set (tests/fixtures/search-quality-benchmark.mjs) against one
// frozen index snapshot, through whatever engine lives in --repo, and reports the
// metrics the P0 brief asks for: zero-direct and zero-useful rates, Precision@5/@10,
// NDCG@10, MRR, duplicate rate, irrelevant rate, latency and relevant-in-top-3.
//
// Usage:
//   node scripts/search-quality-benchmark.mjs --repo . --json /tmp/after.json
//   node scripts/search-quality-benchmark.mjs --repo /tmp/carvio-main --json /tmp/before.json
//   node scripts/search-quality-benchmark.mjs --repo . --compare /tmp/before.json
//
// The same snapshot is always used, so a difference between two runs is the engine.

import fs from 'node:fs';
import path from 'node:path';
import { pathToFileURL } from 'node:url';
import { benchmark } from '../tests/fixtures/search-quality-benchmark.mjs';

const args = process.argv.slice(2);
const arg = (name, fallback = '') => {
  const at = args.indexOf(`--${name}`);
  return at >= 0 ? args[at + 1] ?? fallback : fallback;
};
const repo = path.resolve(arg('repo', '.'));
const snapshotPath = path.resolve(arg('snapshot', path.join(repo, 'data/israel-jobs-index.json')));
const jsonOut = arg('json');
const comparePath = arg('compare');
const verbose = args.includes('--verbose');
const only = arg('only');

const load = async relative => import(pathToFileURL(path.join(repo, relative)).href);
const { verifiedPublicIndex } = await load('lib/public-job-inventory.ts');
const { searchIsraelJobs } = await load('lib/israel-jobs-index.ts');

const snapshot = JSON.parse(fs.readFileSync(snapshotPath, 'utf8'));
const index = verifiedPublicIndex(snapshot);

const rows = benchmark.filter(row => !only || row.id === only || row.q === only);
const cache = new Map();
const regex = source => {
  if (!cache.has(source)) cache.set(source, new RegExp(source, 'i'));
  return cache.get(source);
};

const titleKey = job => `${job.company.toLowerCase().trim()}::${job.title.toLowerCase().replace(/[^a-z0-9א-ת]+/g, ' ').trim()}`;
const ndcg = (flags, k) => {
  let dcg = 0;
  flags.slice(0, k).forEach((hit, i) => { if (hit) dcg += 1 / Math.log2(i + 2); });
  let idcg = 0;
  for (let i = 0; i < Math.min(k, flags.filter(Boolean).length); i++) idcg += 1 / Math.log2(i + 2);
  return idcg ? dcg / idcg : 0;
};

const results = [];
for (const row of rows) {
  const relevant = regex(row.relevant);
  const forbid = row.forbid ? regex(row.forbid) : null;
  const relevantPool = index.jobs.filter(job => relevant.test(job.title) && !(forbid && forbid.test(job.title))).length;

  const started = process.hrtime.bigint();
  const result = searchIsraelJobs(index, { role: row.q, city: row.city, limit: 10 });
  const elapsedMs = Number(process.hrtime.bigint() - started) / 1e6;

  const jobs = result.jobs;
  const flags = jobs.map(job => relevant.test(job.title));
  const directFlags = jobs.map(job => job.direct && relevant.test(job.title));
  const forbidden = forbid ? jobs.filter(job => job.direct && forbid.test(job.title)).map(job => job.title) : [];
  const keys = jobs.map(titleKey);
  const duplicates = keys.length - new Set(keys).size;
  const firstRelevant = flags.indexOf(true);

  results.push({
    id: row.id,
    q: row.q,
    city: row.city || '',
    split: row.split,
    relevantPool,
    total: result.total,
    direct: result.directTotal,
    top: jobs.slice(0, 5).map((job, i) => `${job.title}${job.direct ? '' : '*'}`),
    precision5: flags.slice(0, 5).filter(Boolean).length / Math.max(1, Math.min(5, flags.length || 5)),
    precision10: flags.filter(Boolean).length / Math.max(1, Math.min(10, flags.length || 10)),
    ndcg10: ndcg(flags, 10),
    mrr: firstRelevant >= 0 ? 1 / (firstRelevant + 1) : 0,
    relevantInTop3: flags.slice(0, 3).some(Boolean),
    zeroDirect: relevantPool > 0 && result.directTotal === 0,
    zeroUseful: relevantPool > 0 && result.total === 0,
    // A query whose subject does not exist in the pool must not invent a result.
    invented: relevantPool === 0 && result.total > 0,
    forbiddenDirect: forbidden.length,
    duplicates,
    elapsedMs,
  });
}

const summarise = list => {
  const n = list.length;
  const sum = pick => list.reduce((total, row) => total + row[pick], 0);
  const rate = pick => (n ? sum(pick) / n : 0);
  const quantile = (field, q) => {
    const values = list.map(row => row[field]).sort((a, b) => a - b);
    if (!values.length) return 0;
    return values[Math.min(values.length - 1, Math.floor(values.length * q))];
  };
  const withSupply = list.filter(row => row.relevantPool > 0);
  return {
    queries: n,
    queriesWithSupply: withSupply.length,
    zeroDirectRate: withSupply.length ? withSupply.filter(row => row.zeroDirect).length / withSupply.length : 0,
    zeroUsefulRate: withSupply.length ? withSupply.filter(row => row.zeroUseful).length / withSupply.length : 0,
    precision5: rate('precision5'),
    precision10: rate('precision10'),
    ndcg10: rate('ndcg10'),
    mrr: rate('mrr'),
    relevantInTop3: rate('relevantInTop3'),
    irrelevantRate: 1 - rate('precision10'),
    duplicateRate: rate('duplicates') / 10,
    forbiddenDirect: sum('forbiddenDirect'),
    inventedQueries: list.filter(row => row.invented).length,
    latencyP50: quantile('elapsedMs', 0.5),
    latencyP95: quantile('elapsedMs', 0.95),
    avgDirect: rate('direct'),
    avgTotal: rate('total'),
  };
};

const bySplit = split => results.filter(row => split === 'all' || row.split === split);
const report = {
  repo,
  generatedAt: new Date().toISOString(),
  snapshot: { generatedAt: snapshot.generatedAt, jobs: index.jobs.length, companies: index.companyCount },
  all: summarise(bySplit('all')),
  dev: summarise(bySplit('dev')),
  test: summarise(bySplit('test')),
  results,
};

if (verbose) {
  for (const row of results) {
    console.log(`${row.split} ${row.id.padEnd(9)} ${row.q.padEnd(28)} pool=${String(row.relevantPool).padStart(4)} total=${String(row.total).padStart(4)} direct=${String(row.direct).padStart(4)} P@5=${row.precision5.toFixed(2)} nDCG=${row.ndcg10.toFixed(2)}${row.forbiddenDirect ? ' FORBIDDEN=' + row.forbiddenDirect : ''}${row.invented ? ' INVENTED' : ''} | ${row.top.slice(0, 3).join(' / ')}`);
  }
}

const show = (label, s) => console.log(
  `${label.padEnd(6)} n=${String(s.queries).padStart(3)} zeroDirect=${(s.zeroDirectRate * 100).toFixed(1)}% zeroUseful=${(s.zeroUsefulRate * 100).toFixed(1)}% P@5=${s.precision5.toFixed(3)} P@10=${s.precision10.toFixed(3)} nDCG@10=${s.ndcg10.toFixed(3)} MRR=${s.mrr.toFixed(3)} top3=${(s.relevantInTop3 * 100).toFixed(1)}% dup=${(s.duplicateRate * 100).toFixed(2)}% forbidden=${s.forbiddenDirect} invented=${s.inventedQueries} p50=${s.latencyP50.toFixed(1)}ms p95=${s.latencyP95.toFixed(1)}ms`
);
console.log(`\nrepo=${repo} snapshot=${snapshot.generatedAt} jobs=${index.jobs.length}`);
show('all', report.all);
show('dev', report.dev);
show('test', report.test);

if (jsonOut) fs.writeFileSync(jsonOut, JSON.stringify(report, null, 2));

if (comparePath) {
  const before = JSON.parse(fs.readFileSync(comparePath, 'utf8'));
  const diff = (label, key, scale = 1, digits = 3) => {
    const a = before.all[key], b = report.all[key];
    const delta = b - a;
    const arrow = Math.abs(delta) < 1e-9 ? '=' : delta > 0 ? '+' : '';
    console.log(`${label.padEnd(18)} before=${(a * scale).toFixed(digits)} after=${(b * scale).toFixed(digits)} ${arrow}${(delta * scale).toFixed(digits)}`);
  };
  console.log('\nbefore -> after (all queries)');
  diff('zeroDirectRate', 'zeroDirectRate', 100, 1);
  diff('zeroUsefulRate', 'zeroUsefulRate', 100, 1);
  diff('precision@5', 'precision5');
  diff('precision@10', 'precision10');
  diff('ndcg@10', 'ndcg10');
  diff('mrr', 'mrr');
  diff('relevantInTop3', 'relevantInTop3', 100, 1);
  diff('duplicateRate', 'duplicateRate', 100, 2);
  console.log(`${'forbiddenDirect'.padEnd(18)} before=${before.all.forbiddenDirect} after=${report.all.forbiddenDirect}`);
  console.log(`${'latency p95'.padEnd(18)} before=${before.all.latencyP95.toFixed(1)}ms after=${report.all.latencyP95.toFixed(1)}ms`);
  const changed = [];
  for (const row of report.results) {
    const prior = before.results.find(item => item.id === row.id);
    if (prior && (prior.direct !== row.direct || prior.total !== row.total)) changed.push(`${row.id} ${row.q}: direct ${prior.direct}->${row.direct}, total ${prior.total}->${row.total}`);
  }
  console.log(`\nqueries whose counts changed: ${changed.length}`);
  for (const line of changed.slice(0, 60)) console.log('  ' + line);
}
