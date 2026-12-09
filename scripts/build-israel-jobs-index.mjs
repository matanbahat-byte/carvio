// Builds data/israel-jobs-index.json from the employer-published boards in lib/israel-job-registry.ts.
// Public read-only board APIs, one request per board, no credentials. Run: node scripts/build-israel-jobs-index.mjs
import fs from 'node:fs';
import { ISRAEL_JOB_BOARDS } from '../lib/israel-job-registry.ts';
import { normalizePublicBoardJobs, publicBoardEndpoint } from '../lib/free-job-sources.ts';
import { isIsraelLocation } from '../lib/israel-jobs-index.ts';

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
    } catch (e) { failed.push(board.token); }
  }
}
await Promise.all(Array.from({ length: 8 }, worker));
jobs.sort((a, b) => a.company.localeCompare(b.company) || a.title.localeCompare(b.title));
const index = { generatedAt: new Date().toISOString(), boardCount: ISRAEL_JOB_BOARDS.length - failed.length, companyCount: companies.size, jobs };
fs.mkdirSync('data', { recursive: true });
fs.writeFileSync('data/israel-jobs-index.json', JSON.stringify(index));
console.log(`jobs=${jobs.length} companies=${companies.size} boards=${index.boardCount} failed=${failed.length}${failed.length ? ' (' + failed.join(',') + ')' : ''}`);
