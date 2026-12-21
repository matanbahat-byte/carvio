/**
 * Same-snapshot benchmark. The first argument is a fully populated git tree
 * for the pre-change baseline; the second, optional, is saved source evidence.
 * Use --verify-employers to collect bounded fresh evidence from the registered
 * employer boards (no credentials, sign-in, apply clicks or CARVIO writes).
 */
import { readFileSync } from 'node:fs';
import { pathToFileURL } from 'node:url';
import { resolve } from 'node:path';
import { performance } from 'node:perf_hooks';
import { cases, matchesAuditIntent } from './phase1-search-cases.mjs';
import { searchIsraelJobs as after } from '../lib/israel-jobs-index.ts';
import { ISRAEL_APPLY_ASHBY_BOARDS, ISRAEL_APPLY_PUBLIC_BOARDS } from '../lib/israel-apply-board-registry.ts';
import { ISRAEL_JOB_BOARDS } from '../lib/israel-job-registry.ts';
import { ISRAEL_COMEET_BOARDS } from '../lib/israel-comeet-registry.ts';
import { ISRAEL_ASHBY_BOARDS } from '../lib/israel-ashby-registry.ts';
import { ashbyEndpoint, parseAshbyJobs } from '../lib/ashby-jobs.ts';
import { comeetCareersUrl, parseComeetJobs } from '../lib/comeet-jobs.ts';
import { normalizePublicBoardJobs, publicBoardEndpoint } from '../lib/free-job-sources.ts';
const baselinePath = process.argv[2];
if (!baselinePath) throw new Error('Give a git checkout of the pre-change engine as the first argument.');
const { searchIsraelJobs: before } = await import(pathToFileURL(resolve(baselinePath, 'lib/israel-jobs-index.ts')).href);
const read = path => JSON.parse(readFileSync(new URL(path, import.meta.url), 'utf8'));
const snapshot = read('../data/israel-jobs-index.json');
const additions = ['', '-batch2', '-batch3'].map(suffix => read(`../data/israel-jobs-verified-additions${suffix}.json`));
const index = additions.every(add => add.baseGeneratedAt === snapshot.generatedAt && add.baseJobCount === snapshot.jobs.length)
  ? { ...snapshot, jobs: [...snapshot.jobs, ...additions.flatMap(add => add.jobs)] } : snapshot;
const candidates = new Map();
const key = job => `${job.company}|${job.title}|${job.location}`.toLowerCase().replace(/[^\p{L}\p{N}]/gu, '');
const unique = jobs => [...new Map(jobs.map(job => [key(job), job])).values()];
const queries = cases.map(([role, intent, city]) => {
  const criteria = { role, city, exact: true, limit: 3 };
  const oldStart = performance.now(); const old = before(index, criteria); const beforeMs = performance.now() - oldStart;
  const afterStart = performance.now(); const next = after(index, criteria); const afterMs = performance.now() - afterStart;
  const matches = job => matchesAuditIntent(job, intent, city);
  const availableInSnapshot = unique(index.jobs.filter(matches));
  const represented = new Set([...old.jobs, ...next.jobs].filter(matches).map(key));
  // Verify the visible outputs and independently sample other in-stock roles.
  // Sampling is bounded; an unresolved board is not an empty inventory claim.
  const additional = availableInSnapshot.filter(job => !represented.has(key(job))).slice(0, 4);
  for (const job of [...old.jobs, ...next.jobs, ...additional]) candidates.set(job.id, job);
  return { role, intent, city, beforeMs, afterMs, before: old.jobs, after: next.jobs,
    snapshotSuitable: availableInSnapshot.length, verifiedCandidateIds: [...new Set([...old.jobs, ...next.jobs, ...additional].filter(matches).map(job => job.id))] };
});

const boardKey = job => job.id.split(':', 2).join(':');
const boards = new Map();
for (const board of [...ISRAEL_JOB_BOARDS, ...ISRAEL_APPLY_PUBLIC_BOARDS]) boards.set(`${board.provider}:${board.token}`, { kind: board.provider, board, endpoint: publicBoardEndpoint(board) });
for (const board of ISRAEL_COMEET_BOARDS) boards.set(`comeet:${board.slug}`, { kind: 'comeet', board, endpoint: comeetCareersUrl(board) });
for (const board of [...ISRAEL_ASHBY_BOARDS, ...ISRAEL_APPLY_ASHBY_BOARDS]) boards.set(`ashby:${board.token}`, { kind: 'ashby', board, endpoint: ashbyEndpoint(board) });

