# Short search Preview — 28 November 2026

Status: **NO-GO for production**. Draft PR #162; development branch `dev/short-search-20261128`. No merge, production deployment, production schema modification, email send, paid service, or customer-record access was performed.

## Implemented

- Public search starts at the top. Sources precede search editing; LinkedIn is first and visually primary. Existing role/country/city and Hebrew routing are reused. Sources open a new tab only on an explicit click.
- A single public URL field explains “Found a job? Return here and paste its link”, with free CV matching, outreach and interview preparation beside it. No forced signup or unsolicited capture dialog.
- Review is requested by the visitor's click. The link moves through same-tab session storage, never query parameters. Existing ATS availability/extraction, editable review, manual-field guards and canonical identity deduplication remain in use.
- Successful extraction takes three buttons after entering the link: Review details → Save job → chosen career tool. Missing role/company must be supplied. Review is never skipped.
- Guarded local workspace storage recovers the review, edited-field flags and saved result after refresh or tab closure. Existing account ownership gate protects recovery data. Search profile and language continuity remain intact.
- Saved result offers direct CV, outreach and interview actions using the existing application context functions. Search results no longer repeat the competing “save from link” CTA.
- Added coarse events through the existing product-event bridge. Search events deduplicate on refresh; source return is only a visibility observation following an explicit source click, never a claim that a listing was viewed. `elapsedSeconds` measures search-ready to first saved job, including elapsed wall time. No role, company, location, email or URL is added to analytics payloads.
- Capture controls have 44px targets. The capture progress list now contains only valid list items.
- Candidate CI builds and serves this branch and runs the new matrix, followthrough and analytics tests. Existing unit and public smoke jobs remain. Older browser assertions were updated to require top-of-page results rather than the deliberately removed anchor scroll; their other checks were retained.

## Reused work and concurrent development

Based on main `7f7ca15c3349cf8697660c9895f7a4cf5eea1ea9`, rechecked during implementation; it was unchanged.

| Requested PR | Finding and use |
|---|---|
| #135 | Older resume-search draft; main already has the later public-search form and ownership-safe saved profile. Reused main rather than cherry-picking an older implementation. |
| #117 | Source presentation, search handoff, mint palette and localized fields are already represented by main. Preserved extraction and strengthened the order instead of rebuilding. |
| #158 | Career-tool discovery and the message/interview stack reached main via #159. Preserved those entry points and reused their context functions. |
| #107 | Hebrew country routing is represented in main and its regression suite; reused. |
| #104 | Old analytics bridge draft is not a complete anonymous collector. Added a small current bridge using the existing event API rather than applying an outdated conflicting page. |
| #105 | Bilingual outbound benchmark remains in main's test suite and passed with the complete unit suite. |

Main also includes #160 mobile navigation and #161 home simplification/calm career styling. They were preserved. The removed home continuation card was not restored. #151 Job Radar was inspected as parallel work and was not merged or changed. #145 guest validation was inspected; no duplicate collector was built.

## Verification and limits

All browser tests use isolated guest storage. ATS responses in capture tests are explicit network fixtures; they are never published as actual listings, inserted into customer accounts, or used as proof of a live employer vacancy. The external LinkedIn popup boundary is stubbed in the new tests; HTTPS destinations and criteria use the existing link-generation tests.

| Check | Evidence |
|---|---|
| Unit tests | 268 passed, zero skipped or failed. Includes routing, search benchmark, canonical identity, extraction and privacy regressions. |
| Build | Next.js production webpack build completed successfully, including TypeScript. |
| Changed TypeScript lint | Zero errors; two inherited unused-variable warnings in the large workspace page. |
| Shortened journey | 10 cases: Hebrew/English × 320, 390, 768, 1024, 1440. Search, top-of-page sources, explicit popup boundary/return, review, manual edit, refresh, save, contextual CV opening, no horizontal overflow. |
| Public accessibility | axe WCAG 2 A/AA and 2.1 AA checks plus explicit 44px and control-boundary assertions in every matrix case. |
| Capture review accessibility | Passed axe and 44px/control-boundary assertions on the review dialog in all 10 matrix cases. |
| Followthrough | Both languages: close/reopen tab, recover manual company, save, open contextual outreach, reject same canonical URL with tracking query, open contextual interview. |
| Event bridge | Both languages: one event per expected stage despite reload, elapsed time, and absence of URLs/personal fields. This does not prove server persistence for guests. |
| Existing browser regressions | 18 cases: search feedback (4), continuity/owner guard (2), saved search/URL precedence (4), sharing and fallback/error privacy (4), complete/partial ATS extraction (4). |
| Hosted Preview | Vercel returned READY and authenticated HTTP 200 for `/find`. The full interactive suite ran against the locally served production build; it did not run against the protected hosted Preview. |
| Code-only checks | Repository auto-merge disabled; checked-in workflows have no merge action; PR remains draft. |

## Before and after

Real baseline screenshots are from main `7f7ca15`; after screenshots are from the isolated local candidate build. 390px is mobile emulation, not a physical phone. 1440px is desktop. Full images and logs are tracked under `artifacts/short-search/`.

| Language / width | Before | After |
|---|---|---|
| Hebrew / 390 | [before](../artifacts/short-search/before-he-390.png) | [after](../artifacts/short-search/after-he-390.png) |
| Hebrew / 1440 | [before](../artifacts/short-search/before-he-1440.png) | [after](../artifacts/short-search/after-he-1440.png) |
| English / 390 | [before](../artifacts/short-search/before-en-390.png) | [after](../artifacts/short-search/after-en-390.png) |
| English / 1440 | [before](../artifacts/short-search/before-en-1440.png) | [after](../artifacts/short-search/after-en-1440.png) |

## Remaining acceptance blockers

1. **Guest event persistence:** existing `product_events.user_id` is mandatory and delivery is authenticated-only. #145 provides input validation, not an endpoint/storage pipeline. Read-only schema inspection of the existing `carvio-dev` project found Job Radar event tables but no product analytics table. No database table, policy or live analytics permission was modified. Event emission, privacy and browser deduplication pass; anonymous backend receipt is unimplemented and unverified. A complete deployed guest pipeline must be integrated and verified before reporting a guest funnel or asking for production approval.
2. **Hosted interactive acceptance:** the full suite must run against the exact final protected Preview, using existing Vercel authentication. Authenticated HTTP inspection is not substituted for this check. Final CI status must also match the final commit.

Production approval is deliberately **not requested** while these conditions remain.
