import batch4 from '../data/israel-jobs-verified-additions-batch4.json';
import snapshot from '../data/israel-jobs-index.json';
import additions from '../data/israel-jobs-verified-additions.json';
import additionsBatch2 from '../data/israel-jobs-verified-additions-batch2.json';
import additionsBatch3 from '../data/israel-jobs-verified-additions-batch3.json';
import { isHeldIsraelJob, type IsraelJobsIndex } from './israel-jobs-index.ts';

const base = snapshot as IsraelJobsIndex;
// Each append was verified against this specific full snapshot. A normal
// rebuild supersedes them, rather than carrying forward potentially closed jobs.
const matchesBase = (delta: { baseGeneratedAt: string; baseJobCount: number }) =>
  base.generatedAt === delta.baseGeneratedAt && base.jobs.length === delta.baseJobCount;
const appended: IsraelJobsIndex['jobs'] = [...base.jobs, ...additions.jobs as IsraelJobsIndex['jobs'], ...additionsBatch2.jobs as IsraelJobsIndex['jobs'], ...additionsBatch3.jobs as IsraelJobsIndex['jobs']];
const populated: IsraelJobsIndex = matchesBase(additions) && matchesBase(additionsBatch2) && matchesBase(additionsBatch3)
  ? { ...base, jobs: appended, companyCount: new Set(appended.map(job => job.company)).size }
  : base;

// These two employer boards are on hold pending a documented reuse basis.
// Apply this to both the refreshed snapshot and any matching staged additions.
const combined = matchesBase(batch4) ? [...populated.jobs, ...batch4.jobs as IsraelJobsIndex['jobs']] : populated.jobs;
const jobs = combined.filter(job => !isHeldIsraelJob(job.id));
export const israelJobsIndex: IsraelJobsIndex = combined === populated.jobs && jobs.length === populated.jobs.length
  ? populated
  : { ...populated, jobs, companyCount: new Set(jobs.map(job => job.company)).size };
