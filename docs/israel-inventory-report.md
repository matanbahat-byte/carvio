# CARVIO 22:00 inventory report, read-only contract v1

## Main search index

Run daily at 22:00 `Asia/Jerusalem`, in a checkout containing this command, with Node 22.18+ and a **full** Git history. Update `origin/main` in the checkout before the read (`git fetch origin main:refs/remotes/origin/main`; this updates only a local tracking ref, not GitHub). The exact read invocation is:

```bash
node --disable-warning=ExperimentalWarning --disable-warning=MODULE_TYPELESS_PACKAGE_JSON scripts/report-israel-inventory.mjs
```

The data source is GitHub `matanbahat-byte/carvio`, first-parent history of `data/israel-jobs-index.json` plus any guarded verified additions in `lib/israel-jobs-data.ts`. The command reconciles a main snapshot to `GET https://carvio-pi.vercel.app/api/israel-jobs/market` on generation time, raw job and company counts, and every sector count. If it cannot reconcile or more than one different listing set matches, it exits nonzero instead of returning an unverified number. This is aggregate reconciliation, not byte-level deployment proof. Check `observedAt`, `snapshot.generatedAt`, `snapshotAgeHours` and the cache headers `marketCache` before describing freshness; the endpoint can serve a cached response. A newly computed report is not a newly rebuilt index.

The command has no database or write API, secrets or credentials; it makes one production GET and reads local Git. It doesn't write to the working tree or publish a new endpoint. Run it in the existing report job with repository read access only. If the report tool cannot run Node/Git, provide the command's JSON output instead; do not give ChatGPT a database owner token.

| JSON field under `searchInventory` | Meaning |
| --- | --- |
| `observedAt`, `snapshot.{revision,committedAt,generatedAt}`, `snapshotAgeHours`, `marketCache` | UTC source observations, selected Git state and age, with HTTP cache metadata when present. |
| `rawRows`, `distinctIndexIds`, `activeUniqueIndexed` | Committed visible listings; last field dedupes by stable index ID or normalized listing URL across compared states. It strips known tracking parameters, fragments and terminal slashes, but keeps other query parameters. Presence in the index does not prove the employer is still accepting applications. An unlinked cross-board duplicate can remain. |
| `israelIndexed`, `byCountry` | Existing index location rules for IL; no broader foreign inventory is measured. No-IL-evidence rows are a separate bucket, not counted as Israel. |
| `uniqueEmployerLabels`, `bySource`, `bySector` | Employer display names normalized for whitespace/case/Unicode (not a company entity registry), provider, and existing first-match title taxonomy with `other`. Each listing counts in one bucket per dimension. |
| `hour24.{requestedFrom,requestedTo,cutoffSnapshot,thruSnapshot,added,removed,net}` | As-of set difference: latest Git state at or before the 24-hour cutoff vs the reconciled current snapshot; `null` without a valid cutoff. Read the snapshot timestamps too. This does not count each transition inside the window, prove deployment at the cutoff, or establish employer closure. |
| `sincePrecedingSnapshot` | Set difference vs the immediately preceding distinct listing snapshot. Its actual time span can be longer or shorter than 24 hours. |
| `exactEvents24h.{added,removed,closedByEmployer,net}` | `null`: no timestamped production appearance, disappearance or employer closure log is available through this source. Do not substitute index timestamps, `firstSeenAt`, or `closedSincePrevious`. |
| `growth` | Baseline is the production-reconciled snapshot present at the Dec 16 11:45:51 Israel sprint opening (2,003 Israel-indexed listings). Reports net Israel-indexed rows vs this baseline, not independent open-status verification. Target +1,000; intermediate targets cumulative +300/+700/+1,000. |

## Job Radar: separate cache, not search coverage

The search command intentionally returns `jobRadar.activeUnexpiredCacheRows: null`. In production **JobFlow**, run this separate query through existing authorized read-only access to `public.job_radar_listings`. The migration already grants only listing reads to app roles and applies RLS for active, unexpired rows. Do not use `job_radar_preferences`, dispatch logs or user data for this inventory read.

```sql
BEGIN TRANSACTION READ ONLY;
SELECT
  now() AS observed_at,
  count(*) AS active_unexpired_cache_rows
FROM public.job_radar_listings
WHERE is_active AND expires_at > now();
COMMIT;
```

Use a verified JobFlow connection instead of a development or preview database. `0` is a result only when the query actually returned zero. Report `unverified` if the query wasn't run; do not add Radar cache rows to search inventory, count them as employer-open, or turn them into email delivery counts.
