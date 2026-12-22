import {radarConsentCovers, radarDueToday, radarJerusalemDate, radarWindowState} from './job-radar-schedule.ts';

type Preference = {user_id: string; frequency_per_week: number; consent_version: string; revoked_at: string | null; consented_at?: string};
type Dispatch = {user_id: string; state: string; provider_id: string | null; reason?:string|null};

// Read-only assessment of the current consented preference cohort and today's live rows.
// This is neither a historical cohort snapshot nor confirmation of inbox delivery.
export function assessRadarWatchdog(now: Date, preferences: Preference[], rows: Dispatch[], manual: Dispatch[] = []) {
  const windowState = radarWindowState(now);
  const day = radarJerusalemDate(now);
  const onCadence = preferences.filter(p => p.revoked_at === null && radarConsentCovers(p.consent_version, p.frequency_per_week) && radarDueToday(now, p.frequency_per_week));
  const due = onCadence.filter(p => {const consent=p.consented_at&&new Date(p.consented_at);return !consent || !Number.isFinite(consent.getTime()) || radarJerusalemDate(consent)!==day || radarWindowState(consent)!=='after';});
  const eligibleIds=new Set(due.map(p=>p.user_id));
  const byUser = new Map(rows.filter(r=>eligibleIds.has(r.user_id)).map(row => [row.user_id, row]));
  const manualIds=new Set(manual.filter(r=>eligibleIds.has(r.user_id)&&r.state==='sent'&&r.provider_id?.trim()).map(row=>row.user_id));
  const states: Record<string, number> = Object.create(null);
  let providerAccepted = 0;
  let unresolvedRows = 0;
  for (const row of rows) {
    states[row.state] = (states[row.state] || 0) + 1;
    if (row.state === 'sent' && row.provider_id?.trim()) {if(eligibleIds.has(row.user_id))providerAccepted++;}
    else if (row.state !== 'skipped' && row.state !== 'cancelled') unresolvedRows++;
  }
  const dueWithoutRow = due.filter(p => !byUser.has(p.user_id)&&!manualIds.has(p.user_id)).length;
  const explainedNoMatch=due.length>0 && due.every(p=>{const x=byUser.get(p.user_id);return x?.state==='skipped'&&['no_new_jobs','no_active_relevant_jobs','only_close_matches'].includes(x.reason||'');});
  const manualAccepted = [...manualIds].filter(id=>byUser.get(id)?.state!=='sent').length;
  const outcome = windowState !== 'after' ? 'watchdog_ran_before_window_closed'
    : due.length > 0 && rows.length === 0 && manualIds.size === 0 ? 'missed_trigger'
    : unresolvedRows > 0 || dueWithoutRow > 0 ? 'delivery_incomplete'
    : due.length === 0 ? 'nothing_due_today'
    : providerAccepted + manualAccepted === 0 ? (explainedNoMatch ? 'explained_zero_no_matches' : 'no_provider_acceptance')
    : 'dispatches_resolved';
  return {mode: 'watchdog', day: radarJerusalemDate(now), eligible: preferences.length,
    dueToday: due.length, postCutoffEnrollments:onCadence.length-due.length, windowState, liveDispatchRows: rows.length, dueWithoutRow,
    unresolvedRows, providerAccepted, manualAccepted, states, outcome,
    ok: outcome === 'nothing_due_today' || outcome === 'dispatches_resolved' || outcome === 'explained_zero_no_matches'};
}
