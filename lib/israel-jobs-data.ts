import snapshot from '../data/israel-jobs-index.json';
import additions from '../data/israel-jobs-verified-additions.json';
import additionsBatch2 from '../data/israel-jobs-verified-additions-batch2.json';
import additionsBatch3 from '../data/israel-jobs-verified-additions-batch3.json';
import type { IsraelJobsIndex } from './israel-jobs-index.ts';

import { activeJoa15PreviewJobs } from './israel-joa-dec15.ts';

const base = snapshot as IsraelJobsIndex;
// Each append was verified against this specific full snapshot. A normal
// rebuild supersedes them, rather than carrying forward potentially closed jobs.
const matchesBase = (delta: { baseGeneratedAt: string; baseJobCount: number }) =>
  base.generatedAt === delta.baseGeneratedAt && base.jobs.length === delta.baseJobCount;
const appended: IsraelJobsIndex['jobs'] = [...base.jobs, ...additions.jobs as IsraelJobsIndex['jobs'], ...additionsBatch2.jobs as IsraelJobsIndex['jobs'], ...additionsBatch3.jobs as IsraelJobsIndex['jobs']];
export const israelJobsIndex: IsraelJobsIndex = matchesBase(additions) && matchesBase(additionsBatch2) && matchesBase(additionsBatch3)
  ? { ...base, jobs: appended, companyCount: new Set(appended.map(job => job.company)).size }
  : base;

export function getIsraelJobsIndex(): IsraelJobsIndex {
  const current = israelJobsIndex;
  // Release-candidate gate: explicit flag, never production, and the latest supplier
  // withdrawal/expiration acknowledgement must be supplied or nothing is added.
  const authorized = process.env.CARVIO_JOA15_PREVIEW === '1' && process.env.VERCEL_ENV !== 'production';
  const pilot = activeJoa15PreviewJobs(current.jobs, authorized, Date.now(), process.env.CARVIO_JOA_WITHDRAWN_IDS ?? null);
  if (!pilot.length) return current;
  const jobs = [...current.jobs, ...pilot];
  return { ...current, jobs, companyCount: new Set(jobs.map(job => job.company)).size };
}
