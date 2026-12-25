import { publicIsraelJobsIndex as israelJobsIndex, isReviewJobIndex } from '@/lib/israel-jobs-data';
import { intakeJobs } from '@/lib/public-job-inventory';
import { summarizeJobInventory } from '@/lib/daily-alert-inventory';

import { searchIsraelJobs } from '@/lib/israel-jobs-index';
import { homeFeaturedFields, HOME_FEATURED_FIELDS, homeInventory } from '@/lib/home-search';

const summary = summarizeJobInventory(israelJobsIndex);
const intake = intakeJobs(israelJobsIndex);
const inventory = summary && summary.jobs ? { ...summary, firstSeenComplete: intake.complete, new24h: intake.complete ? intake.jobs.length : null } : null;
let featuredFields: string[] | undefined;
function getFeaturedFields() {
  if (!homeInventory(inventory)) return [];
  if (featuredFields) return featuredFields;
  featuredFields = homeFeaturedFields(HOME_FEATURED_FIELDS).filter(({ role }) =>
    searchIsraelJobs(israelJobsIndex, { role, exact: true, limit: 1 }).directTotal > 0,
  ).map(({ slug }) => slug);
  return featuredFields;
}

export function GET(request: Request) {
  // Vercel's coarse country hint is used only for the initial default, never stored.
  const edgeCountry = request.headers.get('x-vercel-ip-country');
  const isHome = new URL(request.url).searchParams.get('home') === '1';
  return Response.json({ inventory, ...(isReviewJobIndex ? { sample: true } : {}), countryHint: edgeCountry === 'IL' ? 'Israel' : '', ...(isHome ? { featuredFields: getFeaturedFields() } : {}) }, {
    headers: { 'Cache-Control': 'private, no-store' },
  });
}
