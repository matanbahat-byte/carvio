# Job Radar: Supabase-native scheduling and execution

Status: PREVIEW. Nothing here sends email or touches production without the owner's separate approval for each rollout gate.

## Why
GitHub's scheduler dropped or delayed every in-window tick of the live sender since the multi-tick cron was added on Dec 6 (observed via the Actions API: zero on-time runs, the rest hours late). A carvio-dev timing probe on Dec 11 showed pg_cron starting jobs within 0.2s of their scheduled minute. This change moves both the trigger and the executor to Supabase so sending no longer depends on GitHub scheduling or a GitHub credential.

## Architecture
- `supabase/functions/radar-live/index.ts`: Edge Function mirroring `scripts/job-radar-live-prod.mjs` (same libs, same batch, same consent gates). Auth: dedicated `RADAR_CRON_SECRET` bearer (min 24 chars, constant-time compare).
- `lib/job-radar-edge.ts`: runtime-agnostic core (auth, mode routing, project pin, probe isolation, error mapping), unit-tested in Node. The Deno shim only wires env + the worker.
- pg_cron calls the function via pg_net with the bearer stored in Vault.

## Modes and isolation
- `health` - the only mode with NO database and NO Gmail. It reports env presence booleans and the probe-user count, never values. Use it to prove deployment and auth wiring before any data exists.
- `dry-run` (default) - isolated probe. Fails closed with `project_not_pinned` unless `RADAR_EXPECTED_PROJECT_REF` is set AND `RADAR_SUPABASE_URL` points at exactly that project host, and with `probe_users_required` unless `RADAR_PROBE_USER_IDS` lists at least one QA-alias test account id. When both hold, it reads only those accounts (server-side filter) and runs the full dispatch pipeline for them: claim, reserve, render, gate, finish as `dry_run_ready`. It never calls Gmail, never writes catalog rows, and never touches real subscribers.
- `watchdog` - per-day delivery verdict derived from durable dispatch rows (aggregate counts only): `missed_trigger` when the window passed with no live rows, `delivery_incomplete` when any live row is `unknown`/`failed`, when a `claimed` row is stuck past the window, or when a due user has no resolved row after the window; `trigger_ran` only when every due user reached a resolved state (or the window is still open). Requires the project pin.
- `live` - additionally refused unless the owner sets `RADAR_LIVE_ENABLED=yes-send-real-email` in the function's secrets.

The pin protects against misconfiguration (unpinned env, cross-project URL or JWT credential), verified in tests including lookalike hosts and malformed JWTs. Credential substantiation: a legacy service_role key is a JWT whose `ref` claim must equal the pin (`credential_project_mismatch` otherwise; malformed JWTs fail closed). New-style opaque keys carry no readable ref: the URL host pin is the check and any mismatch aborts the run on API auth errors before data is touched. The pin does NOT protect against someone deliberately configuring the production ref with production credentials - that boundary is management access control (who can set function secrets), a separate unverified gate below, not a code property.

