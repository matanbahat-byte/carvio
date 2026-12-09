// Comeet career pages (www.comeet.com/jobs/{slug}/{uid}) embed the company's open positions as JSON.
// Employer-published public pages, allowed by Comeet's robots.txt. Parsing only: callers fetch the page.
import type { IndexedJob } from './israel-jobs-index.ts';

export type ComeetBoard = { slug: string; uid: string };
const SLUG = /^[A-Za-z0-9_-]{1,60}$/;
const UID = /^[A-Za-z0-9.]{3,12}$/;

export function comeetCareersUrl(board: ComeetBoard): string {
  if (!SLUG.test(board.slug) || !UID.test(board.uid)) throw new Error('Invalid Comeet board');
  return `https://www.comeet.com/jobs/${board.slug}/${board.uid}`;
}
const text = (v: unknown) => (typeof v === 'string' ? v.trim() : '');

export function parseComeetJobs(board: ComeetBoard, html: string): { company: string; jobs: IndexedJob[] } {
  const start = html.indexOf('COMPANY_POSITIONS_DATA = ');
  if (start < 0) return { company: '', jobs: [] };
  const from = start + 'COMPANY_POSITIONS_DATA = '.length;
  const end = html.indexOf('];', from);
  if (end < 0) return { company: '', jobs: [] };
  let records: unknown;
  try { records = JSON.parse(html.slice(from, end + 1)); } catch { return { company: '', jobs: [] }; }
  if (!Array.isArray(records)) return { company: '', jobs: [] };
  const prefix = `https://www.comeet.com/jobs/${board.slug}/${board.uid}/`.toLowerCase();
  const jobs: IndexedJob[] = [];
  const seen = new Set<string>();
  let company = '';
  for (const raw of records.slice(0, 500)) {
    if (!raw || typeof raw !== 'object') continue;
    const r = raw as Record<string, unknown>;
    if (r.is_internal === true) continue;
    const uid = text(r.uid); const title = text(r.name);
    const url = text(r.url_comeet_hosted_page);
    // Only the company's own Comeet-hosted posting page is accepted as the destination.
    if (!uid || !title || !url.toLowerCase().startsWith(prefix) || seen.has(uid)) continue;
    seen.add(uid);
    company = company || text(r.company_name);
    const loc = r.location && typeof r.location === 'object' ? r.location as Record<string, unknown> : {};
    const name = text(loc.name);
    const location = text(loc.country) === 'IL' && !/israel/i.test(name) ? [name, 'Israel'].filter(Boolean).join(', ') : name;
    jobs.push({ id: `comeet:${board.slug}:${uid}`, title, company: text(r.company_name) || board.slug, location, url, provider: 'comeet', postedAt: null });
  }
  return { company, jobs };
}
