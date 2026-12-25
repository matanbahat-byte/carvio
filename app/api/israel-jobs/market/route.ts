import { publicIsraelJobsIndex as israelJobsIndex, isReviewJobIndex } from '@/lib/israel-jobs-data';
import { marketStats } from '@/lib/israel-market-stats';
// Read-only aggregates of the committed index. No user data is read, stored or logged.
const stats = marketStats(israelJobsIndex);
export function GET() {
  return Response.json({ ...stats, ...(isReviewJobIndex ? { sample: true } : {}) }, { headers: { 'Cache-Control': 'public, s-maxage=3600, stale-while-revalidate=86400' } });
}
