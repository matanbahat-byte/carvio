// Builds data/israel-jobs-index.json from the employer-published boards in lib/israel-job-registry.ts.
// Public read-only board APIs, one request per board, no credentials. Run: node scripts/build-israel-jobs-index.mjs
import fs from 'node:fs';
import { ISRAEL_JOB_BOARDS as publicBoards } from '../lib/israel-job-registry.ts';
import { normalizePublicBoardJobs, publicBoardEndpoint } from '../lib/free-job-sources.ts';
import { isIsraelLocation } from '../lib/israel-jobs-index.ts';
import { ISRAEL_COMEET_BOARDS } from '../lib/israel-comeet-registry.ts';
import { ISRAEL_ASHBY_BOARDS as ashbyBoards } from '../lib/israel-ashby-registry.ts';
import { ashbyEndpoint, parseAshbyJobs } from '../lib/ashby-jobs.ts';
import { comeetCareersUrl, parseComeetJobs } from '../lib/comeet-jobs.ts';
import { ISRAEL_WORKDAY_BOARDS } from '../lib/israel-workday-registry.ts';
import { workdayEndpoint, workdayRequestBody, parseWorkdayJobs } from '../lib/workday-jobs.ts';

import { ISRAEL_APPLY_PUBLIC_BOARDS, ISRAEL_APPLY_ASHBY_BOARDS } from '../lib/israel-apply-board-registry.ts';
const ISRAEL_JOB_BOARDS = [...publicBoards, ...ISRAEL_APPLY_PUBLIC_BOARDS];
const ISRAEL_ASHBY_BOARDS = [...ashbyBoards, ...ISRAEL_APPLY_ASHBY_BOARDS];

