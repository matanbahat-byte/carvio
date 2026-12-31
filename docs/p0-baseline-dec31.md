# P0 baseline, 31 Dec 2026

The snapshot the Dec 31 P0 brief asks for before any change lands. Every number here was read
from the live database at 08:56 IST on 31 Dec 2026. Where a metric has no data yet, the coverage
start is given instead of a zero: a missing measurement is not a zero.

Reproduce any of it with `supabase/reports/p0_daily_report.sql`, which returns today, yesterday,
the last seven complete days and the seven before those, in Israel time.

## Windows

- today: 31 Dec 2026, from 00:00 IST (partial day, read at 08:56)
- yesterday: 30 Dec 2026
- last7: 24-30 Dec 2026
- prev7: 17-23 Dec 2026

## Visitors and traffic

Unique visitors in the guest stream (`carvio_telemetry.events`), which is the only stream that has
been running long enough to compare two weeks:

| metric | today | yesterday | last7 | prev7 |
| --- | --- | --- | --- | --- |
| guest_visit (unique visitors) | 17 | 104 | 396 | 278 |
| return_visit (unique visitors) | 6 | 15 | 33 | 24 |
| search_submitted (unique visitors) | 3 | 13 | 46 | 82 |

Traffic split, last 7 days (`daily_traffic_summary`): guest desktop 108 unique, guest mobile 30,
account desktop 9, account mobile 1. By visitor country: IL 71, US 63, SG 5, DE 4, FR 2, GB 2,
KR 2, CH 1.

Human / automated / unclassified, per `growth_daily_trust` (coverage starts 29 Dec, so there is no
two-week comparison):

| day | human visitors | automated visitors | unclassified requests |
| --- | --- | --- | --- |
| 31 Dec (partial) | 9 | 1 | 28 |
| 30 Dec | 89 | 2 | 134 |
| 29 Dec | 21 | 4 | 2 |

## Job engagement

| metric | today | yesterday | last7 | prev7 |
| --- | --- | --- | --- | --- |
| job_opened (result card click) | 1 | 1 | 2 | 0 |
| employer_site_opened | 0 | 0 | 0 | 0 |
| opportunity_saved (guest) | 1 | 0 | 4 | 2 |
| opportunity_saved (account, `product_events`) | 0 | 0 | 2 | 1 |
| first_meaningful_action | 1 | 0 | 3 | 1 |
| application_created (account) | 0 | 0 | 2 | 1 |

`employer_site_opened` does not exist yet: the employer handoff is unmeasured today, which is what
PR #381 adds. `job_opened` is the click on an indexed result card only, not the employer exit.

## Signup

| metric | today | yesterday | last7 | prev7 |
| --- | --- | --- | --- | --- |
| signup_cta_viewed (unique visitors) | 5 | 14 | 23 | 0 |
| signup_cta_clicked | 1 | 1 | 3 | 0 |
| signup_started | 1 | 0 | 2 | 0 |
| signup_completed | 1 (test row) | 0 | 0 | 0 |
| signed_visit | 1 (test row) | 0 | 0 | 0 |

