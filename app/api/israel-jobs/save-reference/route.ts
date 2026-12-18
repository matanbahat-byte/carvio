import { israelJobsIndex } from "@/lib/israel-jobs-data";
import { isIndexedSaveJobId } from "@/lib/indexed-save-intent";

// Public snapshot fields from the same index used by the detail page. This
// route reads no account data, writes nothing and never calls employer sites.
const byId = new Map(israelJobsIndex.jobs.map(job => [job.id, job]));

export function GET(request: Request) {
  const id = new URL(request.url).searchParams.get("id");
  const job = isIndexedSaveJobId(id) ? byId.get(id) : undefined;
  if (!job) return new Response(null, { status: 404, headers: { "Cache-Control": "no-store" } });
  return Response.json({ role: job.title, company: job.company, location: job.location, url: job.url }, { headers: { "Cache-Control": "public, max-age=60" } });
}
