import { publicIsraelJobsIndex } from '@/lib/public-israel-jobs-data';

// Public job facts for the CV-match handoff. The workspace asks by id, so a link that carries the
// job id still works in a new tab, after a sign-in redirect or from a shared link, where
// sessionStorage is empty. Nothing personal is returned, and only a public posting is described.
export function GET(request: Request) {
  const id = new URL(request.url).searchParams.get('id') || '';
  const job = id ? publicIsraelJobsIndex.jobs.find(item => item.id === id) : undefined;
  if (!job) return Response.json({ job: null }, { status: 404, headers: { 'Cache-Control': 'public, max-age=300' } });
  return Response.json({ job: { id: job.id, role: job.title, company: job.company, url: job.url, location: job.location } }, { headers: { 'Cache-Control': 'public, max-age=300' } });
}
