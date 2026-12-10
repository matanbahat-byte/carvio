# Israel jobs index - source and access terms

How the index is built and what each source permits. Last updated 2026-12-10 (probe of both directories completed).

## Job data (per company)
Jobs come only from each employer's own published feed, fetched read-only at build time, at low request rates, with a descriptive `User-Agent (compatible; CARVIO job index)`. No logins, no paid APIs, no scraping around bot protection; a source that blocks or rate-limits is dropped, not worked around.

| Provider | What we fetch | Access basis |
| --- | --- | --- |
| Greenhouse | `boards-api.greenhouse.io/v1/boards/{token}/jobs` (public board API) | Public job board each employer publishes; robots.txt allows. |
| Lever | `api.lever.co/v0/postings/{slug}` (public postings API) | Public job board each employer publishes. |
| Comeet | `www.comeet.com/jobs/{slug}/{uid}` (public careers page, embedded JSON) | Public page each employer publishes; allowed by Comeet's robots.txt. |
| Ashby | `api.ashbyhq.com/posting-api/job-board/{token}` | Public job board each employer publishes. |
| Workday | currently unused - rate-limited (429) from our runners; not pursued | - |

Links in the app point to the employer's own posting. Only jobs whose location is in Israel are indexed.

## Company discovery sources
Company names and ATS board IDs (Greenhouse token, Comeet slug/uid, Lever slug) were discovered from public directories. Directories are used ONLY to find companies; every board is verified live before it is added to the registry.

| Directory | Licence / terms | Use |
| --- | --- | --- |
| Israeli Tech Map (github.com/mluggy/techmap) | Open Database License (ODbL) v1.0 - attribution + share-alike for derived databases | Finding company names and ATS board IDs. ODbL obligations noted: we credit the source here and on the site if derived company data is published; jobs themselves are fetched from each company's own feed, not from this dataset. |
| Silicon Wadi (github.com/szabgab/silicon-wadi) | Apache 2.0 | Cross-check of company names (only names used). Full probe 2026-12-10: no usable net-new boards (same outcome as Kaplan list). |
| Israeli Open Source Companies (github.com/KaplanOpenSource/israeli-opensource-companies) | CC BY-SA 4.0 - attribution + share-alike | Name cross-check. Full probe 2026-12-10: no usable net-new boards (hits were duplicates, wrong-company token collisions, or had no Israeli openings). |

## Added 2026-12-10
- Como (como.io, business recovery, Tel Aviv): Ashby board `como`, found by token probing. Verified: como.io/careers links directly to jobs.ashbyhq.com/como. NOTE: this is a different company from the Silicon Wadi entry "Como (was Keeprz by Zipory)"; no directory data was used for this board beyond inspiring the token probe.

## Not used
- Workday boards: HTTP 429 from both local and CI runners (2026-12-10); left out, registry kept empty.
- Employer career pages behind bot protection (e.g. Teva/Eightfold, Hapoalim/Cloudflare): excluded, no workarounds.
- Job aggregators / logged-in scraping: out of scope by policy.
