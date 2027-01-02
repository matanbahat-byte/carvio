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

## External search links: what was checked against the live sites (2027-01-01)

Query used for every check: role `Data Analyst`, location `Jersey City, NJ`.

| Site | Result | What the link now does |
| --- | --- | --- |
| Indeed | Verified: the page title came back as "Now Hiring: 50 Data Analyst Jobs in Jersey City, NJ" | `q` English role, `l` city + state abbreviation or ZIP, `radius` in miles, `fromage` for the date window |
| Google Jobs | Verified after a fix: the old link returned a Hebrew page for the same query; with `hl=en&gl=us` it opens the jobs panel in English with "Jersey City, NJ" and local postings | `hl=en&gl=us&ibp=htl;jobs` |
| LinkedIn | Location parameter is ignored for a signed-in member: the page showed "Location Israel" and Tel Aviv jobs although the link carried Jersey City, New Jersey, United States | Link carries the full US location, and the note says LinkedIn applies the signed-in member's own location |
| Glassdoor | Not verified: Cloudflare answered with its "Humans only" page for our browser | Link carries `sc.keyword` and `locKeyword`; the note asks the reader to confirm the area |
| Handshake | Not verified: job search needs a campus account | Link carries role and area; the note says a campus account is required |

Rules the module enforces in code and in tests:
- Any role term that is not Latin script is dropped before a link is built. A Hebrew query produces no US link at all.
- State abbreviations and full state names are both understood, and a 5-digit ZIP is passed through where the site accepts one.
- The radius is in miles, clamped to 1-100, and is never converted from kilometres.
- Every URL is https, on the expected host, and carries no Hebrew characters.

Not done: salary. The inventory has no salary field, so CAMVIO shows no annual USD figure rather than inventing one. Capturing salary at ingest is a separate piece of work.

## Staging QA pass, 2027-01-01 23:41 IST

Run against the live staging site (`https://carvio-camvio.netlify.app`), default student view, one query per scenario from the brief's §15 list. "Senior hits" counts senior/director/principal titles that leaked into the results.

| # | Scenario | Query | Results | Senior hits |
| --- | --- | --- | --- | --- |
| 1 | Computer Science student, NYU | degree=computer-science, area=NYC | 268 | 0 |
| 2 | Marketing student, Baruch | degree=marketing, area=NYC | 149 | 0 |
| 3 | Finance student, Columbia | degree=finance, area=NYC | 98 | 0 |
| 4 | Engineering student, Rutgers | degree=engineering, area=NJ | 23 | 0 |
| 5 | Psychology student, Fordham | degree=psychology, area=NYC | 134 | 0 |
| 6 | Graduate, no experience | level=B, area=NYC | 267 | 0 |
| 7 | Candidate with two years | level=D, area=NYC | 168 | 0 |
| 9 | Internships only | level=A, area=NYC | 335 | 0 |
| 10 | New Jersey search, no degree | area=NJ | 103 | 0 |
| - | Baseline, no filters | area=NYC | 869 | 0 |

The classes add up: 335 + 267 + 99 + 168 = 869, so nothing is double counted and nothing falls between the classes.

Not covered by this pass: scenario 8 (international student needing sponsorship) has no filter to test, because the inventory has no sponsorship field. That stays a declared gap, not a passing test.

## Staging host

The staging site is a free Netlify project built from `camvio/p0-foundation`. Production
branch is set to `netlify-live`, a branch that does not exist, and branch deploys are
enabled for `camvio/p0-foundation` only: a push builds a branch deploy, which costs no
publish credits, while the published URL keeps serving the last good build. The
production-branch publish that first went out cost 15 credits of the team's monthly
allowance, which is why the configuration changed.
