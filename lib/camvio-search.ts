import { metroMatch, metroArea, type MetroJob } from './nyc-market.ts';
import { camvioLevel, degreeMatch, isEntryLevel, type CamvioLevel } from './camvio-fit.ts';

// CAMVIO search runs on the same inventory and the same matching engine as the
// CARVIO US surface. What it adds is a student layer: an eligibility class per
// listing and a degree-to-role mapping. Everything here is deterministic.

export type CamvioQuery = {
  q?: string;
  area?: string;
  track?: string;
  degree?: string;
  level?: string;
  // The default view is the student view: roles whose listing does not state an
  // experience level stay out of it, because nothing supports calling them entry level.
  studentsOnly?: boolean;
  includeUnstated?: boolean;
  page?: number;
  size?: number;
};

export type CamvioRow = { job: MetroJob; level: CamvioLevel; degreeScore: number };

const norm = (s: string) => s.toLowerCase().replace(/[.,]/g, ' ').replace(/\s+/g, ' ').trim();

const levelRank = (level: CamvioLevel) => (level === 'A' ? 3 : level === 'B' ? 2 : level === 'C' ? 1 : 0);

export function searchCamvio(jobs: MetroJob[], query: CamvioQuery, now: number) {
  const size = Math.min(50, Math.max(5, Math.round(query.size ?? 20)));
  const terms = norm(query.q || '').split(' ').filter(t => t.length > 1);
  const area = query.area ? metroArea(query.area) : '';
  const rows: CamvioRow[] = [];

  for (const job of jobs) {
    if (job.until && Date.parse(job.until) <= now) continue;
    if (area && !metroMatch(job, area)) continue;
    if (query.track && job.track !== query.track) continue;
    const level = camvioLevel(job);
    if (query.level && level !== query.level) continue;
    if (!query.level) {
      // A listing that states two years of experience is not entry level, so it stays
      // out of the student view even when the reader opts into unstated roles.
      if (query.studentsOnly && level === 'D') continue;
      if (query.studentsOnly && !isEntryLevel(level) && !(query.includeUnstated && level === 'E')) continue;
      // Unstated roles can be shown again, but only when the visitor asks for them.
      if (!query.studentsOnly && !query.includeUnstated && level === 'E') continue;
    }
    const match = query.degree ? degreeMatch(job, query.degree) : { score: 0, reason: '' };
    if (query.degree && match.score === 0) continue;
    if (terms.length) {
      const hay = norm(job.title + ' ' + job.company + ' ' + job.track);
      if (!terms.every(t => hay.includes(t))) continue;
    }
    rows.push({ job, level, degreeScore: match.score });
  }

  rows.sort((a, b) =>
    b.degreeScore - a.degreeScore ||
    levelRank(b.level) - levelRank(a.level) ||
    Date.parse(b.job.date) - Date.parse(a.job.date));

  const last = Math.max(1, Math.ceil(rows.length / size));
  const page = Math.min(last, Math.max(1, Math.floor(query.page || 1)));
  return { total: rows.length, page, last, size, results: rows.slice((page - 1) * size, page * size) };
}

// The clock belongs to the engine, not to the page: a component must not read
// the current time while it renders.
export function searchCamvioNow(jobs: MetroJob[], query: CamvioQuery) {
  return searchCamvio(jobs, query, Date.now());
}

export type CamvioCounts = { openings: number; employers: number; studentFit: number; nyc: number; nj: number };

// `asOf` is the moment the feeds were last read. A posting whose deadline has passed
// by then is closed, and counting it would make the headline disagree with the list.
export function camvioCounts(jobs: MetroJob[], asOf?: number): CamvioCounts {
  const employers = new Set(jobs.map(j => j.company));
  const open = asOf === undefined ? jobs : jobs.filter(j => !j.until || !Number.isFinite(Date.parse(j.until)) || Date.parse(j.until) >= asOf);
  return {
    openings: open.length,
    employers: employers.size,
    studentFit: open.filter(j => isEntryLevel(camvioLevel(j))).length,
    nyc: open.filter(j => j.location.includes(', NY')).length,
    nj: open.filter(j => j.location.includes(', NJ')).length,
  };
}

export function camvioAreas(jobs: MetroJob[]): string[] {
  const cities = new Set<string>();
  for (const job of jobs) for (const part of job.location.split(' / ')) cities.add(part.split(',')[0]);
  return [...cities].sort();
}

export function camvioTracks(jobs: MetroJob[]): string[] {
  return [...new Set(jobs.map(j => j.track))].sort();
}
