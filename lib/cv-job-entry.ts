export const CV_JOB_ENTRY_KEY = 'carvio.cv-job-entry.v1';
export const CV_INDEXED_JOB_ID = 'indexed-job-preview';
export type CvJobEntry = { role: string; company: string; url: string; expiresAt: number };

export function readCvJobEntry(raw: string | null, now = Date.now()): CvJobEntry | null {
  if (!raw || raw.length > 2600) return null;
  try {
    const v = JSON.parse(raw);
    if (!Number.isFinite(v.expiresAt) || v.expiresAt <= now || v.expiresAt > now + 10 * 60_000) return null;
    if (typeof v.role !== 'string' || typeof v.company !== 'string' || typeof v.url !== 'string') return null;
    const url = new URL(v.url);
    if (url.protocol !== 'https:' || url.username || url.password || v.url.length > 1800) return null;
    const role = v.role.trim().slice(0, 160), company = v.company.trim().slice(0, 160);
    return role && company ? { role, company, url: url.href, expiresAt: v.expiresAt } : null;
  } catch { return null; }
}
