# Job Radar trigger via Supabase Cron (dry-run only)

Status: PREVIEW ONLY. Nothing here sends email, writes data or touches production. The GitHub cron stays the only live trigger.

## Why
GitHub cron missed the 09:00-10:29 Jerusalem window on Dec 5, 6 and 7. Vercel Hobby cron is once per day with up to 59 minutes of slack and no retry. Supabase Cron (pg_cron) is per-minute and keeps run history.

## What this change adds
- `GET|POST /api/radar-cron`: needs `Authorization: Bearer $RADAR_CRON_SECRET` (min 24 chars, constant-time compare). Returns `{mode:'dry-run',day,windowState,outcome,sent:0}`. It reads no user data and has no database access. `?mode=live` returns 501 `live_not_enabled`. Without the secret set, every call is 401.
- Live sending is NOT wired to this route. It needs a separate reviewed change and approval.

## Trigger test (separate from endpoint test)
1. Endpoint: unit tests (`tests/job-radar-cron.test.mjs`) plus a direct authorized and unauthorized request to the preview URL.
2. Trigger: on carvio-dev only, store the URL and secret in Vault and schedule a pg_cron job calling the endpoint via pg_net. Check `cron.job_run_details` (job ran) and `net._http_response` (status 200, outcome in body).

```sql
-- carvio-dev only. Secret value comes from Vault, never from this file.
select vault.create_secret('<preview-url>', 'radar_cron_url');
select vault.create_secret('<secret>', 'radar_cron_secret');
select cron.schedule('radar-cron-dryrun', '*/5 * * * *', $$
  select net.http_get(
    url := (select decrypted_secret from vault.decrypted_secrets where name='radar_cron_url') || '/api/radar-cron',
    headers := jsonb_build_object('Authorization','Bearer ' || (select decrypted_secret from vault.decrypted_secrets where name='radar_cron_secret')));
$$);
```
Note: the bearer token waits in `net.http_request_queue` while a request is pending (Supabase docs), so use a dedicated secret that only gates this dry-run probe.

## Production plan (not done, needs approval)
pg_cron at winter/summer UTC pairs (`0,15,30,45 6,7 * * *`) calls a live route in the window; the unique dispatch row (user, day, mode) keeps retries safe; a ~10:40 job records a missed-trigger row when users were due and no live dispatch exists.

Test note (Dec 7): preview env RADAR_CRON_SECRET and an automation bypass secret are set for branch matanbahat-byte-patch-18 only. Values are not stored in the repo.
