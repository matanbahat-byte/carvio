# CAMVIO pre-launch checklist

Nothing here is done by merging a branch. Each item is a check with evidence, and the
launch waits until every line has one.

## Inventory truth

- [ ] **50 random postings opened by hand.** Sample from the current
  `data/nyc-openings.json`, open each link, confirm the posting is still open and the
  title, company and location match the row. Record the 50 URLs and the outcome in
  `docs/camvio-spotcheck-2027-01.md`. A pass rate under 45 of 50 means the feeds need a
  freshness filter before launch.
- [ ] **20 of the psychology roles checked for bachelor's-level fit.** Take 20 from the
  NYC Psychology & social bucket (72 verified early-career roles in the 2027-01-01
  snapshot). A role fits if a bachelor's graduate can apply without a licence, a
  master's or a clinical credential. If fewer than 12 of 20 fit, the Fordham wave-1
  message leads with marketing and business roles, not psychology.

## Accounts and email

- [ ] Signup works on the shared project and writes the CAMVIO product tag.
- [ ] The magic-link email arrives in Dev for a new address and for an existing CARVIO
  address, and the redirect lands on the right product.
- [ ] Alerts: consent is unchecked by default, the record of consent is stored, and the
  unsubscribe link works from a real delivered message.
- [ ] Sending budget: alerts stay under 2,000 messages a month so the Maileroo free
  plan keeps 1,000 for sign-in mail.

## Before the first real visitor

- [ ] Israeli regression: home, search, job page and the Hebrew flows unchanged.
- [ ] Staging QA run repeated on the launch commit with screenshots, desktop and mobile.
- [ ] Flags: `CAMVIO_ENABLED` on, everything else off until each item above is ticked.
