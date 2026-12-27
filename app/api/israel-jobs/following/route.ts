import { publicIsraelJobsIndex } from '@/lib/public-israel-jobs-data';
import { jobsForCompanies } from '@/lib/israel-jobs-index';
// Reads only the committed index. The followed company names come from the user's own browser; nothing is stored or logged here.
export async function GET(request: Request) {
  const url = new URL(request.url);
  const companies = url.searchParams.getAll('c').map(c => c.trim().slice(0, 80)).filter(Boolean).slice(0, 30);
  const result = jobsForCompanies(publicIsraelJobsIndex, companies, url.searchParams.get('since'));
  return Response.json({ generatedAt: publicIsraelJobsIndex.generatedAt, ...result }, { headers: { 'Cache-Control': 'no-store' } });
}
