// Trigger endpoint for an external scheduler (Supabase pg_cron). In this change it is a DRY-RUN PROBE only:
// it checks the shared secret, reports the Jerusalem send-window state and sends nothing, writes nothing, reads no user data.
// Live sending is deliberately not wired here; it needs its own reviewed change and Matan's approval.
import {timingSafeEqual} from 'node:crypto';
import {radarWindowState,radarJerusalemDate} from './job-radar-schedule.ts';
export function radarCronAuthorized(header: string | null, secret: string | undefined): boolean {
  if (!secret || secret.length < 24 || !header) return false;
  const m = /^Bearer (.+)$/.exec(header);
  if (!m) return false;
  const a = Buffer.from(m[1]), b = Buffer.from(secret);
  return a.length === b.length && timingSafeEqual(a, b);
}
export function radarCronProbe(now: Date, mode: string | null) {
  if (mode !== null && mode !== 'dry-run') return {status: 501, body: {error: 'live_not_enabled', sent: 0}};
  const windowState = radarWindowState(now);
  // pg_cron reads this body from net._http_response; "in" means a live run would be allowed to act right now.
  return {status: 200, body: {mode: 'dry-run', day: radarJerusalemDate(now), windowState, outcome: windowState === 'in' ? 'would_run' : windowState === 'before' ? 'too_early' : 'window_closed', sent: 0}};
}
