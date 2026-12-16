import {radarConsentCovers, radarDueToday, radarJerusalemDate, radarWindowState} from './job-radar-schedule.ts';

type Preference = {user_id: string; frequency_per_week: number; consent_version: string; revoked_at: string | null};
type Dispatch = {user_id: string; state: string; provider_id: string | null};

// Read-only assessment of the current consented preference cohort and today's live rows.
// This is neither a historical cohort snapshot nor confirmation of inbox delivery.
export function assessRadarWatchdog(now: Date, preferences: Preference[], rows: Dispatch[]) {
  const windowState = radarWindowState(now);
  const due = preferences.filter(p => p.revoked_at === null && radarConsentCovers(p.consent_version, p.frequency_per_week) && radarDueToday(now, p.frequency_per_week));
  const byUser = new Map(rows.map(row => [row.user_id, row]));
  const states: Record<string, number> = Object.create(null);
  let providerAccepted = 0;
  let unresolvedRows = 0;
  for (const row of rows) {
    states[row.state] = (states[row.state] || 0) + 1;
    if (row.state === 'sent' && row.provider_id?.trim()) providerAccepted++;
    else if (row.state !== 'skipped' && row.state !== 'cancelled') unresolvedRows++;
  }
  const dueWithoutRow = due.filter(p => !byUser.has(p.user_id)).length;
  const outcome = windowState !== 'after' ? 'watchdog_ran_before_window_closed'
    : due.length > 0 && rows.length === 0 ? 'missed_trigger'
    : unresolvedRows > 0 || dueWithoutRow > 0 ? 'delivery_incomplete'
    : due.length === 0 ? 'nothing_due_today'
    : providerAccepted === 0 ? 'no_provider_acceptance'
    : 'dispatches_resolved';
  return {mode: 'watchdog', day: radarJerusalemDate(now), eligible: preferences.length,
    dueToday: due.length, windowState, liveDispatchRows: rows.length, dueWithoutRow,
    unresolvedRows, providerAccepted, states, outcome,
    ok: outcome === 'nothing_due_today' || outcome === 'dispatches_resolved'};
}
