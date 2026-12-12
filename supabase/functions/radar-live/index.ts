// Supabase Edge Function entry for the Job Radar sender. Mirrors scripts/job-radar-live-prod.mjs,
// replacing the GitHub Actions trigger with an authenticated HTTP call from Supabase pg_cron.
// Dry-run by default; live requires RADAR_LIVE_ENABLED=yes-send-real-email in the function's secrets.
// All data modes fail closed unless RADAR_EXPECTED_PROJECT_REF pins the deployed credentials
// (see lib/job-radar-edge.ts); dry-run additionally touches only RADAR_PROBE_USER_IDS accounts
// whose email matches RADAR_PROBE_EMAIL_PREFIX. The run composition lives in
// lib/job-radar-edge-run.ts so the real path is testable in Node with fakes.
import {createClient} from '@supabase/supabase-js';
import {radarEdgeHandle} from '../../../lib/job-radar-edge.ts';
import {createEdgeRun} from '../../../lib/job-radar-edge-run.ts';

const env = (key: string) => Deno.env.get(key);
const run = createEdgeRun((url, key) => createClient(url, key, {auth: {persistSession: false, autoRefreshToken: false}}), env, {verifyApplications: true});

Deno.serve(request => radarEdgeHandle(request, env, run));
