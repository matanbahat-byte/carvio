// Runtime-agnostic core for the Supabase Edge Function radar sender trigger.
// The Deno shim (supabase/functions/radar-live/index.ts) wires env and the real worker;
// this core owns auth, mode routing and error mapping so they stay unit-testable in Node.
import {timingSafeEqual} from 'node:crypto';
import {Buffer} from 'node:buffer';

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

export async function radarEdgeHandle(request: Request, env: (key: string) => string | undefined, run: EdgeRun): Promise<Response> {
  if (!radarEdgeAuthorized(request.headers.get('authorization'), env('RADAR_CRON_SECRET'))) {
    return Response.json({error: 'unauthorized'}, {status: 401, headers});
  }
  const mode = new URL(request.url).searchParams.get('mode') || 'dry-run';
  if (mode !== 'dry-run' && mode !== 'live' && mode !== 'watchdog') {
    return Response.json({error: 'invalid_mode', sent: 0}, {status: 400, headers});
  }
  // Live sending stays OFF unless the owner sets this exact switch in the function's secrets.
  if (mode === 'live' && env('RADAR_LIVE_ENABLED') !== 'yes-send-real-email') {
    return Response.json({error: 'live_switches_off', sent: 0}, {status: 403, headers});
  }
  try {
    const summary = await run(mode);
    return Response.json(summary, {status: 200, headers});
  } catch (error) {
    // Never leak internals: the run summary carries no recipient, account, subject, body or token.
    const code = error instanceof Error ? error.message : 'run_failed';
    return Response.json({error: code.replace(/[^a-z0-9_:-]/g, '').slice(0, 60) || 'run_failed'}, {status: 500, headers});
  }
}
