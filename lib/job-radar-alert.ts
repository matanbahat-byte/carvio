// Missed-slot alert for the Supabase-native radar sender.
//
// The watchdog derives a per-day verdict from durable dispatch rows. Until now the only signal was
// an external dead-man's switch (RADAR_HEARTBEAT_URL), which needs a monitor account the owner has
// to set up. This sends the same verdict as a plain email to an owner address instead, so a missed
// morning reaches him without any third-party account.
//
// Guarantees:
// - one alert per day, ever: the insert into radar_alerts(day, kind) is the lock, so repeated or
//   concurrent watchdog ticks cannot spam;
// - aggregate counts only, never a recipient, job or message body;
// - alerting can never break or fail the run: every failure is swallowed into the run summary.
import type {SupabaseClient} from '@supabase/supabase-js';
import {createRadarGmailTransport, type GmailCredentials} from './job-radar-gmail.ts';

export const RADAR_ALERT_KIND = 'missed_slot';

export type RadarAlertFacts = {
  day: string;
  outcome: string;
  dueToday: number;
  liveDispatchRows: number;
  unresolvedDue: number;
};

export function radarAlertSubject(facts: RadarAlertFacts): string {
  return `CARVIO Radar: ${facts.outcome} for ${facts.day}`;
}

export function radarAlertText(facts: RadarAlertFacts): string {
  return [
    `The ${facts.day} Job Radar run did not complete.`,
    '',
    `verdict: ${facts.outcome}`,
    `subscribers due: ${facts.dueToday}`,
    `live dispatch rows: ${facts.liveDispatchRows}`,
    `due without a resolved row: ${facts.unresolvedDue}`,
    '',
    'Nothing is resent automatically. Open the JobFlow dispatch rows for the slot to see per-user state.',
    '',
    'This message is sent once per day by the radar watchdog.',
  ].join('\n');
}

// True when this call owns the alert for that day; false when one was already recorded.
export async function claimRadarAlert(client: SupabaseClient, day: string, kind = RADAR_ALERT_KIND): Promise<boolean> {
  const r = await client.from('radar_alerts').insert({day, kind}).select('day');
  if (r.error) {
    // 23505 = unique violation: another tick already claimed today's alert.
    if ((r.error as {code?: string}).code === '23505') return false;
    throw new Error('alert_guard_unavailable');
  }
  return Array.isArray(r.data) && r.data.length === 1;
}

export async function sendRadarWatchdogAlert(
  client: SupabaseClient,
  credentials: GmailCredentials | null,
  to: string,
  facts: RadarAlertFacts,
  request: typeof fetch = fetch,
): Promise<'sent' | 'already_sent' | 'skipped' | 'failed'> {
  if (!to || !credentials) return 'skipped';
  try {
    if (!(await claimRadarAlert(client, facts.day))) return 'already_sent';
  } catch {
    return 'failed';
  }
  try {
    const transport = createRadarGmailTransport(credentials, request);
    await transport.verifySender();
    await transport.send(to, {subject: radarAlertSubject(facts), text: radarAlertText(facts), html: ''}, `alert-${facts.day}-${RADAR_ALERT_KIND}`);
    return 'sent';
  } catch {
    // The claim row stays: a failed alert is not retried the same day, which keeps one send attempt
    // per day rather than a retry loop against Gmail.
    return 'failed';
  }
}
