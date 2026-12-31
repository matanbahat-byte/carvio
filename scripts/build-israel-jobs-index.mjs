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
import { verifiedCarryOvers } from '../lib/carried-job-verification.ts';

import { ISRAEL_APPLY_PUBLIC_BOARDS, ISRAEL_APPLY_ASHBY_BOARDS } from '../lib/israel-apply-board-registry.ts';
const ISRAEL_JOB_BOARDS = [...publicBoards, ...ISRAEL_APPLY_PUBLIC_BOARDS];
const ISRAEL_ASHBY_BOARDS = [...ashbyBoards, ...ISRAEL_APPLY_ASHBY_BOARDS];

const readData = name => JSON.parse(fs.readFileSync('data/israel-jobs-' + name + '.json', 'utf8'));
const previous = readData('index');
const batches = ['verified-additions', 'verified-additions-batch2', 'verified-additions-batch3'].map(readData);
if (batches.every(batch => batch.baseGeneratedAt === previous.generatedAt && batch.baseJobCount === previous.jobs.length)) {
  previous.jobs.push(...batches.flatMap(batch => batch.jobs));
}
import { additionalBoards } from '../lib/additional-boards.ts';
import { endpoint, parseFeed } from '../lib/additional-job-feeds.ts';
const fourth = readData('verified-additions-batch4');
if (fourth.baseGeneratedAt === previous.generatedAt && fourth.baseJobCount === previous.jobs.length) previous.jobs.push(...fourth.jobs);

// Every failure keeps its cause. A board that times out, is rate limited or answers badly is retried
// on its own later in the same run; a board that keeps refusing is reported as blocked, not as an outage.
const startedAt = Date.now();
const RUN_BUDGET_MS = 22 * 60 * 1000;
const RETRY_DELAYS_MS = [120000, 300000, 420000];
const RETRYABLE = new Set(['timeout', 'network', 'http_5xx', 'incomplete', 'page_limit', 'malformed', 'http_429']);
// Workday and Eightfold answer a throttled client with a 429 block page, not a JSON error. That is a
// closed door, not a rate limit to retry in a loop, so it keeps its own reason and is retried at most once.
const BLOCK_PAGE = /^\s*<(?:!DOCTYPE|html)/i;
async function throwHttp(res) {
  const body = await res.text().catch(() => '');
  if (res.status === 429 && BLOCK_PAGE.test(body)) throw Object.assign(new Error('blocked'), { reason: 'blocked_html', status: 429 });
  throw httpError(res.status);
}
function classify(error) {
  if (error?.reason) return error.reason;
  if (error?.name === 'TimeoutError' || error?.name === 'AbortError') return 'timeout';
  if (typeof error?.status === 'number') return error.status === 429 ? 'http_429' : error.status >= 500 ? 'http_5xx' : 'http_' + error.status;
  if (['Incomplete feed', 'Incomplete page', 'Missing postings', 'Missing total', 'Invalid feed'].includes(error?.message)) return 'incomplete';
  if (error?.message === 'Page limit') return 'page_limit';
  return 'network';
}
const httpError = status => Object.assign(new Error('http ' + status), { status });

const jobs = []; const companies = new Set(); const failures = new Map();
function add(list) { for (const job of list) { if (!isIsraelLocation(job.location)) continue; jobs.push(job); companies.add(job.company); } }

