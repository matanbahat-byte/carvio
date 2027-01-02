// The daily alert job, as a pure function with its inputs injected: the tag and
// consent records, the inventory, and one transport. Nothing here opens a
// connection, so the whole job can be tested and dry-run without sending anything.
import type { AlertConsent, ProductTag } from './camvio-account.ts';
import { alertEligible } from './camvio-account.ts';
import type { CamvioQuery } from './camvio-search.ts';
import type { MetroJob } from './nyc-market.ts';
import { buildRadarDigest } from './camvio-radar.ts';
import { sendCamvioMail, type SendResult } from './camvio-mail.ts';

export type AlertWatch = {
  userId: string;
  watchId: string;
  label: string;
  email: string;
  query: CamvioQuery;
  since: string;
  sentUrls: string[];
};

export type AlertRunDeps = {
  tags: ProductTag[];
  consents: AlertConsent[];
  jobs: MetroJob[];
  env: Record<string, string | undefined>;
  now: number;
  unsubscribeBase: string;
  transport: Parameters<typeof sendCamvioMail>[2];
};

export type AlertRunSummary = {
  considered: number;
  skippedNoTag: number;
  skippedNoConsent: number;
  skippedEmpty: number;
  skippedDuplicateUser: number;
  sent: number;
  failed: number;
  results: { watchId: string; userId: string; outcome: string; reason: string; items?: number }[];
};

export function alertBody(label: string, items: { title: string; company: string; location: string; url: string; date: string }[], unsubscribeUrl: string) {
  const lines = items.map((item) => `- ${item.title} at ${item.company} (${item.location}), posted ${item.date}\n  ${item.url}`);
  return [
    `${label}: ${items.length === 1 ? 'one new role' : `${items.length} new roles`} since your last alert.`,
    '',
    ...lines,
    '',
    'You asked CAMVIO to email you when new roles match your search. At most one email a day.',
    `Stop these alerts: ${unsubscribeUrl}`,
  ].join('\n');
}

// One alert per person per run: a student with three saved searches gets the best
// one, not three emails in the same minute.
export async function runCamvioAlerts(watches: AlertWatch[], deps: AlertRunDeps): Promise<AlertRunSummary> {
  const summary: AlertRunSummary = { considered: watches.length, skippedNoTag: 0, skippedNoConsent: 0, skippedEmpty: 0, skippedDuplicateUser: 0, sent: 0, failed: 0, results: [] };
  const seen = new Set<string>();
  for (const watch of watches) {
    const gate = alertEligible(deps.tags, deps.consents, watch.userId);
    if (!gate.eligible) {
      if (gate.reason === 'no CAMVIO tag') summary.skippedNoTag += 1;
      else summary.skippedNoConsent += 1;
      summary.results.push({ watchId: watch.watchId, userId: watch.userId, outcome: 'skipped', reason: gate.reason });
      continue;
    }
    if (seen.has(watch.userId)) {
      summary.skippedDuplicateUser += 1;
      summary.results.push({ watchId: watch.watchId, userId: watch.userId, outcome: 'skipped', reason: 'already alerted this run' });
      continue;
    }
    const digest = buildRadarDigest({ id: watch.watchId, label: watch.label, query: watch.query, since: watch.since, sentUrls: watch.sentUrls }, deps.jobs, deps.now);
    if (digest.empty) {
      summary.skippedEmpty += 1;
      summary.results.push({ watchId: watch.watchId, userId: watch.userId, outcome: 'skipped', reason: 'nothing new' });
      continue;
    }
    seen.add(watch.userId);
    const unsubscribeUrl = `${deps.unsubscribeBase}?u=${encodeURIComponent(watch.userId)}&w=${encodeURIComponent(watch.watchId)}`;
    const message = {
      to: watch.email,
      subject: digest.subject,
      text: alertBody(watch.label, digest.items, unsubscribeUrl),
      kind: 'alert' as const,
      unsubscribeUrl,
    };
    let result: SendResult;
    try {
      result = await sendCamvioMail(message, deps.env, deps.transport);
    } catch (error) {
      result = { sent: false, reason: error instanceof Error ? error.message : 'transport error' };
    }
    if (result.sent) summary.sent += 1;
    else summary.failed += 1;
    summary.results.push({ watchId: watch.watchId, userId: watch.userId, outcome: result.sent ? 'sent' : 'not sent', reason: result.reason, items: digest.items.length });
  }
  return summary;
}
