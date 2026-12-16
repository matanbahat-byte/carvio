import type { IndexedJob, IsraelJobsIndex } from './israel-jobs-index.ts';

const branch = 'preview/p0-dec16-workable-proof';
const maxAgeMs = 2 * 60 * 60_000;
const tenantByRef: Record<string, string> = {D59CF7D335:'autofleet',F064BF5B9E:'humanz','3F1A27B425':'mench','4C0F6FA0FC':'risco',BE8BC55629:'accessfintech'};
const source = 'https://www.workable.com/boards/workable.xml';
const officialId = /^[A-Z0-9]{10}$/;
const fold = (s: string) => s.normalize('NFKC').toLowerCase().replace(/[^\p{L}\p{N}]/gu, '');
const key = (j: { company: string; title: string }) => `${fold(j.company)}:${fold(j.title)}`;
type Row = { ref: string; title: string; company: string; city: string; country: string; postingUrl: string; applyUrl: string; sourceDate: string };
type Window = { source: string; baseGeneratedAt: string; baseJobCount: number; upstreamAt: string; lastFormCheckAt: string; expiresAt: string; rows: Row[] };
export function workablePreviewIndex(base: IsraelJobsIndex, snapshot: Window | null, env: { VERCEL_ENV?: string; VERCEL_GIT_COMMIT_REF?: string }, now: number): IsraelJobsIndex {
  if (env.VERCEL_ENV !== 'preview' || env.VERCEL_GIT_COMMIT_REF !== branch || !snapshot || snapshot.source !== source ||
      base.generatedAt !== snapshot.baseGeneratedAt || base.jobs.length !== snapshot.baseJobCount || !Array.isArray(snapshot.rows) || snapshot.rows.length > 5) return base;
  const upstream = Date.parse(snapshot.upstreamAt), checked = Date.parse(snapshot.lastFormCheckAt), expires = Date.parse(snapshot.expiresAt);
  if (![now, upstream, checked, expires].every(Number.isFinite) || checked < upstream || now < checked || now >= expires || expires > upstream + maxAgeMs) return base;
  const ids = new Set(base.jobs.map(j => j.id));
  const names = new Set(base.jobs.map(key));
  const urls = new Set(base.jobs.map(j => j.url.replace(/\/$/, '')));
  const seen = new Map<string, number>();
  for (const row of snapshot.rows) seen.set(row.ref, (seen.get(row.ref) ?? 0) + 1);
  const adds: IndexedJob[] = [];
  for (const row of snapshot.rows) {
    if (!officialId.test(row.ref) || !Object.hasOwn(tenantByRef, row.ref) || seen.get(row.ref) !== 1 || row.country !== 'IL' ||
      !row.city.trim() || !row.company.trim() || !row.title.trim() || row.postingUrl !== `https://apply.workable.com/j/${row.ref}` ||
      row.applyUrl !== `https://apply.workable.com/${tenantByRef[row.ref]}/j/${row.ref}/apply/`) continue;
    const id = `workable:${row.ref}`;
    const date = Date.parse(row.sourceDate);
    if (!Number.isFinite(date) || date > upstream || ids.has(id) || names.has(key(row)) || urls.has(row.postingUrl) || urls.has(row.applyUrl.replace(/\/$/, ''))) continue;
    ids.add(id); names.add(key(row)); urls.add(row.applyUrl.replace(/\/$/, ''));
    adds.push({id, title:row.title, company:row.company, location:`${row.city}, Israel`, url:row.applyUrl, provider:'workable', postedAt:row.sourceDate});
  }
  if (!adds.length) return base;
  const jobs = [...base.jobs, ...adds];
  return { ...base, jobs, companyCount: new Set(jobs.map(j => j.company)).size };
}
