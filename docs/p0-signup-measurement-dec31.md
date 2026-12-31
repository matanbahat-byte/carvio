# Signup measurement and search-offer conversion — Dec 31

Audit of the guest funnel for the P0 brief (`chatevent-01MB4A7WET0000000000000000`, sections 3 and 4), the
gaps it found, and the change that closes the ones that can be closed without a database migration.

## What the funnel actually recorded (7 days to 2026-12-31)

| step | events | distinct visitors |
| --- | --- | --- |
| `guest_visit` | 470 | 396 |
| `return_visit` | 90 | 33 |
| `search_submitted` | 67 | 46 |
| `signup_cta_viewed` (offer on the results page) | 65 | 23 |
| `landing_cta_clicked` | 32 | 27 |
| `signup_cta_clicked` (offer opened) | 4 | 3 |
| `signup_started` | 4 | 2 |
| `job_opened` | 4 | 2 |
| `opportunity_saved` | 4 | 4 |
| `first_meaningful_action` | 3 | 3 |

`advanced_funnel_facts` carried only stages 2-4 (30 / 37 / 32 rows, 25 / 25 / 24 actors). The signup half of
the funnel was not in the advanced views at all.

`auth.users` in the same window held 11 rows: five are internal test addresses (`carvio.team`,
`carvio.team+qa26dec-p0`, `carvioqa`, `carvio.team+test20261227`, `carvio.team@gmail.com` twice) and six are
real people. Only one of the six — a Google signup on 12-29 — has any visitor linkage, created by the identify
call added in #376. Their recorded events are `guest_visit` and `landing_cta_clicked`: no offer impression and
no `signup_started`, because they signed up from the home path.

Over 30 days the provider mix is 22 Google / 20 email, so roughly half of all signups leave the page for
Google's redirect.

## The two gaps

1. **Only one component recorded a signup intent.** `signup_started` existed in the search offer's own panel
   and nowhere else. The home gate, the workspace gate and the magic-link form recorded nothing.
2. **The intent was emitted immediately before a full-page redirect.** The guest queue's send was scheduled,
   and its `pagehide` flush was best effort, so the one event that matters could be lost in the navigation.

## What this change does

- `lib/signup-intent.ts` records one intent per click and deduplicates for 15 seconds, so the offer and the
  account panel cannot both report the same click.
- `markBrowserAuthFlow()` records the intent, and every sign-in start goes through it. The workspace gate
  records its own, since its plain Google button does not call the continuation helper.
- `flushAnalytics()` lets a caller wait for the queue before the browser leaves, and the guest queue answers
  that request (`components/guest-analytics.tsx`).
- No new event names: the `events` allowlist, the collector function and the advanced views are untouched.
  This is why the change needs no migration.

The offer itself now names the search the visitor ran and states what signing in keeps, instead of asking for
an account with no stated benefit. It stays a quiet inline disclosure; nothing is gated.

## What is still unmeasurable

- `signup_completed`, the signed-in return visit and D1/D7. Guest collection stops the moment a session
  exists. Closing this needs the collector to accept a completion stage at the identify step, which means
  widening the event allowlist in SQL — its own change, with a migration.
- Opening the employer's own site from a result is not measured; `job_opened` covers indexed results only.

## Rollback

Revert the pull request. Nothing here touches the database, a cron, a flag or an existing event name.

Pull request: #378. Branch: `dev/carvio-dec31-signup-measurement`.

## Update, 31 Dec: the two stages that needed a schema change (#379)

`signup_completed` and `signed_visit` are now in the collector, written server-side only:

- `signup_completed` — one row per visitor, on the identify call that links it to an account created
  after its first visit.
- `signed_visit` — one row per visitor per UTC day, from an authenticated page load. D1/D7 are read as
  `signed_visit` on day +1 and day +7 after each `signup_completed`.

Collection is gated by `CARVIO_SIGNED_VISIT_ENABLED` and `NEXT_PUBLIC_CARVIO_SIGNED_VISIT_ENABLED`,
both off until deliberately set. The migration is `20261231090000_signed_visit_and_signup_completed.sql`;
rollback is in its header comment. The privacy page's Measurement section says what this collects:
whether an account returns in the days after signing up, from a random browser identifier, day level
only.
