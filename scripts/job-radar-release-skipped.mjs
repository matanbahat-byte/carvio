// One-off ops step (owner-approved 2026-12-09): release TODAY's 'skipped' live Job Radar
// dispatch rows for the two new subscribers only, so one late live run can reach them.
// Matan's and the internal test account's rows are protected by email lookup and never touched.
// Prints COUNTS ONLY - no user identifiers in logs (public repo).
import { createClient } from '@supabase/supabase-js';

const url = process.env.RADAR_SUPABASE_URL;
const key = process.env.RADAR_SUPABASE_SERVICE_ROLE_KEY;
if (!url || !key) { console.error('missing env'); process.exit(1); }
const db = createClient(url, key, { auth: { persistSession: false } });

// Israel-local calendar day bounds in UTC (IST is UTC+2 in December).
const now = new Date();
const istNow = new Date(now.getTime() + 2 * 3_600_000);
const istMidnightUtcMs = Date.UTC(istNow.getUTCFullYear(), istNow.getUTCMonth(), istNow.getUTCDate()) - 2 * 3_600_000;
const since = new Date(istMidnightUtcMs).toISOString();

const PROTECTED = ['matanbahat@gmail.com', 'carvio.team@gmail.com'];

async function protectedIds() {
  const ids = new Set();
  let page = 1;
  for (;;) {
    const { data, error } = await db.auth.admin.listUsers({ page, perPage: 1000 });
    if (error) throw new Error('user_lookup_failed');
    for (const u of data.users) if (u.email && PROTECTED.includes(u.email.toLowerCase())) ids.add(u.id);
    if (data.users.length < 1000) break;
    page++;
  }
  if (ids.size === 0) throw new Error('protected_user_not_found');
  return [...ids];
}

const keep = await protectedIds();

const { data: todays, error: e1 } = await db
  .from('job_radar_dispatches')
  .select('id,user_id')
  .eq('mode', 'live')
  .eq('state', 'skipped')
  .gte('created_at', since);
if (e1) throw new Error('read_failed');

const targets = todays.filter(r => !keep.includes(r.user_id));
const beforeTotal = todays.length;
const { count: tableBefore } = await db.from('job_radar_dispatches').select('id', { count: 'exact', head: true });

console.log(JSON.stringify({ since, skippedLiveToday: beforeTotal, protectedSkipped: beforeTotal - targets.length, targets: targets.length, tableBefore }));

// Hard guards: today must hold exactly 3 skipped live rows (owner + 2 new users); exactly 2 are targets.
if (beforeTotal !== 3 || targets.length !== 2) {
  console.error('GUARD FAILED - unexpected row shape; nothing deleted');
  process.exit(1);
}

const ids = targets.map(r => r.id);
const { error: e2 } = await db.from('job_radar_dispatches').delete().in('id', ids);
if (e2) throw new Error('delete_failed');

const { data: after } = await db
  .from('job_radar_dispatches')
  .select('id,user_id')
  .eq('mode', 'live')
  .eq('state', 'skipped')
  .gte('created_at', since);
const { count: tableAfter } = await db.from('job_radar_dispatches').select('id', { count: 'exact', head: true });

console.log(JSON.stringify({ deleted: ids.length, remainingSkippedLiveToday: after.length, remainingAreProtected: after.every(r => keep.includes(r.user_id)), tableAfter }));

if (after.length !== 1 || !after.every(r => keep.includes(r.user_id)) || tableBefore - tableAfter !== 2) {
  console.error('POST-CHECK FAILED');
  process.exit(1);
}
console.log('OK: released exactly 2 skipped live dispatches; owner row intact');
