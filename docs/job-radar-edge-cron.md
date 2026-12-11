# Job Radar: Supabase-native scheduling and execution

Status: PREVIEW. Nothing here sends email or touches production without the owner's separate approval for each rollout gate.

## Why
GitHub's scheduler dropped or delayed every in-window tick of the live sender since the multi-tick cron was added on Dec 6 (observed via the Actions API: zero on-time runs, the rest hours late). A carvio-dev timing probe on Dec 11 showed pg_cron starting jobs within 0.2s of their scheduled minute. This change moves both the trigger and the executor to Supabase so sending no longer depends on GitHub scheduling or a GitHub credential.

## Architecture
- `supabase/functions/radar-live/index.ts`: Edge Function mirroring `scripts/job-radar-live-prod.mjs` (same libs, same batch, same consent gates). Auth: dedicated `RADAR_CRON_SECRET` bearer (min 24 chars, constant-time compare). Modes: `dry-run` (default), `watchdog` (read-only), `live` (refused unless the owner sets `RADAR_LIVE_ENABLED=yes-send-real-email` in function secrets).
- `lib/job-radar-edge.ts`: runtime-agnostic core (auth, mode routing, error mapping), unit-tested in Node. The Deno shim only wires env + the worker.
- pg_cron calls the function via pg_net with the bearer stored in Vault.

## No duplicates (unchanged guarantees)
- One dispatch row per (user, slot_date, mode), claimed atomically: re-ticks, partial runs and overlap with the old GitHub cron all skip as `duplicate_or_revoked`.
- A run cut short (e.g. wall clock) is resumed by the next per-minute tick; already-claimed users are never resent.

## Failure alerting
- Every call lands in `net._http_response` (status + outcome JSON) and `cron.job_run_details`.
- A 10:40 Jerusalem `?mode=watchdog` job returns `missed_trigger` when users were due and no live dispatch row exists; the daily pilot report reads this.

## Hosting limits (documented)
- Supabase Edge Functions: 150s wall clock (free) / 400s (pro), 256MB. Worst-case capped batch (25 sends x 3s throttle + latency) fits in 150s; per-minute re-ticks absorb partial runs.
- pg_cron schedules are UTC: winter window ticks `3,33 6,7,8 * * *` cover 09:03-10:33 Jerusalem in winter and summer; the slot check in the code enforces the real 09:00-10:29 window regardless.

## Dev milestone (no sends, no production)
1. Deploy the function to carvio-dev only. Set ONLY `RADAR_SUPABASE_URL`, `RADAR_SUPABASE_SERVICE_ROLE_KEY` (dev) and a dedicated `RADAR_CRON_SECRET` in Vault. Do NOT set Gmail secrets or `RADAR_LIVE_ENABLED`.
2. Schedule `radar-live-dryrun` on `*/5 * * * *` calling `?mode=dry-run` with the bearer; also `radar-live-watchdog` at `40 8 * * *`.
3. Expect: `net._http_response` 200 rows with `dry_run_ready`/skip outcomes and `sent:0`; dry-run claims visible in dev `job_radar_dispatches`; unauthorized calls return 401.
4. Cleanup: `select cron.unschedule('radar-live-dryrun');` (and watchdog job) when evidence is collected.

## Rollout gates for production (each needs Matan's explicit approval)
1. Dev dry-run evidence above.
2. Live proof limited to QA-alias accounts: owner adds the Gmail secrets and `RADAR_LIVE_ENABLED` to the function, one live tick, sends to carvio.team+qa* only, provider IDs logged in dispatches.
3. Enable the prod pg_cron live schedule; demote the GitHub cron to passive fallback (the workflow_dispatch manual path stays documented).

## Rollback
`select cron.unschedule('<job>');` per job. Manual workflow_dispatch remains available. Unique dispatch rows make switching executors mid-day safe.
