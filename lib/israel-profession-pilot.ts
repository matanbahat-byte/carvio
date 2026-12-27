import { cache } from 'react';
import { countEmployers } from './public-job-inventory';
import { publicIsraelJobsIndex } from './public-israel-jobs-data';
import { searchIsraelJobs } from './israel-jobs-index';
import { isIsraelLocation, type IndexMatch } from './israel-jobs-index';
import { snapshotBoardKey } from './israel-jobs-seo';

// The snapshot is immutable until the next build. This cache has only four possible keys.
const pilotCache = new Map<string, { total: number; companies: number; jobs: IndexMatch[] }>();
const unavailable = new Set('unavailableBoards' in publicIsraelJobsIndex && Array.isArray(publicIsraelJobsIndex.unavailableBoards) ? publicIsraelJobsIndex.unavailableBoards as string[] : []);

export const professionResult = cache((role: string, pilot: boolean) => {
  if (!pilot) return searchIsraelJobs(publicIsraelJobsIndex, { role, limit: 50, exact: true });
  const cached = pilotCache.get(role);
  if (cached) return cached;
  const result = searchIsraelJobs(publicIsraelJobsIndex, { role, limit: publicIsraelJobsIndex.jobs.length, exact: true });
  const seen = new Set<string>();
  const jobs = result.jobs.filter(job => {
    if (!job.direct || unavailable.has(snapshotBoardKey(job.id)) || !isIsraelLocation(job.location) || seen.has(job.id)) return false;
    seen.add(job.id);
    return true;
  });
  const cohort = { total: jobs.length, companies: countEmployers(jobs), jobs };
  pilotCache.set(role, cohort);
  return cohort;
});
