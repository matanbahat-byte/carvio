# Guest funnel continuation — 29 November 2026

Draft-only continuation of PR #162. The first schema audit examined public tables and missed the existing private carvio_telemetry gateway in the production project. No production rows, configuration or functions were changed or copied. This continuation reuses its collection logic and the PR #145 event validator, with an isolated development schema and extended coarse funnel fields.

New code is OFF unless NEXT_PUBLIC_GUEST_ANALYTICS_ENABLED=true. The server additionally requires VERCEL_ENV=preview and separate CARVIO_GUEST_SUPABASE_URL / CARVIO_GUEST_SUPABASE_ANON_KEY / CARVIO_GUEST_GATEWAY_KEY settings. These must target carvio-dev and be scoped to this Preview branch. Production collection is deliberately disabled.

The gateway schema migration is a development bootstrap, not a production rollout migration. It creates private, RLS-protected telemetry tables and a secret-authenticated collector using the existing durable database rate limits, UUID idempotency and retention cleanup. No raw IP, user agent, URL, role, company, email or CV content is stored. Addresses become daily HMAC rate buckets before transmission. Preview visitors are always marked is_test=true.

The endpoint uses a signed HttpOnly Secure SameSite cookie; clients cannot select another visitor identifier. Only allowlisted events, source/method enums and bounded integer elapsed seconds survive validation. Collection waits for auth resolution; signing in clears queued guest events. Guest history linking to authenticated accounts is outside this continuation and is not claimed.

Delivery uses the existing product-event channel, a bounded session queue, stable IDs across retry/navigation, serial batches and at most three attempts per trigger. Demo and Do Not Track sessions are excluded. Known bot UAs are dropped.

Status at this commit:
- Development migration was NOT applied: the provider confirmation expired and a read-only recheck found no carvio_telemetry development schema.
- The source is reviewable and disabled; new unit tests are included. CI must validate the exact new commit.
- Development configuration, real isolated receipt/duplicate/rate/RLS tests, and the hosted Preview browser suite remain acceptance gates.
- PR stays draft. No production permission is requested.

Hosted QA access uses the deployment's short-lived shareable link to establish a Vercel cookie, rather than treating it as an automation bypass header. The credential is read on hidden stdin and never committed. All third-party requests, telemetry POSTs, unknown service paths, service workers and WebSockets are blocked during hosted acceptance; external source/ATS boundaries are explicit fixtures. The managed outbound proxy requires a certificate exception in the temporary QA browser; these UI checks do not validate public TLS certificates. The network-denial policy has a passing automated regression test. There are now 273 passing local unit tests.

Preview telemetry gateway (2026-12-02): carvio-dev Supabase has this migration applied. Only preview branch matanbahat-byte-patch-4 has the CARVIO_GUEST_* variables. Production has none.
