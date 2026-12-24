import { israelJobsIndex } from '@/lib/israel-jobs-data';
import { summarizeJobInventory } from '@/lib/daily-alert-inventory';

import { searchIsraelJobs } from '@/lib/israel-jobs-index';
import { homeFeaturedFields, HOME_FEATURED_FIELDS, homeInventory, verifiedHomeIndex } from '@/lib/home-search';

const inventory = summarizeJobInventory(israelJobsIndex);
let featuredFields: string[] | undefined;
function getFeaturedFields() {
  if (!homeInventory(inventory)) return [];
  if (featuredFields) return featuredFields;
  const current = verifiedHomeIndex(israelJobsIndex);
  featuredFields = homeFeaturedFields(HOME_FEATURED_FIELDS).filter(({ role }) =>
    searchIsraelJobs(current, { role, exact: true, limit: 1 }).directTotal > 0,
  ).map(({ slug }) => slug);
  return featuredFields;
}

export function GET(request: Request) {
  // Vercel's coarse country hint is used only for the initial default, never stored.
  const edgeCountry = request.headers.get('x-vercel-ip-country');
  const isHome = new URL(request.url).searchParams.get('home') === '1';
  return Response.json({ inventory, countryHint: edgeCountry === 'IL' ? 'Israel' : '', ...(isHome ? { featuredFields: getFeaturedFields() } : {}) }, {
    headers: { 'Cache-Control': 'private, no-store' },
  });
}
