// Supabase Edge Function entry for the Job Radar sender. Mirrors scripts/job-radar-live-prod.mjs,
// replacing the GitHub Actions trigger with an authenticated HTTP call from Supabase pg_cron.
// Dry-run by default; live requires RADAR_LIVE_ENABLED=yes-send-real-email in the function's secrets.
// All data modes fail closed unless RADAR_EXPECTED_PROJECT_REF pins the deployed credentials
// (see lib/job-radar-edge.ts); dry-run additionally touches only RADAR_PROBE_USER_IDS accounts.
import {createClient} from '@supabase/supabase-js';
import {radarEdgeHandle, radarEdgeProbeUsers, type EdgeRunMode} from '../../../lib/job-radar-edge.ts';
import {createRadarWorker} from '../../../lib/job-radar-worker.ts';
import {runRadarBatch} from '../../../lib/job-radar-runner.ts';
import {radarDueToday, radarWindowState, radarJerusalemDate} from '../../../lib/job-radar-schedule.ts';
import {classifyRadarRun} from '../../../lib/job-radar-run-outcome.ts';

const env = (key: string) => Deno.env.get(key);

async function run(mode: EdgeRunMode) {
  const url = env('RADAR_SUPABASE_URL');
  const key = env('RADAR_SUPABASE_SERVICE_ROLE_KEY');
  if (!url || !key) throw new Error('database_credentials_required');
  const client = createClient(url, key, {auth: {persistSession: false, autoRefreshToken: false}});
  // The wall-clock budget covers the whole run, enumeration included; the runner gets what is left.
  const startedAt = Date.now();
  const budgetMs = Math.max(Number(env('RADAR_MAX_RUN_MS')) || 120000, 5000);
  const remaining = () => Math.max(startedAt + budgetMs - Date.now(), 1000);
  // Isolation: dry-run reads only the allowlisted probe accounts, server-side.
  const probe = mode === 'dry-run' ? radarEdgeProbeUsers(env) : null;
  const now = new Date();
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
    const r = await query;
    if (r.error) throw new Error('subscription_enumeration_unavailable');
    prefs.push(...r.data);
    if (r.data.length < 100) break;
  }
  const ids = prefs.map(x => x.user_id);
  const dueToday = prefs.filter(x => radarDueToday(now, x.frequency_per_week)).length;
  const windowState = radarWindowState(now);
  if (mode === 'watchdog') {
    // Read-only: reports whether due users have a live dispatch row today. Sends nothing.
    const today = radarJerusalemDate(now);
    const d = await client.from('job_radar_dispatches').select('state').eq('slot_date', today).eq('mode', 'live').abortSignal(AbortSignal.timeout(10000));
    if (d.error) throw new Error('dispatch_read_unavailable');
    const states: Record<string, number> = {};
    for (const x of d.data) states[x.state] = (states[x.state] || 0) + 1;
    const outcome = dueToday === 0 ? 'nothing_due_today' : windowState === 'before' ? 'too_early_to_judge' : d.data.length > 0 ? 'trigger_ran' : 'missed_trigger';
    return {mode: 'watchdog', day: today, eligible: ids.length, dueToday, windowState, liveDispatchRows: d.data.length, states, outcome, ok: outcome !== 'missed_trigger'};
  }
  const dryRun = mode === 'dry-run';
  const worker = dryRun
    ? createRadarWorker(client, {probeEmailPrefix: env('RADAR_PROBE_EMAIL_PREFIX')})
    : createRadarWorker(client, {
        credentials: {clientId: env('RADAR_GMAIL_CLIENT_ID')!, clientSecret: env('RADAR_GMAIL_CLIENT_SECRET')!, refreshToken: env('RADAR_GMAIL_REFRESH_TOKEN')!},
        liveEnabled: true,
        postalAddress: env('RADAR_POSTAL_ADDRESS'),
      });
  const summary = await runRadarBatch({
    userIds: ids,
    dispatch: id => worker.dispatch(id, mode),
    maxSends: Number(env('RADAR_MAX_SENDS_PER_RUN')) || 25,
    throttleMs: Number(env('RADAR_THROTTLE_MS')) || 3000,
    maxRunMs: remaining(),
  });
  const outcome = classifyRadarRun({eligible: ids.length, dueToday, windowState, summary});
  // ok drives the heartbeat: only systemic failures (fatal stop or consecutive failures) ping /fail.
  // Cap/budget stops and ordinary skips are the pipeline working as designed.
  const failed = summary.stopped === 'consecutive_failures' || summary.stopped.startsWith('fatal_');
  return {mode, eligible: ids.length, dueToday, windowState, outcome, ok: !failed, ...summary};
}

Deno.serve(request => radarEdgeHandle(request, env, run));
