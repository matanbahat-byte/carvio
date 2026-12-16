// Local read command only. No application route, database access, credentials or repository writes.
import { execFileSync } from 'node:child_process';
import { resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { marketStats } from '../lib/israel-market-stats.ts';
import { isIsraelLocation } from '../lib/israel-jobs-index.ts';

const basePath = 'data/israel-jobs-index.json';
const loaderPath = 'lib/israel-jobs-data.ts';
const additionPathspec = ':(glob)data/israel-jobs-verified-additions*.json';
const liveURL = 'https://carvio-pi.vercel.app/api/israel-jobs/market';
const sprintAnchorTime = '2026-12-16T09:45:51Z';
const sprintAnchorGeneratedAt = '2026-12-15T21:41:31.315Z';
const hour = 3600_000;
const git = (...args) => execFileSync('git', args, { encoding: 'utf8', maxBuffer: 20 * 1024 * 1024, timeout: 15_000 }).trim();

export function aggregateSnapshot(base, batches) {
  if (!Array.isArray(base.jobs) || !Number.isFinite(Date.parse(base.generatedAt))) throw new Error('Invalid index snapshot');
  if (!batches.length || !batches.every(x => x.baseGeneratedAt === base.generatedAt && x.baseJobCount === base.jobs.length)) return base;
  const jobs = [...base.jobs, ...batches.flatMap(x => x.jobs)];
  return { ...base, jobs, companyCount: new Set(jobs.map(x => x.company)).size };
}

export function readSnapshot(sha) {
  if (!/^[0-9a-f]{40}$/.test(sha)) throw new Error('Expected a full commit SHA');
  const base = JSON.parse(git('show', `${sha}:${basePath}`));
  const hasLoader = git('ls-tree', '--name-only', sha, '--', loaderPath) === loaderPath;
  const loader = hasLoader ? git('show', `${sha}:${loaderPath}`) : '';
  // Interpret only the known static guarded append contract; never execute code from a historical revision.
  const paths = [...loader.matchAll(/from ['"]\.\.\/(data\/israel-jobs-verified-additions[a-z0-9-]*\.json)['"]/g)].map(x => x[1]);
  return aggregateSnapshot(base, paths.map(p => JSON.parse(git('show', `${sha}:${p}`))));
}

function canonicalUrl(raw) {
  try {
    const u = new URL(raw);
    if (!['https:', 'http:'].includes(u.protocol) || u.username || u.password) return null;
    u.hash = '';
    for (const k of [...u.searchParams.keys()]) if (/^(utm_|gclid$|fbclid$|gh_src$)/i.test(k)) u.searchParams.delete(k);
    u.searchParams.sort();
    return u.host + u.pathname.replace(/\/+$/, '') + u.search;
  } catch { return null; }
}

export function canonicalRows(snapshots) {
  const parent = new Map();
  const root = (x) => {
    while (parent.has(x)) x = parent.get(x);
    return x;
  };
  const urlKey = (row) => {
    const normalized = canonicalUrl(row.url);
    return normalized && `url:${normalized}`;
  };
  const idKey = (row) => {
    if (typeof row.id !== 'string' || !row.id.trim()) throw new Error('Index row lacks a stable ID');
    return `id:${row.id}`;
  };
  for (const s of snapshots) for (const row of s.jobs) {
    const u = urlKey(row);
    const i = root(idKey(row));
    if (u && i !== root(u)) parent.set(root(u), i);
  }
  return snapshots.map(s => {
    const map = new Map();
    for (const row of s.jobs) {
      const key = root(idKey(row));
      const old = map.get(key);
      // Prefer Israel evidence when a duplicate has conflicting location metadata. Otherwise first published row wins.
      if (!old || (!isIsraelLocation(old.location) && isIsraelLocation(row.location))) map.set(key, row);
    }
    return map;
  });
}

export function snapshotDiff(current, before) {
  if (!before) return { added: null, removed: null, net: null };
  let added = 0, removed = 0;
  for (const key of current.keys()) if (!before.has(key)) added++;
  for (const key of before.keys()) if (!current.has(key)) removed++;
  return { added, removed, net: added - removed };
}

const iso = time => new Date(time).toISOString();
const israelRows = (map) => [...map.values()].filter(j => isIsraelLocation(j.location)).length;
const histogram = (iterable) => {
  const map = new Map();
  for (const value of iterable) map.set(value, (map.get(value) ?? 0) + 1);
  return Object.fromEntries([...map].sort(([a], [b]) => a.localeCompare(b)));
};
const employerName = (value) => value.normalize('NFKC').trim().replace(/\s+/g, ' ').toLowerCase();
const sourceInfo = (s) => s && ({ revision: s.sha, committedAt: iso(s.time), generatedAt: s.index.generatedAt });

export function buildReport({ current, cutoff, preceding, sprintBaseline, observedAt, marketCache = null }) {
  const snapshots = [current, cutoff, preceding, sprintBaseline];
  const active = snapshots.filter(Boolean);
  const canonical = canonicalRows(active.map(x => x.index));
  let i = 0;
  const [latest, before, prior, baseline] = snapshots.map(s => s ? canonical[i++] : null);
  const jobs = [...latest.values()];
  const israel = israelRows(latest);
  const companies = new Set(jobs.map(j => employerName(j.company))).size;
  const stats = marketStats({ ...current.index, jobs, companyCount: companies });
  const baselineIsrael = baseline ? israelRows(baseline) : null;
  const sprintNet = baselineIsrael === null ? null : israel - baselineIsrael;
  return {
    schemaVersion: 1,
    searchInventory: {
      source: basePath,
      verification: 'Existing production market endpoint matched generatedAt, row count, company count and sector totals; aggregate reconciliation, not a deployment SHA or an employer open-status audit',
      verificationUrl: liveURL,
      observedAt: iso(observedAt),
      marketCache,
      snapshotAgeHours: Math.round((observedAt - Date.parse(current.index.generatedAt)) / hour * 100) / 100,
      snapshot: sourceInfo(current),
      rawRows: current.index.jobs.length,
      distinctIndexIds: new Set(current.index.jobs.map(j => j.id)).size,
      activeUniqueIndexed: jobs.length,
      israelIndexed: israel,
      uniqueEmployerLabels: companies,
      bySource: histogram(jobs.map(j => j.provider)),
      byCountry: { IL: israel, UNKNOWN_OR_NO_ISRAEL_EVIDENCE: jobs.length - israel },
      bySector: Object.fromEntries(stats.sectors.map(x => [x.id, x.count])),
      hour24: {
        requestedFrom: iso(observedAt - 24 * hour), requestedTo: iso(observedAt),
        cutoffSnapshot: sourceInfo(cutoff), thruSnapshot: sourceInfo(current),
        ...snapshotDiff(latest, before), basis: 'Git cutoff snapshot versus production-reconciled snapshot; not event counts or deployment chronology',
      },
      sincePrecedingSnapshot: { startSnapshot: sourceInfo(preceding), ...snapshotDiff(latest, prior) },
      exactEvents24h: { added: null, removed: null, closedByEmployer: null, net: null, reason: 'No timestamped production inventory or employer closure event log in this read source' },
      growth: {
        baseline: sourceInfo(sprintBaseline), baselineIsraelIndexed: baselineIsrael,
        netIsraelIndexedSinceBaseline: sprintNet, targetAdditional: 1000,
        remaining: sprintNet === null ? null : Math.max(0, 1000 - sprintNet),
        percent: sprintNet === null ? null : sprintNet / 10,
        targetsAt24h48h72h: [300, 700, 1000], basis: 'Net change in Israel-indexed listings; not independent employer verification',
      },
    },
    jobRadar: { source: 'public.job_radar_listings', activeUnexpiredCacheRows: null, basis: 'Separate count in JobFlow; not queried by this command or merged into search inventory' },
  };
}

const rowSignature = (index) => JSON.stringify(index.jobs.map(j => [j.id, j.url, j.provider, j.company, j.title, j.location]).map(row => JSON.stringify(row)).sort());
const sectorKey = (stats) => stats.sectors.map(x => `${x.id}:${x.count}`).sort().join(',');
export function reconcile(index, live) {
  const local = marketStats(index);
  return local.generatedAt === live.generatedAt && local.totalJobs === live.totalJobs &&
    local.companies === live.companies && Array.isArray(live.sectors) && sectorKey(local) === sectorKey(live);
}

async function main() {
  if (process.argv.length !== 2) throw new Error('Usage: node --disable-warning=ExperimentalWarning scripts/report-israel-inventory.mjs');
  const response = await fetch(liveURL, { method: 'GET', redirect: 'error', cache: 'no-store', signal: AbortSignal.timeout(10_000) });
  if (!response.ok) throw new Error(`Production market GET returned HTTP ${response.status}`);
  const live = await response.json();
  const observedAt = Date.now();
  const shallow = git('rev-parse', '--is-shallow-repository') === 'true';
  if (shallow) throw new Error('Full Git history is required; update local origin/main with a non-shallow fetch');
  const output = git('log', '--first-parent', '--full-history', '--format=%H%x09%ct', 'refs/remotes/origin/main', '--', basePath, loaderPath, additionPathspec);
  const revs = output.split('\n').filter(Boolean).map(line => {
    const [sha, epoch] = line.split('\t');
    return { sha, time: Number(epoch) * 1000 };
  });
  const cache = new Map();
  function load(r) {
    if (!r) return null;
    if (!cache.has(r.sha)) cache.set(r.sha, { ...r, index: readSnapshot(r.sha) });
    return cache.get(r.sha);
  }
  const baseExists = r => !!git('ls-tree', '--name-only', r.sha, '--', basePath);
  const at = t => load(revs.find(r => r.time <= t && baseExists(r)));
  // Select only as far back as the live snapshot's UTC generation date, with room for early overlay commits.
  const generation = Date.parse(live.generatedAt);
  if (!Number.isFinite(generation) || generation > observedAt) throw new Error('Production snapshot timestamp is missing or in the future');
  const matches = revs.filter(r => r.time <= observedAt && r.time >= Math.floor(generation / 1000) * 1000)
    .filter(baseExists).map(load).filter(r => reconcile(r.index, live));
  if (!matches.length) throw new Error('Production did not match any local main snapshot; refresh origin/main or investigate a rollback');
  const signatures = new Set(matches.map(r => rowSignature(r.index)));
  if (signatures.size !== 1) throw new Error('Production aggregates match multiple different job sets; deployment SHA is needed');
  const current = matches[0];
  const cutoffCandidate = at(observedAt - 24 * hour);
  // A cutoff Git state newer than production is not an acceptable base for a reported production delta.
  const currentPosition = revs.findIndex(r => r.sha === current.sha);
  const cutoff = cutoffCandidate && revs.findIndex(r => r.sha === cutoffCandidate.sha) >= currentPosition ? cutoffCandidate : null;
  const currentSignature = rowSignature(current.index);
  const preceding = load(revs.slice(currentPosition + 1).filter(baseExists)
    .find(r => rowSignature(load(r).index) !== currentSignature));
  const anchor = at(Date.parse(sprintAnchorTime));
  const sprintBaseline = anchor?.index.generatedAt === sprintAnchorGeneratedAt ? anchor : null;
  const age = response.headers.get('age');
  const marketCache = { ageSeconds: /^\d+$/.test(age ?? '') ? Number(age) : null, vercel: response.headers.get('x-vercel-cache') };
  console.log(JSON.stringify(buildReport({ current, cutoff, preceding, sprintBaseline, observedAt, marketCache }), null, 2));
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  main().catch(error => { console.error(`Inventory report unavailable: ${error.message}`); process.exitCode = 1; });
}
