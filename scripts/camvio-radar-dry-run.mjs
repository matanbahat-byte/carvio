// Job Radar, dry run. It prints the digests a live run would send and sends
// nothing: there is no transport, no recipient and no live switch in this build.
// Run: node scripts/camvio-radar-dry-run.mjs [--since 2026-12-20]
import fs from 'node:fs';
import { CAMVIO_UNIVERSITIES } from '../lib/camvio-universities.ts';
import { planRadarRun } from '../lib/camvio-radar.ts';

const arg = process.argv.indexOf('--since');
const since = arg > -1 ? process.argv[arg + 1] : new Date(Date.now() - 7 * 864e5).toISOString().slice(0, 10);
const inventory = JSON.parse(fs.readFileSync('data/nyc-openings.json', 'utf8'));
const now = Date.parse(inventory.checked) || Date.now();

// One watch per pilot campus, on the degree its page leads with, exactly as a
// student who saved that search would have set it up.
const watches = CAMVIO_UNIVERSITIES.map((campus) => ({
  id: `campus-${campus.slug}`,
  label: `${campus.short} · ${campus.majors[0]}`,
  query: { degree: campus.majors[0], area: campus.area, studentsOnly: true },
  since,
}));

const plan = planRadarRun(watches, inventory.jobs, now);
console.log(JSON.stringify({
  mode: plan.mode, checked: inventory.checked, since,
  watches: watches.length, wouldSend: plan.wouldSend, skippedEmpty: plan.skippedEmpty,
}, null, 2));
for (const digest of plan.digests) {
  console.log(`\n${digest.label} — ${digest.total} new`);
  console.log(`  subject: ${digest.subject}`);
  for (const item of digest.items.slice(0, 3)) console.log(`  · ${item.title} — ${item.company} (${item.location}) ${item.date} [${item.level}]`);
}
console.log('\nNo email was sent: CAMVIO_RADAR_LIVE is not set and this script has no transport.');