async function verify() {
  const groups = new Map();
  const checkedAt = new Date().toISOString();
  for (const job of candidates.values()) groups.set(boardKey(job), [...(groups.get(boardKey(job)) || []), job]);
  const work = [...groups];
  const blockedHosts = new Set();
  const evidence = {};
  let cursor = 0;
  await Promise.all(Array.from({ length: 4 }, async () => {
    while (cursor < work.length) {
      const [source, jobs] = work[cursor++];
      const target = boards.get(source);
      if (!target) { evidence[source] = { status: 'unknown', reason: 'unsupported source' }; continue; }
      const { kind, board, endpoint } = target;
      const host = new URL(endpoint).hostname;
      if (blockedHosts.has(host)) { evidence[source] = { endpoint, status: 'unknown', reason: 'provider rate limit or block' }; continue; }
      try {
        const res = await fetch(endpoint, { redirect: 'error', signal: AbortSignal.timeout(9000), headers: { Accept: kind === 'comeet' ? 'text/html' : 'application/json', 'User-Agent': 'CARVIO public job link check' } });
        if (!res.ok) {
          if (res.status === 403 || res.status === 429) blockedHosts.add(host);
          evidence[source] = { endpoint, status: 'unknown', reason: `HTTP ${res.status}` };
          continue;
        }
        let rows, rawIds;
        if (kind === 'comeet') {
          const html = await res.text();
          const match = html.match(/COMPANY_POSITIONS_DATA = (\[[\s\S]*?\]);/);
          if (!match) throw new Error('unrecognized board');
          const raw = JSON.parse(match[1]);
          if (!Array.isArray(raw) || !raw.every(job => job && job.uid)) throw new Error('unrecognized board');
          rawIds = new Set(raw.filter(job => job.is_internal !== true).map(job => `${source}:${job.uid}`));
          rows = parseComeetJobs(board, html).jobs;
        } else {
          const body = await res.json();
          const raw = kind === 'lever' ? body : body.jobs;
          if (!Array.isArray(raw) || !raw.every(job => job && job.id)) throw new Error('unrecognized board');
          rawIds = new Set(raw.filter(job => job.isListed !== false).map(job => `${source}:${job.id}`));
          rows = kind === 'ashby' ? parseAshbyJobs(board, body) : normalizePublicBoardJobs(board, body);
        }
        const rowById = new Map(rows.map(job => [job.id, job]));
        evidence[source] = { endpoint, status: 'checked', jobs: Object.fromEntries(jobs.map(job => {
          const listed = rowById.get(job.id);
          // A returned identifier without an accepted employer apply URL is
          // unresolved, not confirmed closed. Never treat a failed board as absent.
          return [job.id, listed ? { status: 'published', title: listed.title, company: job.company, location: listed.location || job.location, url: listed.url }
            : { status: rawIds.has(job.id) ? 'unknown' : 'not-published' }];
        })) };
      } catch (error) { evidence[source] = { endpoint, status: 'unknown', reason: error.name === 'TimeoutError' ? 'timeout' : 'request or parsing failed' }; }
    }
  }));
  return { checkedAt, evidence };
}

const input = process.argv[3];
const proof = input === '--verify-employers' ? await verify() : input ? JSON.parse(readFileSync(input, 'utf8')) : null;
const live = job => proof?.evidence[boardKey(job)]?.jobs?.[job.id];
const checked = (job, query) => ({ id: job.id, title: job.title, company: job.company, location: job.location, url: job.url,
  classification: job.direct ? 'direct' : 'related', suitable: matchesAuditIntent(job, query.intent, query.city),
  currentStatus: live(job)?.status || 'unknown', currentlySuitable: live(job)?.status === 'published' && matchesAuditIntent(live(job), query.intent, query.city) });
const rows = queries.map(query => ({
  ...query,
  before: query.before.map(job => checked(job, query)),
  after: query.after.map(job => checked(job, query)),
  confirmedSuitableInventory: unique(query.verifiedCandidateIds.map(id => candidates.get(id)).map(live)
    .filter(job => job?.status === 'published' && matchesAuditIntent(job, query.intent, query.city))).length,
}));
const eligible = rows.filter(row => row.confirmedSuitableInventory >= 2);
const pass = list => unique(list.filter(row => row.currentlySuitable)).length >= 2;
const stats = list => ({ eligible: list.length, beforePass: list.filter(row => pass(row.before)).length, afterPass: list.filter(row => pass(row.after)).length });
const median = values => values.slice().sort((a, b) => a - b)[Math.floor(values.length / 2)];
const summary = {
  queries: rows.length, verifiedAt: proof?.checkedAt || null, inventory: index.jobs.length, generatedAt: index.generatedAt,
  targetTwoSuitable: stats(eligible), sensitivityThreeSuitable: stats(rows.filter(row => row.confirmedSuitableInventory >= 3)),
  snapshotInventoryGaps: rows.filter(row => row.snapshotSuitable < 2).map(row => ({ role: row.role, city: row.city, suitable: row.snapshotSuitable })),
  inventoryUnverified: rows.filter(row => row.snapshotSuitable >= 2 && row.confirmedSuitableInventory < 2).map(row => row.role),
  remainingRankingGaps: eligible.filter(row => !pass(row.after)).map(row => row.role),
  medianMs: { before: median(rows.map(row => row.beforeMs)), after: median(rows.map(row => row.afterMs)) },
  statuses: { checkedBoards: Object.values(proof?.evidence || {}).filter(board => board.status === 'checked').length,
    unresolvedBoards: Object.values(proof?.evidence || {}).filter(board => board.status === 'unknown').length,
    verifiedPublished: [...candidates.values()].filter(job => live(job)?.status === 'published').length,
    confirmedNotPublished: [...candidates.values()].filter(job => live(job)?.status === 'not-published').length,
    unknown: [...candidates.values()].filter(job => !live(job) || live(job).status === 'unknown').length },
};
console.log(JSON.stringify({ summary, rows, proof }, null, 2));
