// Job Radar for CAMVIO, dry run only. It builds exactly the digest that would go
// out and then refuses to send it: a real send needs CAMVIO_RADAR_LIVE plus a
// launch reference the user gave, and this build has neither.
import { searchCamvio, type CamvioQuery } from './camvio-search.ts';
import type { MetroJob } from './nyc-market.ts';

export type RadarWatch = {
  id: string;
  label: string;
  query: CamvioQuery;
  // Only postings dated on or after this day are new to the watcher.
  since: string;
  // Postings already delivered, so a digest never repeats one.
  sentUrls?: string[];
};

export type RadarItem = { title: string; company: string; location: string; url: string; date: string; level: string };

export type RadarDigest = {
  watchId: string;
  label: string;
  subject: string;
  items: RadarItem[];
  total: number;
  empty: boolean;
};

export const RADAR_MAX_ITEMS = 12;

const day = (value: string) => value.slice(0, 10);

export function buildRadarDigest(watch: RadarWatch, jobs: MetroJob[], now: number): RadarDigest {
  const rows = searchCamvio(jobs, { ...watch.query, page: 1, size: 50 }, now).results;
  const sent = new Set((watch.sentUrls ?? []).map((url) => url.trim().toLowerCase()));
  const fresh = rows
    .filter(({ job }) => day(job.date) >= day(watch.since))
    .filter(({ job }) => !sent.has(job.url.trim().toLowerCase()))
    .sort((a, b) => Date.parse(b.job.date) - Date.parse(a.job.date));
  const items = fresh.slice(0, RADAR_MAX_ITEMS).map(({ job, level }) => ({
    title: job.title, company: job.company, location: job.location, url: job.url, date: day(job.date), level,
  }));
  return {
    watchId: watch.id,
    label: watch.label,
    subject: fresh.length === 1 ? '1 new student role matches your radar' : `${fresh.length} new student roles match your radar`,
    items,
    total: fresh.length,
    empty: fresh.length === 0,
  };
}

export type RadarPlan = {
  mode: 'dry-run';
  digests: RadarDigest[];
  // Counted, never called: the plan says how many emails a live run would send.
  wouldSend: number;
  skippedEmpty: number;
};

export function planRadarRun(watches: RadarWatch[], jobs: MetroJob[], now: number): RadarPlan {
  const digests = watches.map((watch) => buildRadarDigest(watch, jobs, now));
  const filled = digests.filter((digest) => !digest.empty);
  return { mode: 'dry-run', digests: filled, wouldSend: filled.length, skippedEmpty: digests.length - filled.length };
}

export function radarSendAllowed(env: Record<string, string | undefined>): { allowed: boolean; reason: string } {
  if (env.CAMVIO_RADAR_LIVE !== 'true') return { allowed: false, reason: 'live sending is off' };
  if (!env.CAMVIO_RADAR_APPROVAL) return { allowed: false, reason: 'no launch approval reference' };
  return { allowed: true, reason: 'approved' };
}

// The only delivery door in the codebase, and it stays shut in this build. A
// dry run never reaches it; a live run needs radarSendAllowed to pass first.
export function deliverRadar(digest: RadarDigest, env: Record<string, string | undefined>): { sent: boolean; reason: string } {
  const gate = radarSendAllowed(env);
  if (!gate.allowed) return { sent: false, reason: gate.reason };
  if (digest.empty) return { sent: false, reason: 'nothing to send' };
  throw new Error('No CAMVIO mail transport is configured; this build is dry-run only.');
}
