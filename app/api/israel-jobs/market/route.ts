import { getIsraelJobsIndex } from '@/lib/israel-jobs-data';
import { marketStats } from '@/lib/israel-market-stats';
// Read-only aggregates of the committed index. No user data is read, stored or logged.
export function GET() {
  const preview = process.env.CARVIO_JOA15_PREVIEW === '1' && process.env.VERCEL_ENV !== 'production';
  const stats = marketStats(getIsraelJobsIndex());
  if (preview) return Response.json(stats, { headers: { 'Cache-Control': 'no-store' } });
  return Response.json(stats, { headers: { 'Cache-Control': 'public, s-maxage=3600, stale-while-revalidate=86400' } });
}
