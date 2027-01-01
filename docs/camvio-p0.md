# CAMVIO P0 — foundation on the shared CARVIO platform

Status: code complete on the working tree, tests green locally, not pushed, not deployed.
Owner: Instinct. Brief: Matan's CAMVIO brief, 2027-01-01 22:22 IST.

## What this adds

| Piece | File | Notes |
| --- | --- | --- |
| Product config + flags | `lib/camvio.ts` | `CAMVIO_ENABLED`, `CAMVIO_INVENTORY_ENABLED`, `CAMVIO_ALERTS_ENABLED`, `CAMVIO_ANALYTICS_ENABLED`; all default off, sub-flags require the master flag |
| Eligibility classes A–E | `lib/camvio-fit.ts` | Classes come from the listing's own basis; class E never counts as verified |
| Degree → role mapping | `lib/camvio-fit.ts` | 22 degree families, deterministic keyword rules, no paid model |
| Student search | `lib/camvio-search.ts` | Same inventory and matching engine as the CARVIO US surface, plus degree ranking and level filter |
| Landing page | `app/camvio/page.tsx` | English only, real counts, honest paused state |
| Search page | `app/camvio/jobs/page.tsx` | Filters: keyword, area, field, major, level |
| Campus pages | `app/camvio/[university]/page.tsx` | nyu, columbia, rutgers, baruch, fordham; shared template |
| Brand shell | `app/camvio/layout.tsx` | LTR, en-US, CAMVIO header/footer, disclosure |
| English-only enforcement | `app/layout.tsx` | `/camvio*` forces `lang=en`, `dir=ltr`, ignores the Hebrew preference and device language |
| Inventory push gate | `.github/workflows/nyc-openings.yml` | Daily refresh keeps an artifact; pushing to main is opt-in (`CAMVIO_INVENTORY_PUSH_TO_MAIN`) |
| Tests | `tests/camvio.test.mjs` | 11 tests: flags, kill switch, language, staleness, classes, mapping, search, counts, campuses, no Hebrew |

## Feature parity (brief §2)

CARVIO features that CAMVIO inherits because it is the same codebase. "Shared" means the same component or engine serves both products.

| Feature | CARVIO status | CAMVIO status | Shared component | Required adaptation | QA status |
| --- | --- | --- | --- | --- | --- |
| Smart job search | Live (HE/EN) | P0: US inventory search live on the branch | `lib/nyc-market.ts`, `lib/camvio-search.ts` | English terms, US locations, degree ranking | Unit tested; browser QA pending |
| Advanced search filters | Live | P0 subset: area, field, major, level | `app/camvio/jobs` | Add type/remote/sponsorship when the data supports it | Unit tested |
| Direct employer career pages | Live | Live (every row links to the employer) | inventory JSON | none | 99/100 sampled links returned 200 |
| External search platforms (LinkedIn/Indeed/…) | Live on `/find` | Not in P0 | `/find` engine | Needs a US-only variant | Not started |
| Personalized matching | Live | Not in P0 (needs an account layer) | workspace | Separate CAMVIO preferences | Not started |
| Job Radar email alerts | Live (Israel) | Built as a flag, sending disabled | `lib/job-alerts`, GitHub sender | Separate quota cap, English templates, dry run | Not started |
| Saved jobs | Live | Not in P0 | workspace | Separate per-product storage | Not started |
| Application tracker | Live | Not in P0 | workspace | Separate per-product storage | Not started |
| Google / email auth, password recovery | Live | Inherited (same Supabase project) | `lib/supabase`, auth routes | None for P0; separate preferences later | Not tested |
| Analytics | Live (CARVIO) | Flagged off | telemetry schema | CAMVIO event names + separate reporting chapter | Not started |
| Mobile experience | Live | Renders responsive; screenshots pending | design system | none | Pending |

## Deliberate gaps (not hidden)

- 6,063 of 7,034 listings (86%) carry no eligibility signal and drop out of the student view. Plan: raise coverage through employer ATS fields and description parsing, and report the coverage rate on every report until it improves.
- New Jersey coverage is thin: 493 roles total, 102 early-career. Princeton has none; New Brunswick 2, Morristown 4, Secaucus 5, Edison 6. Plan: add NJ employer boards (hospital systems, banks, insurers, pharma, logistics) to `scripts/camvio-boards.json`.
- Remote / hybrid / on-site and visa sponsorship are not in the inventory, so the search does not offer those filters yet. Adding them means capturing workplace type and sponsorship text at ingest, not inventing a field.
- Alerts, saved jobs, tracker and analytics are not wired for CAMVIO in P0.

## Deployment

- The Vercel Hobby plan hit its deployment rate limit on 2027-01-01 (commits `e75d1b5`, `0fafec5` rejected with "Deployment rate limited — retry in 24 hours"). No CAMVIO preview can be created until that window passes.
- The inventory workflow no longer pushes to main on every refresh, so routine data refreshes stop consuming production deployments.
