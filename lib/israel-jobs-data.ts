import snapshot from '../data/israel-jobs-index.json';
import additions from '../data/israel-jobs-verified-additions.json';
import type { IsraelJobsIndex } from './israel-jobs-index.ts';

const base = snapshot as IsraelJobsIndex;
// This append was verified against this specific full snapshot. A normal
// rebuild supersedes it, rather than carrying forward potentially closed jobs.
const sameBase = base.generatedAt === additions.baseGeneratedAt && base.jobs.length === additions.baseJobCount;
export const israelJobsIndex: IsraelJobsIndex = sameBase
  ? { ...base, jobs: [...base.jobs, ...additions.jobs as IsraelJobsIndex['jobs']] }
  : base;
