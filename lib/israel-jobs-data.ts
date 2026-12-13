import snapshot from '../data/israel-jobs-index.json';
import additions from '../data/israel-jobs-verified-additions.json';
import additionsBatch2 from '../data/israel-jobs-verified-additions-batch2.json';
import additionsBatch3 from '../data/israel-jobs-verified-additions-batch3.json';
import screenshotAdditions from '../data/israel-jobs-verified-additions-screenshot.json';
import type { IsraelJobsIndex } from './israel-jobs-index.ts';

const base = snapshot as IsraelJobsIndex;
// Each append was verified against this specific full snapshot. A normal
// rebuild supersedes them, rather than carrying forward potentially closed jobs.
const matchesBase = (delta: { baseGeneratedAt: string; baseJobCount: number }) =>
  base.generatedAt === delta.baseGeneratedAt && base.jobs.length === delta.baseJobCount;
const appended: IsraelJobsIndex['jobs'] = [...base.jobs, ...additions.jobs as IsraelJobsIndex['jobs'], ...additionsBatch2.jobs as IsraelJobsIndex['jobs'], ...additionsBatch3.jobs as IsraelJobsIndex['jobs'], ...screenshotAdditions.jobs as IsraelJobsIndex['jobs']];
export const israelJobsIndex: IsraelJobsIndex = matchesBase(additions) && matchesBase(additionsBatch2) && matchesBase(additionsBatch3) && matchesBase(screenshotAdditions)
  ? { ...base, jobs: appended, companyCount: new Set(appended.map(job => job.company)).size }
  : base;
