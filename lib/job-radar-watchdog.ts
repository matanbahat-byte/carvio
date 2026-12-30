import {RADAR_LAST_DISPATCH_MIN, RADAR_TIME_ZONE, radarConsentCovers, radarDueToday, radarJerusalemDate, radarWindowState} from './job-radar-schedule.ts';

type Preference = {user_id: string; frequency_per_week: number; consent_version: string; revoked_at: string | null; consented_at?: string | null};

const jerusalemWallClock = (value: Date) => Object.fromEntries(new Intl.DateTimeFormat('en-US',{timeZone:RADAR_TIME_ZONE,year:'numeric',month:'2-digit',day:'2-digit',hour:'2-digit',minute:'2-digit',hourCycle:'h23'}).formatToParts(value).map(part=>[part.type,part.value]));

// A subscriber who consented after the last sender tick did not exist for that morning's send.
// Counting them as due turned a same-day signup into a false "missed delivery": on 29 Dec a signup at
// 10:39 Jerusalem was reported as dueWithoutRow and failed the watchdog. The cutoff is the last tick
// (09:20), not the window close (10:30), because no send happens after 09:20 on that rail.
function consentedBeforeLastDispatch(consentedAt: string | null | undefined, day: string): boolean {
  if (!consentedAt) return true;
  const at = new Date(consentedAt);
  if (!Number.isFinite(at.getTime())) return true;
  const parts = jerusalemWallClock(at) as Record<string,string>;
  const consentDay = `${parts.year}-${parts.month}-${parts.day}`;
  if (consentDay < day) return true;
  if (consentDay > day) return false;
  return Number(parts.hour) * 60 + Number(parts.minute) < RADAR_LAST_DISPATCH_MIN;
}
type Dispatch = {user_id: string; state: string; provider_id: string | null};

// Read-only assessment of the current consented preference cohort and today's live rows.
// This is neither a historical cohort snapshot nor confirmation of inbox delivery.
export function assessRadarWatchdog(now: Date, preferences: Preference[], rows: Dispatch[]) {
  const windowState = radarWindowState(now);
  const day = radarJerusalemDate(now);
  const due = preferences.filter(p => p.revoked_at === null && radarConsentCovers(p.consent_version, p.frequency_per_week) && radarDueToday(now, p.frequency_per_week) && consentedBeforeLastDispatch(p.consented_at, day));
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
  return {mode: 'watchdog', day, eligible: preferences.length,
    dueToday: due.length, windowState, liveDispatchRows: rows.length, dueWithoutRow,
    unresolvedRows, providerAccepted, states, outcome,
    ok: outcome === 'nothing_due_today' || outcome === 'dispatches_resolved'};
}
