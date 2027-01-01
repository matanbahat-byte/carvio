// The CAMVIO chapter of the admin report (brief §13). It is a pure model over
// stored events: give it rows and it returns the funnel and the splits. Nothing
// here reads a person, and anything the events do not carry stays Unknown
// instead of being estimated.
import { CAMVIO_EVENTS, isCamvioEvent, type CamvioEvent } from './camvio-analytics.ts';

export type CamvioEventRow = { name: string; props?: Record<string, unknown>; ts?: string };
export type Split = { label: string; visitors: number; events: number };
export type CamvioChapter = {
  empty: boolean;
  events: number;
  visitors: number;
  funnel: { event: CamvioEvent; label: string; count: number }[];
  splits: { university: Split[]; degree: Split[]; device: Split[]; source: Split[] };
  newVsReturning: { fresh: number; returning: number; unknown: number };
};

const LABELS: Record<CamvioEvent, string> = {
  camvio_landing_view: 'Landing view',
  camvio_university_view: 'University view',
  camvio_search_started: 'Search started',
  camvio_search_completed: 'Search completed',
  camvio_zero_results: 'Zero results',
  camvio_job_opened: 'Job opened',
  camvio_apply_clicked: 'Apply clicked',
  camvio_job_saved: 'Job saved',
  camvio_signup_started: 'Signup started',
  camvio_signup_completed: 'Signup completed',
  camvio_alert_created: 'Alert created',
  camvio_email_sent: 'Email sent',
  camvio_email_clicked: 'Email clicked',
  camvio_return_visit: 'Return visit',
};

const label = (value: unknown) => (typeof value === 'string' && value.trim() ? value.trim() : 'Unknown');

function split(rows: CamvioEventRow[], key: string): Split[] {
  const map = new Map<string, { visitors: Set<string>; events: number }>();
  for (const row of rows) {
    const bucket = label(row.props?.[key]);
    const entry = map.get(bucket) ?? { visitors: new Set<string>(), events: 0 };
    entry.events += 1;
    const visitor = row.props?.visitor;
    if (typeof visitor === 'string' && visitor) entry.visitors.add(visitor);
    map.set(bucket, entry);
  }
  return [...map.entries()]
    .map(([bucket, entry]) => ({ label: bucket, visitors: entry.visitors.size, events: entry.events }))
    .sort((a, b) => b.visitors - a.visitors || b.events - a.events || a.label.localeCompare(b.label));
}

export function camvioChapter(rows: CamvioEventRow[]): CamvioChapter {
  const known = rows.filter((row) => isCamvioEvent(row.name));
  const counts = new Map<string, number>();
  const visitors = new Set<string>();
  const fresh = new Set<string>();
  const returning = new Set<string>();
  let withoutVisitor = 0;
  for (const row of known) {
    counts.set(row.name, (counts.get(row.name) ?? 0) + 1);
    const visitor = row.props?.visitor;
    if (typeof visitor === 'string' && visitor) {
      visitors.add(visitor);
      if (row.name === 'camvio_return_visit') returning.add(visitor);
      else fresh.add(visitor);
    } else {
      // An event with no visitor id is counted as Unknown, never guessed into a group.
      withoutVisitor += 1;
    }
  }
  return {
    empty: known.length === 0,
    events: known.length,
    visitors: visitors.size,
    funnel: CAMVIO_EVENTS.map((event) => ({ event, label: LABELS[event], count: counts.get(event) ?? 0 })),
    splits: {
      university: split(known, 'university'),
      degree: split(known, 'degree'),
      device: split(known, 'device'),
      source: split(known, 'source'),
    },
    // A visitor who came back is returning for this window; the rest are new.
    newVsReturning: { fresh: [...visitors].filter((id) => !returning.has(id)).length, returning: returning.size, unknown: withoutVisitor },
  };
}
