import { publicIsraelJobsIndex } from '@/lib/public-israel-jobs-data';
import { marketStats } from '@/lib/israel-market-stats';
// Read-only aggregates of the committed index. No user data is read, stored or logged.
const stats = marketStats(publicIsraelJobsIndex);
export function GET() {
  return Response.json(stats, { headers: { 'Cache-Control': 'public, max-age=0, must-revalidate' } });
}
