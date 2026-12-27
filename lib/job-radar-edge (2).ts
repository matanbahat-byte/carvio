// Runtime-agnostic core for the Supabase Edge Function radar sender trigger.
// The Deno shim (supabase/functions/radar-live/index.ts) wires env and the real worker;
// this core owns auth, mode routing, fail-closed project pinning, probe isolation and
// error mapping so they stay unit-testable in Node.
import {timingSafeEqual} from 'node:crypto';
import {Buffer} from 'node:buffer';
import {radarLiveOnlyUsers} from './job-radar-live-scope.ts';

export type EdgeRunMode = 'dry-run' | 'live' | 'watchdog';
export type EdgeRunSummary = Record<string, unknown>;
export type EdgeRun = (mode: EdgeRunMode) => Promise<EdgeRunSummary>;

const headers = {'Cache-Control': 'no-store'};

// Bearer check for the dedicated scheduler secret (min 24 chars, constant-time compare).
export function radarEdgeAuthorized(header: string | null, secret: string | undefined): boolean {
  if (!secret || secret.length < 24 || !header || !header.startsWith('Bearer ')) return false;
  const token = Buffer.from(header.slice(7), 'utf8');
  const expected = Buffer.from(secret, 'utf8');
  return token.length === expected.length && timingSafeEqual(token, expected);
}

// Fail-closed project pin: data modes (dry-run/watchdog/live) refuse to run unless the owner
// sets RADAR_EXPECTED_PROJECT_REF AND RADAR_SUPABASE_URL points at exactly that project host.
// A function deployed with no pin, or with credentials for a different project, cannot touch data.
export function radarEdgePinnedProject(env: (key: string) => string | undefined): string | null {
  const expected = env('RADAR_EXPECTED_PROJECT_REF');
  const raw = env('RADAR_SUPABASE_URL');
  if (!expected || !/^[a-z0-9]{8,40}$/.test(expected) || !raw) return null;
  let host = '';
  try {
    host = new URL(raw).hostname;
  } catch {
    return null;
  }
  return host === `${expected}.supabase.co` ? expected : null;
}

// Isolated probe accounts (QA-alias test users only). Dry-run refuses to run without at least
// one, so a dry-run can never read, claim, reserve or finish dispatches for real subscribers.
export function radarEdgeProbeUsers(env: (key: string) => string | undefined): string[] {
  return (env('RADAR_PROBE_USER_IDS') || '')
    .split(',')
    .map(value => value.trim())
    .filter(value => /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(value));
}

// Credential pin: a legacy service_role key is a JWT whose `ref` claim names its project -
// it must equal RADAR_EXPECTED_PROJECT_REF. Malformed JWTs fail closed. New-style opaque keys
// (sb_secret_...) carry no readable ref: the URL host pin above is the check, and any mismatch
// surfaces as API auth errors that abort the run before data is touched.
export function radarEdgeCredentialPinned(env: (key: string) => string | undefined): boolean {
  const key = env('RADAR_SUPABASE_SERVICE_ROLE_KEY');
  const expected = env('RADAR_EXPECTED_PROJECT_REF');
  if (!key || !expected) return false;
  if (!key.includes('.')) return true; // opaque new-style key: URL host pin + API fail-closed
  const parts = key.split('.');
  if (parts.length !== 3) return false;
  try {
    const payload = JSON.parse(Buffer.from(parts[1], 'base64url').toString('utf8')) as {ref?: unknown};
    return typeof payload.ref === 'string' && payload.ref === expected;
  } catch {
    return false;
  }
}

// Independent missed-run alerting hook: when the owner configures RADAR_HEARTBEAT_URL (an
// external dead-man's switch), a successful run pings it and a failed one pings its /fail
// endpoint; a missed run stays silent and the monitor alerts. Code-only: the monitor
// account/setup is a separate owner decision. Failed means the run resolved with ok:false
// (fatal/consecutive-failure stop, or a watchdog missed_trigger), never just an HTTP 200.
async function radarEdgeHeartbeat(env: (key: string) => string | undefined, ok: boolean): Promise<void> {
  const url = env('RADAR_HEARTBEAT_URL');
  if (!url) return;
  try {
    await fetch(ok ? url : url.replace(/\/+$/, '') + '/fail', {signal: AbortSignal.timeout(5000)});
  } catch {
    // Alerting must never break or delay the run beyond its own timeout.
  }
}

