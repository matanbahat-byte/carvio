// Saved jobs, kept in the browser and nowhere else. There is no account, no
// server row and no email in this model, which is why it costs nothing and
// stores no personal data.
export const CAMVIO_SAVED_KEY = 'camvio.saved.v1';
export const CAMVIO_SAVED_MAX = 200;

export type SavedJob = {
  url: string; title: string; company: string; location: string;
  track: string; date: string; savedAt: string;
};

export type SaveInput = Omit<SavedJob, 'savedAt'>;

// Two links to the same posting differ by tracking parameters often enough that
// dedupe has to ignore the query string and the trailing slash.
export function savedKey(url: string): string {
  try {
    const parsed = new URL(url);
    return (parsed.hostname.replace(/^www\./, '') + parsed.pathname.replace(/\/+$/, '')).toLowerCase();
  } catch {
    return url.trim().toLowerCase();
  }
}

export function isSaved(list: SavedJob[], url: string): boolean {
  const key = savedKey(url);
  return list.some((job) => savedKey(job.url) === key);
}

export function addSaved(list: SavedJob[], job: SaveInput, now: Date): { list: SavedJob[]; added: boolean } {
  if (isSaved(list, job.url)) return { list, added: false };
  const entry: SavedJob = { ...job, savedAt: now.toISOString() };
  return { list: [entry, ...list].slice(0, CAMVIO_SAVED_MAX), added: true };
}

export function removeSaved(list: SavedJob[], url: string): SavedJob[] {
  const key = savedKey(url);
  return list.filter((job) => savedKey(job.url) !== key);
}

// Reading a stored list is untrusted input: anything malformed is dropped instead
// of being trusted because it came from localStorage.
export function parseSaved(raw: string | null): SavedJob[] {
  if (!raw) return [];
  let parsed: unknown;
  try { parsed = JSON.parse(raw); } catch { return []; }
  if (!Array.isArray(parsed)) return [];
  const out: SavedJob[] = [];
  for (const item of parsed.slice(0, CAMVIO_SAVED_MAX)) {
    if (!item || typeof item !== 'object') continue;
    const row = item as Record<string, unknown>;
    if (typeof row.url !== 'string' || !/^https?:\/\//i.test(row.url)) continue;
    out.push({
      url: row.url,
      title: typeof row.title === 'string' ? row.title.slice(0, 160) : '',
      company: typeof row.company === 'string' ? row.company.slice(0, 120) : '',
      location: typeof row.location === 'string' ? row.location.slice(0, 120) : '',
      track: typeof row.track === 'string' ? row.track.slice(0, 60) : '',
      date: typeof row.date === 'string' ? row.date.slice(0, 32) : '',
      savedAt: typeof row.savedAt === 'string' ? row.savedAt.slice(0, 32) : '',
    });
  }
  return out;
}
