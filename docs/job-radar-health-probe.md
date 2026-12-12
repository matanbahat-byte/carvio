# Health-only hosting probe (carvio-dev)

Status: STAGED, not deployed. This probe (`probes/radar-health-probe.ts`) is a separate hosting probe, NOT an exact deployment of the radar-live function in this branch. It exists to prove the carvio-dev hosting path end-to-end before any data-capable artifact is considered.

## What the artifact guarantees by construction
- Single self-contained file: zero imports (no npm, no relative libs).
- Zero external calls (no fetch, no database, no Gmail, no subscriber data).
- No data modes at all: the only responses are 401 or a fixed health payload.
- Auth: a dedicated probe-only secret (`PROBE_SECRET`, min 24 chars) - never RADAR_CRON_SECRET or any real credential, so a probe-secret leak grants nothing else.
- Fixed build ID: the 200 response must equal `radar-health-probe-2026-12-11T14:00Z-a`; anything else means the deploy did not land as staged.

## Prerequisites before deployment (each verified empirically at deploy time, none done)
1. Per-function gateway config: decide and verify the function's gateway JWT setting. Acceptance test: a call with no Authorization header returns 401, a call with the probe bearer returns 200 with the exact build ID. Any other behavior (gateway pass-through, 403 from a different layer, redirect) means misconfigured - tear down and stop.
2. Narrowly scoped private authentication: `PROBE_SECRET` is created for this probe only, stored in Vault, set as the function's only secret, and deleted at cleanup. It is never reused for any data-capable function.
3. Management access: the deployer must have verified carvio-dev function deploy/delete permission (the Dec 11 dashboard preflight found an unsaved single-file editor only - deploy/delete permission is NOT established). No deployment until that is verified through main.
4. Exact cleanup verification: after evidence is collected, delete the function and the secret, then verify: the function URL returns the platform's not-found response, `PROBE_SECRET` no longer exists, no cron job references the function, and `net._http_response` shows only the expected test calls.

## Local evidence (this tree, deno 2.9.9)
Booted the exact file locally with only `PROBE_SECRET` set:
- no Authorization header -> 401 {"error":"unauthorized"}
- valid bearer -> 200 {"probe":"health-only","build":"radar-health-probe-2026-12-11T14:00Z-a","runtime":"deno","dataModes":"none"}
- wrong bearer -> 401
- static check: the file contains no import statements and no fetch usage.

## Rollout order this enables
G0a deploy this probe (per prerequisites) -> G0b radar-live health-only config (only RADAR_CRON_SECRET, all data modes fail closed) -> G1 dev pin+probe dry-run -> G2 QA-alias live proof -> G3 prod schedule. Each gate needs Matan's explicit approval; none is done.
