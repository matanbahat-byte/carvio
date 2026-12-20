# Phase 2 engagement measurement, isolated Preview only

Base: Phase 1 #303 at `6184617037088112db3c56202d974fb0dff0f494`. Reuses its product event bridge, first-party layout gates, authenticated delivery, guest validator, and #191 SQL. No second event pipeline, personal identifiers in event properties, cross-account joins, hosting configuration, or migration execution. The SQL change extends the uninstalled candidate `20261216100000_growth_analytics.sql` only. Before a later separately approved hosted install, recheck the exact dev ledger and objects. If this candidate version is already installed or the shape differs, do not replay or repair it over existing history; plan a separately reviewed additive migration.

## Producer contract

Import `emitPhase2ObservedStage` from `@/lib/product-analytics` and pass one allowlisted canonical name; no additional arguments. It emits a `phase2_` wire name with no properties. Choose one authoritative producer per transition. Do not add a second observer for an existing producer; keep legacy emissions for their existing consumers only. The Phase 2 report does not sum legacy names and canonical milestones. Event ID replay dedups transport; per-day counts dedup the counting unit, not attempts. View/interaction semantics still need producer tests.

| Stage | Authoritative point |
| --- | --- |
| Contextual tool impression and open | Actual visible contextual CTA; explicit accepted navigation to that tool. No save as a side effect of open. |
| Tool started and completed | First substantive CV, interview, or messaging action in the attempt; real output or practice completion per that tool, not just input focus, view, loading, failure, or a second rendering of the same result. Use existing exact tool callbacks where available. |
| Autofill | Editable fields actually populated from approved listing/workspace context and shown, once per handoff; never send field contents or listing identity. |
| Radar offer and dismissal | First visible offer for the actual eligible context; explicit dismissal, not navigating away. |
| Radar opt-in success and failure | Account-only; explicit attempted persistence. Success requires confirmed inactive-to-active consent persistence, not CTA/login/current settings edit; failure means definitive failed write, not cancel or auth gate. Persisted consent does not prove mail is on or delivered. |
| Radar email job clicked | Do not emit a new browser event. The existing authenticated endpoint acknowledgement (`radar_visit_verified`, `method: job_radar`) supports the separately named account count `phase2RadarLinkAcknowledgmentAccounts`. It is not an email open, confirmed workspace return or causal rate. Generic email tags and outgoing clicks do not qualify. |
| WhatsApp | Explicit outbound channel CTA click only; opening the destination or joining is not observed. |
| Returning home and new jobs | Eligible returning profile rendered with the correct account or isolated guest storage; new-results section visible with loaded data, not skeleton, wrong owner or placeholder. |
| Recommendation and continue | Explicit activation, and completion only from the actual recommended action's committed transition. Continuing is not completion. |
| Application status and follow-up | Real status change acknowledged by the selected workspace storage path, and actual new follow-up creation; distinguish a duplicate, local-only operation and cloud result. “Applied” is user reported, not employer confirmation. |

## Interpretation and gates

`carvio_funnel_daily` adds `phase2Observed`, with independent distinct accounts and guest browser counts. Neither is an ordered progression or a person-level join. Empty after verified coverage is zero; before coverage or when a stage/partition is not verified the value is null. After exact hosted testing and separate approval only, the existing operator-owned coverage table may mark `phase2_observed_starts_at` and cohort tokens such as `whatsapp_channel_clicked:guest`, `job_radar_opt_in_success:account`, and `radar_link_acknowledgment:account`. Do not mark untested cohorts or backdate coverage. Absent or interrupted coverage must not read as zero. No flag, verifier, roster, or coverage row was changed for this candidate.

- Existing North Star and Phase 1 D1/D7/D30 **meaningful-action retention** remain as defined. Ordinary home/listing views, browsing, opening a tool, alerts opt-in, generic email, WhatsApp clicks, and inert recommendations do not turn into meaningful actions. A relevance-qualified listing open needs a trusted matched intent/results/open receipt, no inference from a generic detail view or UTM. Do not reinterpret historical events. Preview synthetic rows do not become production users.
- Tool use/completion rates need a covered eligible population plus same-unit entry/outcome receipts. Radar opt-in rate needs an eligible offer cohort and matched persisted consent, not clicks or the sum of independent uniques. Radar email-to-job return needs eligible delivered units and matched actual returns; not a click/acknowledgement divided by attempted sends.
- General D1/D7/D30 revisits are not the existing meaningful-retention metric. Returning→meaningful, save→reported application, and mobile navigation impact need mature same-unit coverage and, for impact, a comparable before/after cohort or experiment. Do not fabricate denominators, joined rates, employer confirmation, WhatsApp joins, or mobile causality.