Coverage: `signup_cta_viewed`, `signup_cta_clicked` and `signup_started` start on 29 Dec, so prev7
is genuinely zero coverage, not zero behaviour. `signup_completed` and `signed_visit` start on
31 Dec (#379). The single row of each today is the QA visit from the row check, and it is marked
test through `visitors.is_test`.

## Search quality

`advanced_search_facts` coverage starts 28 Dec 12:16 UTC, so last7 is really four days of data and
prev7 has none.

| metric | today | yesterday | last7 | prev7 |
| --- | --- | --- | --- | --- |
| searches | 3 | 23 | 37 | 0 |
| unique searchers | 3 | 12 | 25 | 0 |
| searches with zero results | 0 | 8 | 11 | 0 |
| searches with at least one direct match | 3 | 8 | 17 | 0 |
| searches with related matches only | 0 | 2 | 4 | 0 |

40 searches in total since 28 Dec; 11 of them returned nothing. `result_state` only ever takes
`indexed` or `external_unknown`, so zero-result searches must be counted as `total_count = 0`.

## Job Radar

18 accounts have it enabled right now (`job_radar_preferences.enabled`), with 19 preference rows
and 21 consent events in total. 119 dispatches have been created. For signed-in users the offer
itself is measured in `product_events`:

| metric | today | yesterday | last7 | prev7 |
| --- | --- | --- | --- | --- |
| job_alert_offer_shown | 0 | 1 | 8 | 9 |
| job_alert_join_clicked | 0 | 1 | 4 | 3 |
| job_alert_consent_saved | 0 | 1 | 4 | 3 |

There is no equivalent for a guest: the Radar offer shown to a visitor who has no account is not
recorded at all today.

## Retention

Not measurable yet. `user_retention_metrics` holds a single report day (29 Dec) with `d1`, `d7` and
`first_week_return_rate` all null, because no measurement window has closed since coverage began.
`growth_daily_trust` carries `human_wau` (108 on 30 Dec, 115 on 31 Dec) but no completed cohorts.

## The funnel's lower half

`advanced_funnel_facts` holds stages 2, 3 and 4 only: 32, 40 and 35 rows over the last eight days
(27, 28 and 27 actors). Stage 2 is the visit, stage 3 the submitted search, stage 4 the search step.
Stages 5 to 11 — job open, save, signup, Radar — are never written, and `conversion_funnel` has one
day of data with only stage 1 populated. So the funnel that matters for this brief, search to open
to save to signup, cannot be computed end to end from that table today.

## What is not measured, and why

- The employer exit. Added by PR #381 (`employer_site_opened`), not deployed.
- `advanced_search_actions` is empty: zero rows ever. The per-search action stream that
  `advanced_search_performance` was built for has never been written, and its `jobs_opened`,
  `jobs_saved`, `employer_clicks`, `completed_signup` and `joined_alerts` columns are null in all
  13 rows. Per-search attribution needs a search id on the event itself; `events` has no such
  column today.
- `job_card_impression`, `job_unsaved`, `signup_offer_dismissed`, `radar_offer_impression` and
  `radar_offer_clicked` do not exist as event names. The gate that accepts them is in this PR;
  emitting them is P0.2 and P0.3's work.
- `returned_from_employer` exists as `search_return_observed` and is recorded (3 events on 30 Dec).
- `application_confirmed` is deliberately absent: a click to an employer site is not an
  application, and nothing in the product confirms one today.
- Unique UTM content per LinkedIn comment: the tagged link path works end to end on the current
  domain. `lib/analytics-campaigns.ts` holds the exact allowed tuples, `advanced_campaign_labels`
  holds them as rows, and a tagged visit lands in `advanced_visit_facts.campaign_key`: 10 visits on
  30 Dec, 6 on `linkedin/organic_social/carvio_p0/comment` (campaign key 1) and 4 on `.../post`
  (key 2), none of them test rows. What does not exist is uniqueness per comment: those are the
  only two LinkedIn content values allowed, so every comment shares one label and no comment can be
  told from another. Per-comment attribution needs one allowlist row per comment; that is a data
  change, not a schema change.
- The per-day tagged columns in `daily_traffic_summary` (`tagged_source`, `tagged_medium`,
  `tagged_campaign`, `tagged_content`) are never populated: 0 of its 59 rows carry a value. Per-day
  tagged reporting has to read `advanced_visit_facts` instead.
- Every aggregate the report reads is a **view**, not a table, and each view emits only days that
  are marked in `carvio_telemetry.advanced_coverage`. That table holds 29 Dec only, marked by hand
  (streams entry, search, funnel), so 30 Dec produces no rows anywhere even though all of its facts
  are present: 111 visit facts, 23 search facts and 58 funnel facts for that day. Nothing was lost,
  and the external 22:00 report is not the writer of these views; the missing piece is the coverage
  mark itself. `supabase/migrations/20261231180000_daily_coverage_marking.sql` adds a guarded
  function that marks a completed day for the three streams with a real fact source, and
  deliberately schedules nothing.