async function collectPublic(board) {
  const res = await fetch(publicBoardEndpoint(board), { signal: AbortSignal.timeout(15000), headers: { Accept: 'application/json' } });
  if (!res.ok) await throwHttp(res);
  const payload = await res.json();
  return normalizePublicBoardJobs(board, payload).map(job => ({ id: job.id, title: job.title, company: job.company, location: job.location, url: job.url, provider: job.provider, postedAt: job.postedAt }));
}
async function collectComeet(board) {
  const res = await fetch(comeetCareersUrl(board), { signal: AbortSignal.timeout(15000), headers: { 'User-Agent': 'Mozilla/5.0 (compatible; CARVIO job index)' } });
  if (!res.ok) await throwHttp(res);
  return parseComeetJobs(board, await res.text()).jobs.map(job => ({ ...job, company: board.company }));
}
async function collectAshby(board) {
  const res = await fetch(ashbyEndpoint(board), { signal: AbortSignal.timeout(15000), headers: { Accept: 'application/json' } });
  if (!res.ok) await throwHttp(res);
  return parseAshbyJobs(board, await res.json());
}
// Workday career sites: one board at a time, 500 ms between requests, stop a board on throttling (429) so we never hammer an employer.
async function collectWorkday(board) {
  const out = []; let offset = 0, total = 1, pages = 0;
  while (offset < total && pages < 60) {
    const res = await fetch(workdayEndpoint(board), { method: 'POST', signal: AbortSignal.timeout(15000), headers: { 'Content-Type': 'application/json', Accept: 'application/json' }, body: workdayRequestBody(offset) });
    if (!res.ok) await throwHttp(res);
    const payload = await res.json(); // Later pages can report zero even when more results exist.
    if (!Array.isArray(payload.jobPostings)) throw new Error('Missing postings');
    if (!offset) {
      total = Number(payload.total);
      if (!Number.isSafeInteger(total) || total < 0) throw new Error('Missing total');
    }
    if (offset + payload.jobPostings.length < total && payload.jobPostings.length < 20) throw new Error('Incomplete page');
    for (const job of parseWorkdayJobs(board, payload)) if (!out.some(j => j.id === job.id)) out.push(job);
    offset += 20; pages++;
    await new Promise(r => setTimeout(r, 2000));
  }
  return out;
}
// Fetch full boards atomically. Never drop a listing because pagination failed.
async function collectExtra(key) {
  const collected = []; let offset = 0;
  for (let page = 0; ; page++) {
    if (page >= 80) throw Error('Page limit');
    const res = await fetch(endpoint(key, offset), { redirect: 'error', signal: AbortSignal.timeout(20000) });
    if (!res.ok) await throwHttp(res);
    const { jobs: batch, size, total } = parseFeed(key, await res.json());
    if (!Number.isSafeInteger(total) || total < 0 || (!size && offset < total)) throw Error('Incomplete feed');
    collected.push(...batch);
    offset += size;
    if (offset >= total) break;
    await new Promise(resolve => setTimeout(resolve, 1200));
  }
  return collected;
}

const sources = [
  ...ISRAEL_JOB_BOARDS.map(board => ({ key: 'public:' + board.provider + ':' + board.token, kind: 'public', board })),
  ...ISRAEL_COMEET_BOARDS.map(board => ({ key: 'comeet:' + board.slug, kind: 'comeet', board })),
  ...ISRAEL_ASHBY_BOARDS.map(board => ({ key: 'ashby:' + board.token, kind: 'ashby', board })),
  ...ISRAEL_WORKDAY_BOARDS.map(board => ({ key: 'workday:' + board.tenant, kind: 'workday', board })),
  ...additionalBoards.map(key => ({ key, kind: 'extra', board: key })),
];
const COLLECTORS = { public: collectPublic, comeet: collectComeet, ashby: collectAshby, workday: collectWorkday, extra: collectExtra };
async function runSource(source) {
  const collected = await COLLECTORS[source.kind](source.board);
  add(collected);
  failures.delete(source.key);
}

async function pool(items, concurrency) {
  let next = 0;
  async function worker() {
    while (next < items.length) {
      const source = items[next++];
      try { await runSource(source); }
      catch (error) { const prior = failures.get(source.key); failures.set(source.key, { board: source.key, reason: classify(error), attempts: (prior?.attempts ?? 0) + 1 }); }
    }
  }
  await Promise.all(Array.from({ length: concurrency }, worker));
}

await pool(sources.filter(s => s.kind === 'public'), 8);
await pool(sources.filter(s => s.kind === 'comeet'), 6);
await pool(sources.filter(s => s.kind === 'ashby'), 4);
// One Workday board at a time, a gap between requests, and a pause for the whole provider after a
// block page: the same edge serves every tenant, so hammering the next tenant after a block only
// extends the block.
const WORKDAY_GAP_MS = 3000;
const WORKDAY_COOL_DOWN_MS = 180000;
// One pause per provider per run. A second block page means the edge is closed to this runner for now:
// record the remaining boards as blocked so their listings stay carried, and spend the rest of the
// budget on providers that still answer.
const workdaySources = sources.filter(s => s.kind === 'workday');
let workdayPaused = false;
for (let i = 0; i < workdaySources.length; i++) {
  const source = workdaySources[i];
  // Out of time: keep the listings this board already has instead of letting them look closed.
  if (Date.now() - startedAt > RUN_BUDGET_MS * 0.5) { failures.set(source.key, { board: source.key, reason: 'skipped_budget', attempts: 1 }); continue; }
  await pool([source], 1);
  if (failures.get(source.key)?.reason === 'blocked_html') {
    if (workdayPaused) {
      for (const rest of workdaySources.slice(i + 1)) if (!failures.has(rest.key)) failures.set(rest.key, { board: rest.key, reason: 'blocked_html', attempts: 1 });
      break;
    }
    workdayPaused = true;
    await new Promise(r => setTimeout(r, WORKDAY_COOL_DOWN_MS));
  }
  await new Promise(r => setTimeout(r, WORKDAY_GAP_MS + Math.random() * 1000));
}
await pool(sources.filter(s => s.kind === 'extra'), 4);