## Send semantics (implemented, from the dispatch/store code)
- No duplicates: one dispatch row per (user, slot_date, mode), claimed atomically (`claim_radar_dispatch`). Re-ticks, partial runs, concurrent invocations and overlap with the old GitHub cron all skip as `duplicate_or_revoked`.
- Ambiguous send: if Gmail acceptance is uncertain (send started, then any failure, or provider accepted and the DB write failed), the row is finished as `unknown` with code `delivery_requires_reconciliation`. An `unknown` row is never resent. There is no blind retry anywhere in the pipeline.
- Concurrency: claim, reserve (`reserve_radar_jobs`) and the durable send gate (`gate_radar_dispatch`) are RPCs under database constraints/row locks; the second of two concurrent runners loses the claim and skips.
- Failure stop rules: fatal codes (wrong sender, OAuth, identity, unsubscribe, live_disabled) stop the run immediately; any 3 consecutive failed/unknown/blocked outcomes stop the run (`consecutive_failures`); sends are capped (default 25, hard max 100) and throttled (default 3s, min 1s).
- Abort behavior: each user's row is finished (sent/unknown/skipped/failed) before the next user starts, so a wall-clock kill loses at most the in-flight user, whose row stays claimed/unknown and is never resent. The next tick resumes with unclaimed users.
- Wall-clock guardrail: the budget (`RADAR_MAX_RUN_MS`, default 120s, min 5s) starts at run start, covers preference enumeration (its queries abort on the remaining budget), and the runner stops accepting new users when it is exhausted (`time_budget_reached`). An in-flight single-user dispatch is NOT aborted mid-send (that would create an ambiguous send); it is bounded by per-call timeouts (DB 10s, Gmail token/verify 10s, send 15s) and finishes sent/unknown, never resent. Worst-case overrun beyond the budget is one user's bounded call chain. The dev milestone records real per-run wall clock from `net._http_response` and tightens caps before the live gate.

## Hosting limits (documented)
- Supabase Edge Functions: 150s wall clock (free) / 400s (pro), 256MB. Worst-case capped batch (25 sends x 3s throttle + send latency, plus a few seconds of enumeration) fits in 150s with headroom; `RADAR_MAX_SENDS_PER_RUN` can lower the cap. Per-minute re-ticks absorb partial runs.
- pg_cron schedules are UTC: winter window ticks `3,33 6,7,8 * * *` cover 09:03-10:33 Jerusalem in winter and summer; the slot check in the code enforces the real 09:00-10:29 window regardless.

## Failure alerting
- Implemented: every call lands in `net._http_response` (status + outcome JSON) and `cron.job_run_details`. A 10:40 Jerusalem `?mode=watchdog` job returns `missed_trigger` when users were due and no live dispatch row exists; the daily pilot report reads this.
- Implemented (code-only hook): INDEPENDENT alerting via a dead-man's switch, with two separate verdicts. Per-tick liveness: each send run pings `RADAR_HEARTBEAT_URL` when it resolves cleanly and `/fail` when any delivery failed or went ambiguous (send-cap and wall-clock budget stops with clean outcomes are deferrals, not failures). Per-day completion: the watchdog pings ok only when every due user reached a resolved state; an unresolved `unknown`, a stuck claim, or a due user with no row after the window pings `/fail` - a later successful tick does NOT erase an unresolved unknown, only reconciliation of the row does. The verdict is derived from durable dispatch rows, so it survives retries and restarts. The ping has a 5s timeout and can never break the run. The monitor account and URL are a separate owner decision - nothing here authorizes that setup. Until it exists, the GitHub-Actions read-only status check (as run on Dec 12) remains the independent observer.

## Packaging for dashboard deployment (no CLI token required)
- `scripts/build-radar-live-bundle.mjs` bundles the reviewed `supabase/functions/radar-live` sources (incl. lib/ imports and @supabase/supabase-js) into ONE self-contained ESM file with pinned esbuild 0.25.0. Reproducible: two clean builds produce identical sha256.
- Verified locally (deno 2.9.9 boot of the exact bundle, only RADAR_CRON_SECRET set): no-auth 401; health 200 with `projectPinned:false`; dry-run/watchdog 403 `project_not_pinned`; live 403 `live_switches_off`. This proves the bundled artifact preserves the reviewed fail-closed behavior; it is NOT hosted-compatibility or send proof.
- Supabase documented limits: 5MB bundled server-side (Dashboard/Management API), 20MB via CLI. The bundle is ~944KB, inside the dashboard limit.
- Deployment then needs no org access token: the operator pastes the exact bundle (sha256 published in the PR) into the Dashboard function editor - deploy/delete authority is still only proven by actually deploying (G0a/G0b).

