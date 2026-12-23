# CARVIO WhatsApp channel card

The card is in the signed-in workspace Overview, below the job-search form. It does not render on the public landing page, on another workspace tab, in demo, or for a guest. A newly created account gets the same card on its first Overview after sign-up (within 24 hours), with a "skip" label on the close button. This counts as the first display, not a second card. The links open WhatsApp; sharing requires the visitor to pick a recipient and send.

The existing workspace access gate allows only one account to open that workspace in a browser. The banner stores only the last display and close times in localStorage. It is eligible again seven days after display, or 30 days after closing, whichever is later. It does not sync this preference to other browsers/devices. Local data reset also clears it. When storage is unavailable, the banner stays hidden rather than repeatedly reappearing.

## Analytics and release

The client emits the view when at least half of the card is in view. It sends only an allowlisted event name to the existing `/api/guest-events` route, omitting credentials and referrer. DNT/GPC opt-outs and the existing guest telemetry switch are honored. This is intentionally not passed through signed-in product analytics or linked to a guest visitor. The existing guest telemetry gateway aggregates counts by Israel calendar day, name and Preview/production, excluding banner events from guest and active-user counts. It retains no event rows or account, visitor, device, country, full URL, or IP in the counts. As in the existing gateway, a short-lived keyed bucket in `carvio_telemetry.limits` limits requests; the raw IP is never stored.

Apply `supabase/migrations/20261223070000_whatsapp_banner_counts.sql` to the intended telemetry database only after environment and permission checks (disposable/Preview first, production only with separate go-ahead). The card still works if analytics is disabled or the gateway is not available. Given an authorized DB reporting connection, the count query is:

```sql
select day, event_name, total
from carvio_telemetry.whatsapp_banner_daily
where not is_test
order by day desc, event_name;
```

No new service, plan or dependency. Joining, clicking Share and dismissing can be counted; a completed WhatsApp follow or share cannot be observed from CARVIO.

## Local verification

- `npm test`
- Build with `NEXT_PUBLIC_SUPABASE_URL=https://cloud-fixture.invalid NEXT_PUBLIC_SUPABASE_ANON_KEY=isolated-fixture-anon-key NEXT_PUBLIC_GUEST_ANALYTICS_ENABLED=true npm run build` and start the build on `127.0.0.1:3120`. Run `node tests/whatsapp-channel-banner-browser.mjs` with the same development-only Playwright setup as the other browser tests. It uses synthetic auth and mocks WhatsApp destinations and outbound telemetry, so no real account, share, or measurement is used.
- `node tests/whatsapp-channel-banner-database.mjs` with the same disposable PGlite setup as the other database tests.
