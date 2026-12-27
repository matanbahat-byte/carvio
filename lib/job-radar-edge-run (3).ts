// Runtime-agnostic composition of the radar edge run: enumeration with probe isolation,
// worker/batch wiring and the heartbeat verdict. The Deno shim injects the real Supabase
// client factory and env; tests inject fakes for the same real path.
import type {SupabaseClient} from '@supabase/supabase-js';
import {radarEdgeProbeUsers, type EdgeRunMode, type EdgeRunSummary} from './job-radar-edge.ts';
import {createRadarWorker} from './job-radar-worker.ts';
import {runRadarBatch} from './job-radar-runner.ts';
import {radarDueToday, radarWindowState, radarJerusalemDate} from './job-radar-schedule.ts';
import {classifyRadarRun} from './job-radar-run-outcome.ts';
import {radarLiveOnlyUsers} from './job-radar-live-scope.ts';
import {sendRadarWatchdogAlert} from './job-radar-alert.ts';

export function createEdgeRun(
  makeClient: (url: string, key: string) => SupabaseClient,
  env: (key: string) => string | undefined,
  opts: {now?: () => Date; request?: typeof fetch; approvedBoards?: readonly import('./job-radar-selection.ts').ApprovedRadarBoard[]} = {},
) {
  const nowFn = opts.now ?? (() => new Date());
  return async function run(mode: EdgeRunMode): Promise<EdgeRunSummary> {
    const url = env('RADAR_SUPABASE_URL');
    const key = env('RADAR_SUPABASE_SERVICE_ROLE_KEY');
    if (!url || !key) throw new Error('database_credentials_required');
    const client = makeClient(url, key);
    // Wall-clock budget starts here and covers enumeration; the runner gets what is left.
    const startedAt = nowFn().getTime();
    const budgetMs = Math.max(Number(env('RADAR_MAX_RUN_MS')) || 120000, 5000);
    const remaining = () => Math.max(startedAt + budgetMs - nowFn().getTime(), 1000);
    // Isolation: dry-run reads only the allowlisted probe accounts, server-side.
    const probe = mode === 'dry-run' ? radarEdgeProbeUsers(env) : null;
    // Owner-only live scope: unset means every enabled subscriber; set-but-malformed refuses the run.
    const liveScope = mode === 'live' ? radarLiveOnlyUsers(env) : {users: [] as string[], invalid: false};
    if (liveScope.invalid) throw new Error('live_scope_invalid');
    const scope = liveScope.users.length ? liveScope.users : null;
    const now = nowFn();
    const prefs = [];
    for (let offset = 0; offset < 2000; offset += 100) {
      let query = client
        .from('job_radar_preferences')
        .select('user_id,frequency_per_week')
        .eq('enabled', true)
        .order('user_id')
        .range(offset, offset + 99)
        .abortSignal(AbortSignal.timeout(remaining()));
      if (probe) query = query.in('user_id', probe);
      else if (scope) query = query.in('user_id', scope);
      const r = await query;
      if (r.error) throw new Error('subscription_enumeration_unavailable');
      prefs.push(...r.data);
      if (r.data.length < 100) break;
    }
    const ids = prefs.map(x => x.user_id);
    const dueToday = prefs.filter(x => radarDueToday(now, x.frequency_per_week)).length;
    const windowState = radarWindowState(now);
    if (mode === 'watchdog') {
      // Per-day delivery verdict from durable dispatch rows. This is deliberately separate
      // from per-tick liveness (the run heartbeat): a tick can be alive while the day is
      // incomplete, and a later successful tick must not erase an unresolved unknown.
      const today = radarJerusalemDate(now);
      const d = await client.from('job_radar_dispatches').select('user_id,state').eq('slot_date', today).eq('mode', 'live').abortSignal(AbortSignal.timeout(remaining()));
      if (d.error) throw new Error('dispatch_read_unavailable');
      const rows = d.data;
      const states: Record<string, number> = {};
      for (const x of rows) states[x.state] = (states[x.state] || 0) + 1;
      const dueIds = prefs.filter(x => radarDueToday(now, x.frequency_per_week)).map(x => x.user_id);
      const covered = new Set(rows.map(x => x.user_id));
      const unresolved = dueIds.filter(id => !covered.has(id));
      const badTerminal = rows.filter(x => x.state === 'unknown' || x.state === 'failed').length;
      const stuck = rows.filter(x => x.state === 'claimed').length;
      let outcome: string;
      let ok: boolean;
      if (dueToday === 0) {
        outcome = 'nothing_due_today'; ok = true;
      } else if (windowState === 'before') {
        outcome = 'too_early_to_judge'; ok = true;
      } else if (rows.length === 0) {
        outcome = 'missed_trigger'; ok = false;
      } else if (badTerminal > 0) {
        outcome = 'delivery_incomplete'; ok = false; // unknown/failed rows are never resent; reconciliation required
      } else if (unresolved.length > 0 || stuck > 0) {
        outcome = windowState === 'after' ? 'delivery_incomplete' : 'trigger_ran';
        ok = windowState !== 'after';
      } else {
        outcome = 'trigger_ran'; ok = true; // every due user reached a resolved state today
      }
      const verdict = {mode: 'watchdog' as const, day: today, eligible: ids.length, dueToday, windowState, liveDispatchRows: rows.length, unresolvedDue: unresolved.length, states, outcome, ok};
      if (ok) return verdict;
      // Missed or incomplete day: email the owner once (guarded by radar_alerts). Aggregate counts only.
      const alertTo = (env('RADAR_ALERT_EMAIL') || '').trim();
      const alertCredentials = env('RADAR_GMAIL_CLIENT_ID') && env('RADAR_GMAIL_CLIENT_SECRET') && env('RADAR_GMAIL_REFRESH_TOKEN')
        ? {clientId: env('RADAR_GMAIL_CLIENT_ID')!, clientSecret: env('RADAR_GMAIL_CLIENT_SECRET')!, refreshToken: env('RADAR_GMAIL_REFRESH_TOKEN')!}
        : null;
      const alert = await sendRadarWatchdogAlert(
        client,
        alertCredentials,
        alertTo,
        {day: today, outcome, dueToday, liveDispatchRows: rows.length, unresolvedDue: unresolved.length},
        opts.request ?? fetch,
      );
      return {...verdict, alert};
    }
    const dryRun = mode === 'dry-run';
    const worker = dryRun
      ? createRadarWorker(client, {request: opts.request, probeEmailPrefix: env('RADAR_PROBE_EMAIL_PREFIX'), approvedBoards: opts.approvedBoards, now: opts.now})
      : createRadarWorker(client, {
          credentials: {clientId: env('RADAR_GMAIL_CLIENT_ID')!, clientSecret: env('RADAR_GMAIL_CLIENT_SECRET')!, refreshToken: env('RADAR_GMAIL_REFRESH_TOKEN')!},
          liveEnabled: true,
          postalAddress: env('RADAR_POSTAL_ADDRESS'),
          request: opts.request,
          approvedBoards: opts.approvedBoards,
          now: opts.now,
        });
    const summary = await runRadarBatch({
      userIds: ids,
      dispatch: id => worker.dispatch(id, mode),
      maxSends: Number(env('RADAR_MAX_SENDS_PER_RUN')) || 25,
      throttleMs: Number(env('RADAR_THROTTLE_MS')) || 3000,
      maxRunMs: remaining(),
      now: () => nowFn().getTime(),
    });
    const outcome = classifyRadarRun({eligible: ids.length, dueToday, windowState, summary});
    // ok drives the heartbeat. A run is NOT ok when anything failed or went ambiguous
    // (unknown/failed/blocked outcomes, fatal or consecutive-failure stop): the independent
    // signal must never mark a partially delivered run successful. Cap/budget stops with
    // clean outcomes are the pipeline deferring work to the next tick, not failing.
    const r = summary.results;
    const failed = summary.stopped === 'consecutive_failures' || summary.stopped.startsWith('fatal_') || (r.unknown || 0) + (r.failed || 0) + (r.blocked || 0) > 0;
    return {mode, eligible: ids.length, dueToday, windowState, outcome, ok: !failed, ...summary};
  };
}
