# CAMVIO P1: measurement, saved jobs, radar dry run, inventory coverage

Branch: `camvio/p0-foundation` (nothing here is merged or switched on in production).

## 1. Analytics (brief §13)

`lib/camvio-analytics.ts` holds the whole contract:

- The 14 event names from the brief, and `isCamvioEvent` refuses anything else.
- The dimension allowlist: university, degree, major, graduationYear, location, track,
  source, campaign, device, visitor, results, page, level, area, surface. A property
  outside that list is dropped, not stored.
- `looksPersonal` drops any value that looks like an email, a phone number or a link,
  so a search box value or a job title cannot carry personal data into an event.
- `camvioAnalyticsAllowed` is one gate: the flag, the team flag, the test flag,
  Do Not Track, and a bot pattern. All five have to pass.
- A visitor id is 16 random hex characters kept in this browser only. It is not an
  account and not a fingerprint.

`app/api/camvio-events/route.ts` is CAMVIO's own collector. It shares nothing with the
CARVIO guest pipeline: no cookie, no visitor table, no Supabase, no account link. It
checks origin, `sec-fetch-site`, content type, body size and the event name, then writes
one structured log line (`event: "camvio.event"`). Staging therefore records nothing
about a person; a real sink can be attached later without changing the client.

`components/camvio-analytics.tsx` is the beacon. The path decides the event
(`/camvio` landing view, `/camvio/<campus>` university view, `/camvio/jobs` search
completed), so a new page under /camvio cannot ship without a page view. The second
visit in a browser also fires `camvio_return_visit`.

Switch: `CAMVIO_ANALYTICS_ENABLED=true` on top of `CAMVIO_ENABLED=true`. Off by
default; the staging site has it off, which is why the QA run records nothing.

## 2. Saved jobs

`lib/camvio-saved.ts` is the storage model and `components/camvio-save-button.tsx` is
the button on every result row. A saved job lives in this browser's localStorage:
no account, no server row, no email address. Dedupe ignores the query string and the
trailing slash (the same posting arrives with tracking parameters from several feeds),
the list is capped at 200, and `parseSaved` treats stored data as untrusted input and
drops anything malformed or non-http.

## 3. Job Radar, dry run only

`lib/camvio-radar.ts` builds the digest that would be mailed: postings dated on or
after the watch date, minus what was already delivered, capped at 12, with the exact
subject line. `planRadarRun` returns `mode: "dry-run"` and counts `wouldSend`.

`deliverRadar` is the only delivery door and it stays shut: it needs
`CAMVIO_RADAR_LIVE=true` and a launch approval reference, and even then it throws,
because this build has no mail transport. There is no `fetch`, no mail library and no
recipient anywhere in the radar code.

`scripts/camvio-radar-dry-run.mjs` prints the plan against the real inventory:

```
node scripts/camvio-radar-dry-run.mjs --since 2026-12-25
mode: dry-run · 5 watches · wouldSend 5 · skippedEmpty 0
NYU · business-administration — 5 new
Columbia · computer-science — 6 new
Rutgers · engineering — 3 new
Baruch · finance — 8 new
Fordham · psychology — 5 new
```

## 4. Inventory coverage

`campusSignalDetail` now returns the basis **and** what decided it (title, ATS field,
or description), so the student view's coverage can be audited instead of trusted.
`scripts/nyc-inventory.mjs` reads ATS commitment/employmentType/metadata for a level
signal and records the deciding source per row; it prints a coverage summary on every
refresh. A title alone still never promotes a role: `countsAsVerifiedEarly` requires a
signal, and the test suite pins that.

Validation run (45 boards, not written to disk): 314 early roles of which
ATS 218 / title 85 / description 11. The ATS fields are the largest source, which is
the point of the enrichment.

`scripts/camvio-boards.json` gained 13 verified NJ employer feeds (Greenhouse and
Lever), chosen by probing each feed and counting New Jersey postings.

## 5. The CAMVIO chapter of the admin report

`lib/camvio-report.ts` is the chapter's model: funnel over the 14 events, visitor
counts per university / degree / device / source, and new versus returning per
visitor. A dimension an event does not carry is counted as Unknown; nothing is
estimated. `camvioChapter([])` returns `empty: true` so an empty sink shows as empty
rather than as zeros that look like data.

The model and its tests are in place. Mounting the chapter inside the existing admin
dashboard waits for a sink: the collector writes structured log lines only, so a
mounted section would have nothing to read until the sink exists (P2, with accounts).

## 6. The entry-level view is A-C

A listing that states two years of experience is not an entry-level role. Class D is now
excluded from the student view and from the headline count, even when the reader opts
into unstated roles; only an explicit level filter can bring those roles back. On the
2027-01-01 snapshot that moves the NYC entry-level count from 865 to 698 and the whole
inventory's from 971 to 782. The inventory's own `early` flag still records what the feed
stated; the view decides what a student is shown.

## 7. Staging environment for the signup test

The staging site carries two public values so the signup route can reach the dev
project: `NEXT_PUBLIC_SUPABASE_URL` and `NEXT_PUBLIC_SUPABASE_ANON_KEY`. Both are
public by design (the anon key ships to browsers); no service-role key and no SMTP
credential is stored on Netlify. Without them the route answers 503 and says so.
