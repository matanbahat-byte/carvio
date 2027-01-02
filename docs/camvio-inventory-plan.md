# CAMVIO: the two inventory plans (classification gap, New Jersey)

Measured on the 2027-01-01 inventory file: 7,034 listings, 443 employers, 971 with an eligibility signal.

## 1. The classification gap: 6,063 listings (86%) have no eligibility signal

Why it matters: the student view only shows a listing when its own text supports a student or early-career
start. Those 6,063 rows are not bad jobs; they are unread jobs. The student filter therefore shows 14% of what
we hold, and the 30-day target of 2,000 verified early-career roles is far above it.

Where the signal has to come from, in order of cost:

1. **The employer's own ATS field.** Greenhouse, Lever, Ashby and SmartRecruiters expose an employment type and,
   on SmartRecruiters, an experience level. `scripts/nyc-inventory.mjs` already reads `experienceLevel` for the
   SmartRecruiters regional feeds but passes it only for two values. Widen it to every value the API returns and
   record the raw label so nothing is inferred.
2. **The description text we already download.** The Greenhouse and Lever fetches ask for `content=true` and the
   Lever fetch joins `descriptionPlain` with the lists, so the text is in hand at ingest. `campusSignal()` reads it
   for years of experience and graduate language; today it runs only where a title or level does not decide the
   answer first. Run it on every listing and store the sentence that decided, so a class can be audited later.
3. **Title vocabulary, extended.** "Associate", "Coordinator", "Assistant", "Analyst I", "Graduate", "Trainee",
   "Apprentice", "Resident" and "Fellow" are common early-career markers that the current title rule does not cover.
   Add them, and keep the existing guard that refuses senior/manager/lead titles.
4. **Nothing from a guess.** A listing with no field, no text and no title marker stays class E and stays out of the
   count. The report shows the coverage rate every time, so the number cannot quietly drift.

Target for the next inventory cycle: read the description for 100% of listings and publish the coverage split
(by ATS field / by description / by title / still unknown). If that lifts verified early-career roles above 2,000
without a single inferred row, the brief's first target is met honestly.

## 2. New Jersey coverage: 493 listings, 102 early-career

The brief names sixteen places. Current coverage per place: New York 6,102 · Queens 275 · Brooklyn 114 · Newark 45 ·
Elizabeth 43 · Bronx 42 · Piscataway 35 · Jersey City 22 · Hoboken 13 · Manhattan 12 · Staten Island 7 · Edison 6 ·
Secaucus 5 · Morristown 4 · New Brunswick 2 · Princeton 0.

The cause is the board registry, not the code: `scripts/camvio-boards.json` is weighted to New York technology
companies. New Jersey employers hire through the same ATS platforms, so the fix is a registry expansion, not a new
pipeline.

Employer groups to add, all on public ATS or government portals:

- **Health systems:** RWJBarnabas Health, Hackensack Meridian Health, Atlantic Health, Cooper University Health Care,
  Saint Barnabas, Summit Health. Hospital careers pages carry large volumes of entry-level clinical support,
  scheduling, billing and administrative roles.
- **Banks and insurance:** Valley Bank, Provident Bank, Columbia Bank, Lakeland Bank, Chubb, Selective Insurance,
  Prudential (Newark), MetLife, New York Life's NJ offices.
- **Pharma and life sciences:** Merck (Rahway), Bristol Myers Squibb (Princeton, Lawrenceville), Novartis (East
  Hanover), Johnson & Johnson operating companies, Quest Diagnostics (Secaucus), BioReference.
- **Logistics and consumer:** Wakefern/ShopRite, Amazon NJ sites, UPS, FedEx, Maersk, Goya Foods, Mars Wrigley,
  Anheuser-Busch (Newark), L'Oréal (Clark), Unilever (Englewood Cliffs).
- **Utilities and public sector:** PSE&G, NJ Transit, Middlesex Water, plus NJ State and county civil-service
  portals, which post entry-level titles with published salary bands.
- **Universities as employers:** Rutgers, NJIT, Montclair State, Rowan, Seton Hall, Princeton University. These
  boards carry the largest single concentration of roles that explicitly welcome new graduates.

Rules for the expansion: only employer-hosted feeds or permitted public portals; no scraping behind a login, no
bypassing a captcha, no aggregator rows counted as direct inventory; every new board must pass the existing
`tests/nyc-inventory.test.mjs` link and date checks, and the refresh keeps its 20% drop guard so a broken feed
cannot silently shrink the inventory.

Target: 1,200 New Jersey listings with at least 300 early-career by the end of the next cycle, with Princeton and
New Brunswick no longer at zero.