export async function radarEdgeHandle(request: Request, env: (key: string) => string | undefined, run: EdgeRun): Promise<Response> {
  if (!radarEdgeAuthorized(request.headers.get('authorization'), env('RADAR_CRON_SECRET'))) {
    return Response.json({error: 'unauthorized'}, {status: 401, headers});
  }
  const mode = new URL(request.url).searchParams.get('mode') || 'dry-run';
  // Health is the only mode with no database and no Gmail: it reports env presence booleans
  // and the probe-user count only, never values, and never calls the run.
  if (mode === 'health') {
    return Response.json(
      {
        mode: 'health',
        runtime: 'deno',
        env: {
          cronSecret: !!env('RADAR_CRON_SECRET'),
          database: !!(env('RADAR_SUPABASE_URL') && env('RADAR_SUPABASE_SERVICE_ROLE_KEY')),
          projectPinned: !!radarEdgePinnedProject(env),
          probeUsers: radarEdgeProbeUsers(env).length,
          liveScope: radarLiveOnlyUsers(env).users.length,
          gmail: !!(env('RADAR_GMAIL_CLIENT_ID') && env('RADAR_GMAIL_CLIENT_SECRET') && env('RADAR_GMAIL_REFRESH_TOKEN')),
          liveSwitch: env('RADAR_LIVE_ENABLED') === 'yes-send-real-email',
        },
      },
      {status: 200, headers},
    );
  }
  if (mode !== 'dry-run' && mode !== 'live' && mode !== 'watchdog') {
    return Response.json({error: 'invalid_mode', sent: 0}, {status: 400, headers});
  }
  // Live sending stays OFF unless the owner sets this exact switch in the function's secrets.
  if (mode === 'live' && env('RADAR_LIVE_ENABLED') !== 'yes-send-real-email') {
    return Response.json({error: 'live_switches_off', sent: 0}, {status: 403, headers});
  }
  // A malformed owner-only live scope refuses the run outright: a typo must never widen it to everyone.
  if (mode === 'live' && radarLiveOnlyUsers(env).invalid) {
    return Response.json({error: 'live_scope_invalid', sent: 0}, {status: 403, headers});
  }
  // Every data mode fails closed unless the deployed credentials are pinned to the project
  // the owner named. This is what stops a dev deployment from ever reaching production data.
  if (!radarEdgePinnedProject(env)) {
    return Response.json({error: 'project_not_pinned', sent: 0}, {status: 403, headers});
  }
  if (!radarEdgeCredentialPinned(env)) {
    return Response.json({error: 'credential_project_mismatch', sent: 0}, {status: 403, headers});
  }
  // Dry-run is an isolated probe: it only ever touches the allowlisted QA-alias accounts,
  // and each account's email must match the QA-alias pattern before it is processed.
  if (mode === 'dry-run' && radarEdgeProbeUsers(env).length === 0) {
    return Response.json({error: 'probe_users_required', sent: 0}, {status: 403, headers});
  }
  if (mode === 'dry-run' && !env('RADAR_PROBE_EMAIL_PREFIX')) {
    return Response.json({error: 'probe_domain_required', sent: 0}, {status: 403, headers});
  }
  try {
    const summary = await run(mode);
    // Heartbeat reflects the run's own verdict, not just HTTP success: ok:false pings /fail.
    await radarEdgeHeartbeat(env, (summary as {ok?: unknown}).ok !== false);
    return Response.json(summary, {status: 200, headers});
  } catch (error) {
    // Never leak internals: the run summary carries no recipient, account, subject, body or token.
    const code = error instanceof Error ? error.message : 'run_failed';
    return Response.json({error: code.replace(/[^a-z0-9_:-]/g, '').slice(0, 60) || 'run_failed'}, {status: 500, headers});
  }
}
