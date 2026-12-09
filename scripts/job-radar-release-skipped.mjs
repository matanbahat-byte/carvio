// One-off ops step (owner-approved 2026-12-09): release TODAY's live Job Radar dispatch
// rows for the two new subscribers only, so one late live run can reach them.
// v3: after the first late dispatch attempt the two new users also hold 'failed' rows on
// today's slot (gmail identity fix landed after); release those 'failed' rows the same way.
// Matan's and the internal test account's rows are protected by email lookup and never touched.
// v2: DELETE is not granted to service_role on this table by design (dispatch rows are
// immutable via the API), so release the (user_id, slot_date, mode) claim with a guarded
// UPDATE instead: slot_date moves to a sentinel and the original slot is kept in `reason`.
// v4: the 'skipped' rows already sit at the 1970-01-01 sentinel (v2 run), and
// unique(user_id, slot_date, mode) forbids a second row there per user, so the
// 'failed' rows move to a distinct 1970-01-02 sentinel.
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
const SENTINEL = '1970-01-01';
const FAILED_SENTINEL = '1970-01-02'; // distinct from SENTINEL: v2 already parked the skipped rows there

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
  .select('id,user_id,slot_date,state,reason')
  .eq('mode', 'live')
  .in('state', ['skipped', 'failed'])
  .gte('created_at', since);
if (e1) throw new Error('read_failed');

const targets = todays.filter(r => !keep.includes(r.user_id));
const beforeTotal = todays.length;
const distinctSlots = [...new Set(todays.map(r => r.slot_date))];

console.log(JSON.stringify({ since, liveRowsToday: beforeTotal, protectedRows: beforeTotal - targets.length, targets: targets.length, distinctSlots: distinctSlots.length, states: [...new Set(todays.map(r => r.state))] }));

// Hard guards: today must hold exactly 5 rows (owner 'skipped' + each new user's 'skipped' and
// 'failed'), exactly 4 are targets, and the only slots are today's live slot and the sentinel.
if (beforeTotal !== 5 || targets.length !== 4 || distinctSlots.length !== 2 || !distinctSlots.includes(SENTINEL)) {
  console.error('GUARD FAILED - unexpected row shape; nothing updated');
  process.exit(1);
}
const todaySlot = distinctSlots.find(s => s !== SENTINEL);
const releasable = targets.filter(r => r.state === 'failed' && r.slot_date === todaySlot);
if (releasable.length !== 2 || targets.filter(r => r.slot_date === todaySlot).length !== 2) {
  console.error('GUARD FAILED - releasable row shape; nothing updated');
  process.exit(1);
}

for (const row of releasable) {
  const { error: e2 } = await db
    .from('job_radar_dispatches')
    .update({
      slot_date: FAILED_SENTINEL,
      reason: `${row.reason || 'failed'} | live-slot ${todaySlot} released 2026-12-09 (owner-approved late dispatch)`,
    })
    .eq('id', row.id)
    .eq('state', 'failed')
    .eq('mode', 'live');
  if (e2) throw new Error('update_failed');
}

const { data: after, error: e3 } = await db
  .from('job_radar_dispatches')
  .select('id,user_id')
  .eq('mode', 'live')
  .eq('slot_date', todaySlot);
if (e3) throw new Error('postcheck_read_failed');
const { data: moved, error: e4 } = await db
  .from('job_radar_dispatches')
  .select('id,slot_date')
  .in('id', releasable.map(r => r.id));
if (e4) throw new Error('postcheck_read_failed');

console.log(JSON.stringify({ updated: releasable.length, liveRowsOnTodaySlot: after.length, thoseAreProtected: after.every(r => keep.includes(r.user_id)), movedToSentinel: moved.filter(r => r.slot_date === FAILED_SENTINEL).length }));

if (after.length !== 1 || !after.every(r => keep.includes(r.user_id)) || moved.filter(r => r.slot_date === FAILED_SENTINEL).length !== 2) {
  console.error('POST-CHECK FAILED');
  process.exit(1);
}
console.log('OK: released exactly 2 failed live dispatches; owner row intact');
