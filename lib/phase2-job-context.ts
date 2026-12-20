export const CONTEXT_JOB_KEY = 'carvio.phase2-public-context.v1';
export type ContextJob = { id: string; role: string; company: string; jobUrl: string; location: string; jobDescription?: string; requirements?: string };

/** Public listing metadata only. No account, CV or draft crosses routes. */
export function readContextJob(raw: string | null, now = Date.now()): ContextJob | null {
  try {
    const v = JSON.parse(raw || 'null');
    if (!v || typeof v.until !== 'number' || v.until < now || v.until > now + 10 * 60_000) return null;
    const clip = (s: unknown, n: number) => typeof s === 'string' ? s.trim().slice(0, n) : '';
    const id = clip(v.id, 220), role = clip(v.role, 240), company = clip(v.company, 240);
    const jobUrl = clip(v.jobUrl, 2048), location = clip(v.location, 240);
    const url = new URL(jobUrl);
    if (!id || !role || !company || url.protocol !== 'https:' || url.username || url.password) return null;
    return { id: `public:${id}`, role, company, jobUrl, location };
  } catch { return null; }
}
