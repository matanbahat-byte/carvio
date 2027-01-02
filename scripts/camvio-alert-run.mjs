// The daily CAMVIO alert run, as a command. It reads the records, builds the alerts,
// sends them through the one gated door, and writes one row per watch so a silent
// failure shows up. Dry run unless the mail switches and the approval are all set.
// Usage: node scripts/camvio-alert-run.mjs [--dry-run] [--limit 50]
import fs from 'node:fs';
import { runCamvioAlerts } from '../lib/camvio-alert-run.ts';
import { mailerooTransport, smtpConfigFromEnv } from '../lib/camvio-mail-transport.ts';
import { camvioMailMode } from '../lib/camvio-mail.ts';

const args = process.argv.slice(2);
const dryRun = args.includes('--dry-run');
const limitArg = args.indexOf('--limit');
const limit = limitArg > -1 ? Math.max(1, Math.min(500, Number(args[limitArg + 1]) || 50)) : 50;

const url = process.env.NEXT_PUBLIC_SUPABASE_URL || process.env.SUPABASE_URL || '';
const key = process.env.SUPABASE_SERVICE_ROLE_KEY || '';
const env = dryRun ? { ...process.env, CAMVIO_MAIL_LIVE: 'off' } : process.env;
if (!url || !key) {
  console.error('missing Supabase url or service role key');
  process.exit(2);
}
const headers = { apikey: key, Authorization: `Bearer ${key}`, 'content-type': 'application/json' };

async function rows(table, query = '') {
  const response = await fetch(`${url}/rest/v1/${table}?${query}`, { headers });
  if (!response.ok) throw new Error(`${table}: ${response.status}`);
  return response.json();
}

const inventory = JSON.parse(fs.readFileSync('data/nyc-openings.json', 'utf8'));
const now = Date.parse(inventory.checked) || Date.now();
const mode = camvioMailMode(env);
const watches = (await rows('camvio_alert_watches', `select=*&order=created_at.asc&limit=${limit}`)).map((row) => ({
  userId: row.user_id, watchId: row.id, label: row.label, email: row.email || '',
  query: row.query, since: row.since, sentUrls: row.sent_urls || [],
}));
const tags = (await rows('camvio_product_tags', 'select=*')).map((row) => ({ userId: row.user_id, product: row.product, taggedAt: row.tagged_at }));
const consents = (await rows('camvio_alert_consents', 'select=*&order=at.asc')).map((row) => ({ userId: row.user_id, product: row.product, consent: row.consent, at: row.at, source: row.source }));

const summary = await runCamvioAlerts(watches, {
  tags, consents, jobs: inventory.jobs, env, now,
  unsubscribeBase: `${process.env.CAMVIO_PUBLIC_URL || 'https://camvio.carviojobs.com'}/camvio/alerts/unsubscribe`,
  transport: smtpConfigFromEnv(env) ? mailerooTransport(env) : async () => { throw new Error('smtp_credentials_missing'); },
});

// The run history is written even in a dry run, marked as such, so the log tells the
// truth about what happened.
const at = new Date().toISOString();
const records = summary.results.map((result) => ({ watch_id: result.watchId, user_id: result.userId, outcome: mode.mode === 'live' ? result.outcome : `dry-run:${result.outcome}`, reason: result.reason, items: result.items ?? null }));
if (records.length) {
  const written = await fetch(`${url}/rest/v1/camvio_alert_runs`, { method: 'POST', headers: { ...headers, Prefer: 'return=minimal' }, body: JSON.stringify(records) });
  if (!written.ok) console.error(`run log write failed: ${written.status}`);
}
console.log(JSON.stringify({ at, mode: mode.mode, reason: mode.reason, ...summary, results: undefined }, null, 2));