// Retry only what a retry can fix, one board at a time, inside the run's time budget.
for (const delay of RETRY_DELAYS_MS) {
  const candidates = sources.filter(source => {
    const failure = failures.get(source.key);
    if (!failure || !RETRYABLE.has(failure.reason)) return false;
    // A tenant that answered 429 twice is blocking this collector, not rate limiting a burst.
    if (failure.reason === 'http_429' && failure.attempts >= 2) return false;
    // A block page is the provider's edge closing the door. Try it once more after a long pause, then stop.
    if (failure.reason === 'blocked_html' && failure.attempts >= 2) return false;
    return true;
  });
  if (!candidates.length) break;
  if (Date.now() - startedAt + delay > RUN_BUDGET_MS) break;
  await new Promise(resolve => setTimeout(resolve, delay));
  for (const source of candidates) {
    if (Date.now() - startedAt > RUN_BUDGET_MS) break;
    try { await runSource(source); }
    catch (error) { const prior = failures.get(source.key); failures.set(source.key, { board: source.key, reason: classify(error), attempts: (prior?.attempts ?? 0) + 1 }); }
  }
}

const fresh = [...jobs];
const failed = [...failures.keys()];
// Keep listings from unreachable feeds until a successful refresh can confirm removal.
const unavailable = new Set(failed);
const carried = [];
for (const job of previous.jobs) {
  const source = job.id.split(':', 2).join(':');
  if (unavailable.has(source) && !jobs.some(current => current.id === job.id)) carried.push(job);
}
// A carried listing re-enters the public index only when another provider's live board still lists it.
const nowIso = new Date().toISOString();
for (const job of verifiedCarryOvers(carried, fresh, nowIso)) { jobs.push(job); companies.add(job.company); }
// A single NVIDIA requisition can appear on both Workday and Eightfold.
const normalize = text => text.normalize('NFKC').toLowerCase().replace(/[^\p{L}\p{N}]/gu, '');
const seen = new Set();
const primary = jobs.filter(j => !additionalBoards.includes(j.id.split(':', 2).join(':')));
const extra = jobs.filter(j => additionalBoards.includes(j.id.split(':', 2).join(':')));
jobs.length = 0;
const extraSet = new Set(extra);
const seenPostings = new Set();
for (const job of [...primary, ...extra]) {
  const identity = [job.id.replace(/^eightfold:nvidia:/, 'workday:nvidia:'), job.url];
  const posting = [job.company,job.title,job.location].map(normalize).join('|');
  // An employer feed can repeat a URL for one posting listed in two places. The index is keyed by URL, so
  // the repeat is dropped here instead of aborting the whole refresh at the duplicate check below.
  if (identity.some(key => seen.has(key))) continue;
  // An extra feed yields to anything already collected; two board postings may share a title and a city.
  if (extraSet.has(job) && seenPostings.has(posting)) continue;
  identity.forEach(key => seen.add(key));
  seenPostings.add(posting);
  jobs.push(job);
  companies.add(job.company);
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
const index = {
  unavailableBoards: failed,
  unavailableReasons: [...failures.values()],
  verifiedCarryOvers: jobs.filter(job => job.verifiedAt).length,
  generatedAt: nowIso,
  boardCount: ISRAEL_JOB_BOARDS.length + ISRAEL_COMEET_BOARDS.length + ISRAEL_ASHBY_BOARDS.length + ISRAEL_WORKDAY_BOARDS.length + additionalBoards.length - failed.length,
  companyCount: companies.size,
  jobs,
  ...(previous ? { previousGeneratedAt: previous.generatedAt, newSincePrevious: newCount, closedSincePrevious: closedCount } : {}),
};
fs.mkdirSync('data', { recursive: true });
fs.writeFileSync('data/israel-jobs-index.json', JSON.stringify(index));
console.log(`jobs=${jobs.length} companies=${companies.size} boards=${index.boardCount} failed=${failed.length}${failed.length ? ' (' + failures.size + ' boards: ' + [...failures.values()].map(f => f.board + '=' + f.reason + 'x' + f.attempts).join(',') + ')' : ''}`);
