# Signup funnel rehearsal / הרצת בדיקה למשפך ההרשמה

This draft only captures a short-lived browser trace on localhost during development, with both existing advanced analytics switches enabled. Deployed builds remain inert even if the switches are set. There is no analytics endpoint, database writer, deployment configuration change or Job Radar integration. Existing analytics events and both languages' UI stay unchanged.

הטיוטה מתעדת זמנית בדפדפן מקומי בלבד, ורק במצב פיתוח עם שני הדגלים הקיימים. אין כתיבה לאנליטיקה, שינויים בהגדרות הפריסה או שינוי בממשק בעברית ובאנגלית. אין להפעיל דגלים בפרודקשן בעקבות הטיוטה.

| Milestone | Evidence and limits |
| --- | --- |
| Signup CTA Viewed | Home signup control or post-save offer at least half in view in a visible tab. Once per placement in the trace. |
| Signup CTA Clicked | Direct interaction on the home control or entry into the post-save sign-in options. Once per placement. |
| Signup Started; Authentication Method Selected | Explicit sign-in submission or Google tap on an instrumented surface. Identity is unknown here. |
| Google OAuth Started | Attempt at the Auth SDK request. |
| Google OAuth Completed | Existing callback successfully exchanges the code and returns an eligible Google identity hint for the matching local attempt. This does not prove a new account. A different tab/device may lose the join. |
| Confirmation Email Requested | Auth SDK email-link request, before the SDK returns. Since the same form serves existing accounts, this is request intent, not proof of a new-account confirmation send. |
| Confirmation Email Accepted by Provider | Trusted confirmation-only provider receipt. Contract tested; no ingestion in this draft. A successful client request, a recovery/login send, or acceptance without inbox delivery does not prove verification. |
| Email Verified; Signup Completed | First verification on a newly registered email account, or creation of a verified Google account for completion. Trusted registration-transition contract tested; no database trigger or live binding in this draft. Session refresh, existing-account sign-in, unknown cohort and repeated confirmation do not count as new signups. |
| Signup Failed | Allowlisted local attempt or matching callback outcome. Network, rate limit, expired link, cancellation, storage, invalid email, callback failure, Auth unavailable, or unknown. Browser abandonment is not a failure event. |
| First Meaningful Action | First successful application addition in the same signed-in tab after a matching exchange. Excludes guest saves and duplicate existing-item opens. Cohort remains unknown until trusted registration is connected. |

The trace stores fixed labels, a local timestamp, and a random attempt nonce only. No emails, account IDs, profile fields, callback codes, provider IDs, raw errors, or application details are recorded. It uses session storage (30-minute logical lifetime, up to 40 rows), not a durable delivery queue. Reload/response duplicates are suppressed; retries after failure or after an accepted link request are separate attempts. Same-tab only: incomplete traces must not be counted as completed or failed. Early anonymous impressions cannot identify a test user. The existing internal-account filter discards the local trace once the address is known; future hosted QA must define and verify any additional account exclusions. Demo mode, GPC and DNT suppress browser instrumentation.

Before enabling a hosted pilot, approve the consent and retention policy, trusted registration and provider connections, durable idempotency, test-account exclusions and an OFF rollback. Verify coverage separately for each milestone and cohort so unknown is never reported as zero. Verify the actual new/existing Google and email paths, repeated callbacks/resends, provider rejection vs acceptance and delayed verification in isolated Auth. Do not enable collection or deploy this draft to run that pilot.

לפני פיילוט: לאשר פרטיות ושמירת נתונים, סינון חשבונות בדיקה, מקורות מאומתים בצד השרת ומניעת ספירה כפולה. לבדוק הרשמה וכניסה בנפרד ב-Google ובמייל, עם דרך לכבות את האיסוף. אין לפרש שלב שלא נמדד כאפס.
