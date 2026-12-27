import { publicIsraelJobsIndex } from '@/lib/public-israel-jobs-data';
import { summarizeJobInventory } from '@/lib/daily-alert-inventory';

const inventory = summarizeJobInventory(publicIsraelJobsIndex);
export function GET(request: Request) {
  // Vercel's coarse country hint is used only for the initial default, never stored.
  const edgeCountry = request.headers.get('x-vercel-ip-country');
  return Response.json({ inventory, countryHint: edgeCountry === 'IL' ? 'Israel' : '' }, {
    headers: { 'Cache-Control': 'private, no-store' },
  });
}