const readData = name => JSON.parse(fs.readFileSync('data/israel-jobs-' + name + '.json', 'utf8'));
const previous = readData('index');
const batches = ['verified-additions', 'verified-additions-batch2', 'verified-additions-batch3'].map(readData);
if (batches.every(batch => batch.baseGeneratedAt === previous.generatedAt && batch.baseJobCount === previous.jobs.length)) {
  previous.jobs.push(...batches.flatMap(batch => batch.jobs));
}
const jobs = []; const failed = []; const companies = new Set();
let next = 0;
async function worker() {
  while (next < ISRAEL_JOB_BOARDS.length) {
    const board = ISRAEL_JOB_BOARDS[next++];
    try {
      const res = await fetch(publicBoardEndpoint(board), { signal: AbortSignal.timeout(15000), headers: { Accept: 'application/json' } });
      if (!res.ok) throw new Error('http ' + res.status);
      const payload = await res.json();
      for (const job of normalizePublicBoardJobs(board, payload)) {
        if (!isIsraelLocation(job.location)) continue;
        jobs.push({ id: job.id, title: job.title, company: job.company, location: job.location, url: job.url, provider: job.provider, postedAt: job.postedAt });
        companies.add(job.company);
      }
    } catch (e) { failed.push(board.provider + ':' + board.token); }
  }
}
await Promise.all(Array.from({ length: 8 }, worker));
let nextComeet = 0;
async function comeetWorker() {
  while (nextComeet < ISRAEL_COMEET_BOARDS.length) {
    const board = ISRAEL_COMEET_BOARDS[nextComeet++];
    try {
      const res = await fetch(comeetCareersUrl(board), { signal: AbortSignal.timeout(15000), headers: { 'User-Agent': 'Mozilla/5.0 (compatible; CARVIO job index)' } });
      if (!res.ok) throw new Error('http ' + res.status);
      const parsed = parseComeetJobs(board, await res.text());
      for (const job of parsed.jobs) {
        if (!isIsraelLocation(job.location)) continue;
        jobs.push({ ...job, company: board.company });
        companies.add(board.company);
      }
    } catch (e) { failed.push('comeet:' + board.slug); }
  }
}
await Promise.all(Array.from({ length: 6 }, comeetWorker));
let nextAshby = 0;
async function ashbyWorker() {
  while (nextAshby < ISRAEL_ASHBY_BOARDS.length) {
    const board = ISRAEL_ASHBY_BOARDS[nextAshby++];
    try {
      const res = await fetch(ashbyEndpoint(board), { signal: AbortSignal.timeout(15000), headers: { Accept: 'application/json' } });
      if (!res.ok) throw new Error('http ' + res.status);
      for (const job of parseAshbyJobs(board, await res.json())) {
        if (!isIsraelLocation(job.location)) continue;
        jobs.push(job); companies.add(job.company);
      }
    } catch (e) { failed.push('ashby:' + board.token); }
  }
}
await Promise.all(Array.from({ length: 4 }, ashbyWorker));
// Workday career sites: one board at a time, 500 ms between requests, stop a board on throttling (429) so we never hammer an employer.
for (const board of ISRAEL_WORKDAY_BOARDS) {
  try {
    let offset = 0, total = 1, pages = 0;
    while (offset < total && pages < 60) {
      const res = await fetch(workdayEndpoint(board), { method: 'POST', signal: AbortSignal.timeout(15000), headers: { 'Content-Type': 'application/json', Accept: 'application/json' }, body: workdayRequestBody(offset) });
      if (!res.ok) throw new Error('http ' + res.status);
      const payload = await res.json(); // Later pages can report zero even when more results exist.
      if (!Array.isArray(payload.jobPostings)) throw new Error('Missing postings');
      if (!offset) {
        total = Number(payload.total);
        if (!Number.isSafeInteger(total) || total < 0) throw new Error('Missing total');
      }
      if (offset + payload.jobPostings.length < total && payload.jobPostings.length < 20) throw new Error('Incomplete page');
      for (const job of parseWorkdayJobs(board, payload)) {
        if (!isIsraelLocation(job.location)) continue;
        if (!jobs.some(j => j.id === job.id)) { jobs.push(job); companies.add(job.company); }
      }
      offset += 20; pages++;
      await new Promise(r => setTimeout(r, 500));
    }
  } catch (e) { failed.push('workday:' + board.tenant); }
}
// Keep listings from unreachable feeds until a successful refresh can confirm removal.
const unavailable = new Set(failed);
for (const job of previous.jobs) {
  const source = job.id.split(':', 2).join(':');
  if (unavailable.has(source) && !jobs.some(current => current.id === job.id)) {
    jobs.push(job);
    companies.add(job.company);
  }
}
if (jobs.length < previous.jobs.length * 0.7 || failed.length > previous.boardCount * 0.2) {
  throw new Error('Incomplete refresh: ' + jobs.length + ' listings, ' + failed.length + ' unavailable feeds');
}
const seenIds = new Set();
const seenUrls = new Set();
for (const job of jobs) {
  if (!job.id || !job.url.startsWith('https://') || seenIds.has(job.id) || seenUrls.has(job.url)) {
    throw new Error('Duplicate or invalid job: ' + job.id);
  }
  seenIds.add(job.id);
  seenUrls.add(job.url);
}
// New / closed detection against the previous snapshot. A job keeps its first-seen time; jobs absent from this run count as closed.
const prevById = new Map((previous?.jobs || []).map(j => [j.id, j]));
const nowIso = new Date().toISOString();
const prevCompanies = new Set((previous?.jobs || []).map(j => j.company));
let newCount = 0;
for (const job of jobs) {
  const old = prevById.get(job.id);
  if (old) { if (old.firstSeenAt) job.firstSeenAt = old.firstSeenAt; }
  else if (previous && prevCompanies.has(job.company)) { job.firstSeenAt = nowIso; newCount++; }
}
const currentIds = new Set(jobs.map(j => j.id));
const closedCount = previous ? [...prevById.keys()].filter(id => !currentIds.has(id)).length : 0;
jobs.sort((a, b) => a.company.localeCompare(b.company) || a.title.localeCompare(b.title));
const index = { unavailableBoards: failed, generatedAt: new Date().toISOString(), boardCount: ISRAEL_JOB_BOARDS.length + ISRAEL_COMEET_BOARDS.length + ISRAEL_ASHBY_BOARDS.length + ISRAEL_WORKDAY_BOARDS.length - failed.length, companyCount: companies.size, jobs, ...(previous ? { previousGeneratedAt: previous.generatedAt, newSincePrevious: newCount, closedSincePrevious: closedCount } : {}) };
fs.mkdirSync('data', { recursive: true });
fs.writeFileSync('data/israel-jobs-index.json', JSON.stringify(index));
console.log(`jobs=${jobs.length} companies=${companies.size} boards=${index.boardCount} failed=${failed.length}${failed.length ? ' (' + failed.join(',') + ')' : ''}`);
