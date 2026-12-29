import type { IndexedJob, IsraelJobsIndex } from './israel-jobs-index.ts';

export type PublicIndexSnapshot = IsraelJobsIndex & { unavailableBoards?: string[] };
export const employerKey = (name: string) => name.normalize('NFKC').toLowerCase().trim().replace(/\s+/gu, ' ');
export const countEmployers = (jobs: readonly IndexedJob[]) => new Set(jobs.map(j => employerKey(j.company))).size;

function postingKey(raw: string) {
  try {
    const url = new URL(raw);
    if (url.protocol !== 'https:' || url.username || url.password) return null;
    url.hash = '';
    for (const key of [...url.searchParams.keys()]) if (/^utm_|^(gh_src|lever-source|ashby_source|source|referrer|fbclid|gclid)$/i.test(key)) url.searchParams.delete(key);
    url.searchParams.sort();
    url.pathname = url.pathname.replace(/\/+$/, '') || '/';
    return url.href;
  } catch { return null; }
}
// A carried listing from an unreachable board stays public only while a live cross-provider check
// confirmed it within this window; older evidence is not enough to keep showing it.
const CARRY_VERIFIED_WINDOW_MS = 48 * 3600e3;
const finiteDate = (value: unknown): number | null => {
  if (typeof value !== 'string' || !value.trim()) return null;
  const date = Date.parse(value);
  return Number.isFinite(date) ? date : null;
};

/** One projection for public counts, matching, profession pages and charts. Historical URLs and Radar retain the raw read path. */
export function verifiedPublicIndex(snapshot: PublicIndexSnapshot) {
  const unavailable = new Set(snapshot.unavailableBoards ?? []);
  const ids = new Set<string>(), links = new Set<string>();
  const updated = finiteDate(snapshot.generatedAt);
  const jobs = updated !== null ? snapshot.jobs.filter(entry => {
    const job = entry as typeof entry & { status?: string; closedAt?: string | null; expiresAt?: string | null; validThrough?: string | null };
    const id = job.id.trim();
    const canonicalId = id.replace(/^eightfold:nvidia:/, 'workday:nvidia:');
    const expiry = finiteDate(job.expiresAt) ?? finiteDate(job.validThrough);
    const verified = finiteDate(job.verifiedAt);
    const carryVerified = verified !== null && updated !== null && verified <= updated && updated - verified <= CARRY_VERIFIED_WINDOW_MS;
    const source = id.split(':', 2).join(':');
    const link = postingKey(job.url);
    if (!id || !job.title.trim() || !employerKey(job.company) || !link || (unavailable.has(source) && !carryVerified) || job.closedAt || (expiry !== null && expiry <= updated) || (job.status && /^(closed|expired|inactive|filled)$/i.test(job.status.trim())) || ids.has(canonicalId) || links.has(link)) return false;
    ids.add(canonicalId); links.add(link);
    return true;
  }) : [];
  return { ...snapshot, jobs, companyCount: countEmployers(jobs), unavailableBoards: [...unavailable] };
}

