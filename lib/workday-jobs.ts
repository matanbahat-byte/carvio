// Workday public career-site job feed (the JSON the employer's own career page loads). Read-only, no credentials, no login.
// Parsing only: callers fetch (slowly, one board at a time). Links always point to the employer posting on myworkdayjobs.com.
import type { IndexedJob } from './israel-jobs-index.ts';

export type WorkdayBoard = { tenant: string; host: string; site: string; company: string };
const PART = /^[A-Za-z0-9_-]{1,60}$/;
const HOST = /^wd\d{1,3}$/;

export function workdayEndpoint(board: WorkdayBoard): string {
  if (!PART.test(board.tenant) || !PART.test(board.site) || !HOST.test(board.host)) throw new Error('Invalid Workday board');
  return `https://${board.tenant}.${board.host}.myworkdayjobs.com/wday/cxs/${board.tenant}/${board.site}/jobs`;
}
export const workdayRequestBody = (offset: number, limit = 20) => JSON.stringify({ appliedFacets: {}, limit, offset, searchText: 'Israel' });

const text = (v: unknown) => (typeof v === 'string' ? v.trim() : '');

/** Only postings whose primary location (the first path segment after /job/) is in Israel are kept. Multi-location postings headed elsewhere are skipped. */
export function parseWorkdayJobs(board: WorkdayBoard, payload: unknown): IndexedJob[] {
  const records = (payload as { jobPostings?: unknown })?.jobPostings;
  if (!Array.isArray(records)) return [];
  const out: IndexedJob[] = []; const seen = new Set<string>();
  for (const raw of records.slice(0, 100)) {
    if (!raw || typeof raw !== 'object') continue;
    const r = raw as Record<string, unknown>;
    const path = text(r.externalPath); const title = text(r.title);
    const m = /^\/job\/(Israel(?:-[^/]*)?)\/([^/]+)$/i.exec(path);
    if (!m || !title) continue;
    const bullets = Array.isArray(r.bulletFields) ? r.bulletFields.map(text).filter(Boolean) : [];
    const key = bullets[0] || m[2];
    if (seen.has(key)) continue; seen.add(key);
    const place = m[1].replace(/^Israel-?/i, '').replace(/-/g, ' ').trim();
    out.push({ id: `workday:${board.tenant}:${key}`, title, company: board.company, location: place ? `${place}, Israel` : 'Israel', url: `https://${board.tenant}.${board.host}.myworkdayjobs.com/en-US/${board.site}${path}`, provider: 'workday', postedAt: null });
  }
  return out;
}
