# Country activity

The admin report is at `/admin/country-activity`. It uses a dedicated country-report allowlist on the app's authentication database. The page defaults to Hebrew and accepts `?lang=en` and `day=YYYY-MM-DD`.

## Preview setup

1. Apply the guest funnel migration and `20261204203000_country_activity.sql` to the preview telemetry database.
2. On the preview branch, configure the existing `CARVIO_GUEST_SUPABASE_URL`, `CARVIO_GUEST_SUPABASE_ANON_KEY` and `CARVIO_GUEST_GATEWAY_KEY` for that database. The gateway key must match the existing telemetry configuration. Set `NEXT_PUBLIC_GUEST_ANALYTICS_ENABLED=true` and `NEXT_PUBLIC_COUNTRY_ACTIVITY_ENABLED=true` and rebuild.
3. Provision the confirmed preview account in `carvio_telemetry.country_report_admins` using a privileged database connection. Access is checked by `carvio_country_admin_access`. Verify guest visit, search, source open and save, then sign in with a preview account and verify signed-in activity. Verify an unprivileged account cannot read the report.

Use the corresponding production telemetry gateway and explicit deployment approval before enabling production. Preview writes and reads are scoped to the preview cohort.

## Interpretation

Counts use Israel calendar days. Guests are distinct browser identifiers, and signed-in users are distinct pseudonymous account keys per country and day. The same person can appear in both groups, or in multiple countries during a day. Actions count recorded events. A source open may be a click-out to a search destination. Signed-in geo is best effort after acknowledgement of the matching product event. Missing edge geography appears as unknown. Existing guest events have unknown geography and no historical country is inferred. The report measures visits and selected product actions. Confirmed registrations require separate attribution.