## Dev milestone (no sends, no production; requires verified dev access)
0. ISOLATED HEALTH-ONLY CHECKPOINT: deploy with ONLY `RADAR_CRON_SECRET` set (no DB credentials, no pin, no Gmail, no live switch). Every data mode then fails closed by construction (`project_not_pinned`); only `?mode=health` answers 200. Verify exactly that: health 200 with `projectPinned:false`, dry-run/watchdog/live 403, no bearer 401. No reachable data mode exists in this configuration. Before even this, a separate dependency-free health-only probe (`probes/radar-health-probe.ts`, see `docs/job-radar-health-probe.md`) proves the hosting path itself; it is staged, not deployed, and is never part of this function.
1. Deploy the function to carvio-dev only. Set ONLY: `RADAR_SUPABASE_URL`, `RADAR_SUPABASE_SERVICE_ROLE_KEY` (dev), `RADAR_EXPECTED_PROJECT_REF` (dev project ref), `RADAR_PROBE_USER_IDS` (QA-alias test account ids), `RADAR_PROBE_EMAIL_PREFIX` (`carvio.team+qa`) and a dedicated `RADAR_CRON_SECRET` in Vault. Do NOT set Gmail secrets or `RADAR_LIVE_ENABLED`.
2. Prove in order: (a) `?mode=health` returns 200 with `projectPinned:true` before any data exists; (b) a call with the pin removed or pointing at another project returns `project_not_pinned`; (c) a dry-run call with no probe users returns `probe_users_required`.
3. Schedule `radar-live-dryrun` on `*/5 * * * *` calling `?mode=dry-run` with the bearer; also `radar-live-watchdog` at `40 8 * * *`.
4. Expect: `net._http_response` 200 rows with `dry_run_ready`/skip outcomes and `sent:0`; dry-run claims visible ONLY for probe accounts in dev `job_radar_dispatches`; unauthorized calls return 401. Record real per-run wall clock from `net._http_response`; if p95 approaches the budget, lower `RADAR_MAX_SENDS_PER_RUN`/`RADAR_MAX_RUN_MS` before the live gate.
5. Cleanup: `select cron.unschedule('radar-live-dryrun');` (and watchdog job) when evidence is collected.

Fixture independence: higher-order dispatch semantics (claim dedupe, unknown-never-resend, failure stop rules, time budget, probe-prefix refusal) are proven in Node against synthetic fake stores only - no shared dev/prod user state is involved. `tests/job-radar-edge-e2e.test.mjs` runs full synthetic end-to-end automatic runs through the REAL path (edge handler -> `lib/job-radar-edge-run.ts` composition -> real worker + real dispatch store over a fake supabase client, real runner): eligible/revoked/unmatched outcomes, duplicate ticks never re-delivering, ambiguous sends never retried with the heartbeat marking the run failed, wall-clock budget cutoff deferring unclaimed users to the next tick, and watchdog missed-trigger -> `/fail` vs observed trigger -> ok. The dev dry-run probe touches only dedicated QA-alias accounts named in `RADAR_PROBE_USER_IDS` AND matching `RADAR_PROBE_EMAIL_PREFIX` (server-side email check in the dispatch path), never real subscribers. Watchdog mode returns aggregate counts only (no per-user data) and requires the project pin.

## Rollout gates for production (each needs Matan's explicit approval)
1. Dev health + isolation + dry-run evidence above.
2. Live proof limited to QA-alias accounts: owner adds the Gmail secrets and `RADAR_LIVE_ENABLED` to the function, one live tick, sends to carvio.team+qa* only, provider IDs logged in dispatches.
3. Enable the prod pg_cron live schedule (prod pin, prod probe list unset/irrelevant for live); demote the GitHub cron to passive fallback (the workflow_dispatch manual path stays documented).

## Rollback
`select cron.unschedule('<job>');` per job. Deleting the function's secrets or the pin also fails every mode closed. Manual workflow_dispatch remains available. Unique dispatch rows make switching executors mid-day safe.
