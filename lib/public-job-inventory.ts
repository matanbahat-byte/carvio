import type { IndexedJob, IsraelJobsIndex } from './israel-jobs-index.ts';

export type PublicIndexSnapshot = IsraelJobsIndex & { unavailableBoards?: string[]; dataset?: string };
const HOUR = 3_600_000;
export const INTAKE_WINDOW = 24 * HOUR;
export const employerKey = (name: string) => name.normalize('NFKC').toLowerCase().trim().replace(/\s+/gu, ' ');
export const countEmployers = (jobs: readonly IndexedJob[]) => new Set(jobs.map(j => employerKey(j.company))).size;

/** QA tapes carry an explicit marker. The preview opt-in must never authorize a production build or host. */
export function snapshotAllowed(dataset: unknown, env: { platform?: string; optIn?: string }) {
  return dataset === undefined || dataset === 'employer_snapshot' ||
    (dataset === 'review_fixture' && (env.platform === 'preview' || env.platform === 'development') && env.optIn === '1');
}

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
const finiteDate = (value: unknown): number | null => {
  if (typeof value !== 'string' || !value.trim()) return null;
  const date = Date.parse(value);
  return Number.isFinite(date) ? date : null;
};

/** Legacy collector tapes require collector metadata; a small replacement tape cannot silently become live data by dropping its QA marker. */
export function hasEmployerCollectionMetadata(snapshot: PublicIndexSnapshot) {
  return finiteDate(snapshot.generatedAt) !== null && Number.isInteger(snapshot.boardCount) && snapshot.boardCount > 0 &&
    Array.isArray(snapshot.unavailableBoards) && snapshot.unavailableBoards.every(source => typeof source === 'string' && /^[^:]+:[^:]+$/.test(source));
}

/** One projection for public counts, matching, profession pages and charts. Historical URLs and Radar retain the raw read path. */
export function verifiedPublicIndex(snapshot: PublicIndexSnapshot) {
  const unavailable = new Set(snapshot.unavailableBoards ?? []);
  const ids = new Set<string>(), links = new Set<string>();
  const dated = finiteDate(snapshot.generatedAt) !== null;
  const jobs = dated ? snapshot.jobs.filter(entry => {
    const job = entry as typeof entry & { status?: string; closedAt?: string | null };
    const id = job.id.trim();
    const canonicalId = id.replace(/^eightfold:nvidia:/, 'workday:nvidia:');
    const source = id.split(':', 2).join(':');
    const link = postingKey(job.url);
    if (!id || !job.title.trim() || !employerKey(job.company) || !link || unavailable.has(source) || job.closedAt || (job.status && /^(closed|expired|inactive|filled)$/i.test(job.status.trim())) || ids.has(canonicalId) || links.has(link)) return false;
    ids.add(canonicalId); links.add(link);
    return true;
  }) : [];
  return { ...snapshot, jobs, companyCount: countEmployers(jobs), unavailableBoards: [...unavailable] };
}

/** Intake is not publication or rescan. Anchor the exact set to a completed, named snapshot. */
export function intakeJobs(index: IsraelJobsIndex) {
  const updated = finiteDate(index.generatedAt);
  if (updated === null) return { jobs: [] as IndexedJob[], complete: false };
  const all = index.jobs.map(job => ({ job, first: finiteDate(job.firstSeenAt) }));
  return {
    jobs: all.filter(row => row.first !== null && row.first > updated - INTAKE_WINDOW && row.first <= updated).sort((a, b) => b.first! - a.first! || a.job.id.localeCompare(b.job.id)).map(row => row.job),
    complete: all.length > 0 && all.every(row => row.first !== null && row.first <= updated),
  };
}

export function trustworthyJobDate(job: Pick<IndexedJob, 'postedAt' | 'firstSeenAt'>, generatedAt: string) {
  const end = finiteDate(generatedAt);
  if (end === null) return null;
  const posted = finiteDate(job.postedAt);
  const added = finiteDate(job.firstSeenAt);
  if (posted !== null && posted <= end) return { kind: 'posted' as const, iso: new Date(posted).toISOString() };
  if (added !== null && added <= end) return { kind: 'added' as const, iso: new Date(added).toISOString() };
  return null;
}
