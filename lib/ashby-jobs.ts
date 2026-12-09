// Ashby public job board API (https://api.ashbyhq.com/posting-api/job-board/{token}). Employer-published, read-only, no credentials.
// Parsing only: callers fetch. Links always point to the employer posting on jobs.ashbyhq.com.
import type { IndexedJob } from './israel-jobs-index.ts';

export type AshbyBoard = { token: string; company: string };
const TOKEN = /^[A-Za-z0-9_.-]{1,80}$/;

export function ashbyEndpoint(board: AshbyBoard): string {
  if (!TOKEN.test(board.token)) throw new Error('Invalid Ashby board');
  return `https://api.ashbyhq.com/posting-api/job-board/${encodeURIComponent(board.token)}`;
}
const text = (v: unknown) => (typeof v === 'string' ? v.trim() : '');

export function parseAshbyJobs(board: AshbyBoard, payload: unknown): IndexedJob[] {
  const records = (payload as { jobs?: unknown })?.jobs;
  if (!Array.isArray(records)) return [];
  const out: IndexedJob[] = [];
  const seen = new Set<string>();
  for (const raw of records.slice(0, 500)) {
    if (!raw || typeof raw !== 'object') continue;
    const r = raw as Record<string, unknown>;
    const id = text(r.id); const title = text(r.title); const url = text(r.jobUrl);
    if (!id || !title || r.isListed === false || seen.has(id)) continue;
    let ok = false;
    try { const u = new URL(url); ok = u.protocol === 'https:' && u.hostname === 'jobs.ashbyhq.com'; } catch {}
    if (!ok) continue;
    const addr = ((r.address as { postalAddress?: Record<string, unknown> } | undefined)?.postalAddress) || {};
    const location = [text(r.location), text(addr.addressLocality), text(addr.addressCountry)].filter(Boolean).join(', ');
    const d = text(r.publishedAt); const t = Date.parse(d);
    seen.add(id);
    out.push({ id: `ashby:${board.token}:${id}`, title, company: board.company, location, url, provider: 'ashby', postedAt: Number.isNaN(t) ? null : new Date(t).toISOString() });
  }
  return out;
}
