/// <reference lib="deno.ns" />
// radar-health-probe: dependency-free, health-only hosting probe for carvio-dev.
// This is NOT the radar-live function and is never deployed together with it.
// Properties by construction: no imports, no external calls, no credentials beyond a
// dedicated probe-only secret, no database, no subscriber data, no data modes.
// Purpose: prove the hosting runtime runs a function, the auth gate works, and this
// exact build is what is deployed - before any real artifact is considered.

// Fixed build identifier: the hosted response must match this string exactly.
// Bump the suffix when this file changes; a mismatch means the deploy did not land.
const BUILD_ID = 'radar-health-probe-2026-12-11T14:00Z-a';

// Dedicated probe-only secret, set by whoever deploys. Never RADAR_CRON_SECRET or any
// real credential: a probe-secret leak grants access to nothing else.
const SECRET = Deno.env.get('PROBE_SECRET') || '';

// Constant-time-ish compare without imports.
function authorized(header: string | null): boolean {
  if (SECRET.length < 24 || !header || !header.startsWith('Bearer ')) return false;
  const token = header.slice(7);
  if (token.length !== SECRET.length) return false;
  let diff = 0;
  for (let i = 0; i < token.length; i++) diff |= token.charCodeAt(i) ^ SECRET.charCodeAt(i);
  return diff === 0;
}

Deno.serve(request => {
  const headers = {'Cache-Control': 'no-store'};
  if (!authorized(request.headers.get('authorization'))) {
    return Response.json({error: 'unauthorized'}, {status: 401, headers});
  }
  return Response.json({probe: 'health-only', build: BUILD_ID, runtime: 'deno', dataModes: 'none'}, {status: 200, headers});
});
