# CARVIO product tour

The homepage tour uses four local 25-second MP4s. Chromium recorded CARVIO's actual Search First screens, not a mock product UI. Capture provenance: `f7e61531bb6ed73a616ea57e91ff43972ec41e42`. The deployed tour does not require that commit or PR #319; the current homepage puts it below the free-search note. In the redesigned homepage, the intended mount is `<HomeProductDemo language={language} />` immediately after `data-home-section="free-search"` and before `data-home-section="quick-search"`.

## Re-record

Use Node 22+, Chromium, Playwright, FFmpeg/ffprobe, and the Noto Sans Hebrew font. Build in a disposable local checkout of the real product, not an existing user environment and not the integration worktree. Copy the two demo scripts outside the disposable checkout or refer to their absolute paths. Install the checkout's packages and Playwright separately if necessary. Set `CARVIO_PLAYWRIGHT_MODULE` to the absolute Playwright ESM module when Playwright is not installed alongside the demo scripts. `CARVIO_CHROME` may point to a locally installed Chromium executable. Do not copy `.env` files or credentials into the recording checkout.

```sh
node /path/record-carvio-demo.mjs fixture /path/disposable-checkout /tmp/carvio-takes --disposable
cd /path/disposable-checkout
CARVIO_LOCAL_PREVIEW_CONTEXT=development CARVIO_REVIEW_JOB_FIXTURE=1 NEXT_TELEMETRY_DISABLED=1 npm run build
node /path/record-carvio-demo.mjs record "$PWD" /tmp/carvio-takes
node /path/render-carvio-demo.mjs /tmp/carvio-takes public/carvio-summit.mp4 /tmp/carvio-finished
```

The recorder requires the explicit sample inventory, serves on loopback, uses a fresh storage context per take, permits only local GETs outside the app's mutation APIs, and uses `demo@example.test` without pressing Submit. The render script adds an original synthesized music bed with no outside samples. The text and the product actions make sense without music. Check all four durations and aspect ratios with ffprobe and inspect the start, middle, end and close controls in a browser; confirm no video requests occur before opening the tour.

## Metrics

`view` is first playback, `completion` is ending after watching at least 90%, and `abandonment` is closing or leaving after playback but before completion. Searches and new signups within 30 minutes are attributed once each in the same tab. A new signup is based on the auth account creation time being on or after the viewing; logging into an older account does not count. A different browser/tab or cleared storage does not guarantee attribution. No IDs, search terms, email, URLs or referrers are written to event counts. DNT/GPC are honored. The endpoint is off by default. Before enabling it, review and apply the candidate migration only in an approved environment, then set `CARVIO_DEMO_METRICS_ENABLED=true` with the existing guest gateway configured. Test counts are separate from production. Do not enable production without approval.
