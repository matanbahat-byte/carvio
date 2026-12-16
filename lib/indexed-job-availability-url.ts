import { availabilityTarget } from './job-availability.ts';
import type { IndexedJob } from './israel-jobs-index.ts';

// Resolve a branded link only when it is an exact URL in the employer index.
// The client cannot choose a board slug or cause a request to that branded host.
export function indexedJobAvailabilityUrl(input: string, jobs: readonly IndexedJob[]): string {
  if (availabilityTarget(input)) return input;
  const indexed = jobs.find(job => job.url === input && job.provider === 'greenhouse');
  const match = indexed?.id.match(/^greenhouse:([A-Za-z0-9_-]+):(\d+)$/);
  return match ? `https://job-boards.greenhouse.io/${match[1]}/jobs/${match[2]}` : input;
}
