import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';

// The brief lists 18 funnel stages. Four of them are not client events at all, and inventing an
// event for each would have created a second source of truth. Three are already facts elsewhere:
//   zero_results       <- advanced_search_facts.total_count = 0 (already in the report)
//   email_verified     <- auth.users.email_confirmed_at
//   radar_subscription <- public.job_radar_preferences (enabled + consented_at)
// This pins the two that the daily report was missing.

const report = await readFile(new URL('../supabase/reports/p0_daily_report.sql', import.meta.url), 'utf8');

test('email verification comes from auth, not from a client event', () => {
  assert.match(report, /select \(email_confirmed_at at time zone 'Asia\/Jerusalem'\)::date as d\s+from auth\.users where email_confirmed_at is not null/);
  assert.match(report, /'email_verified' as metric/);
});

test('a Radar subscription is the consent row, not a parallel event', () => {
  assert.match(report, /from public\.job_radar_preferences where consented_at is not null and enabled/);
  assert.match(report, /'radar_subscriptions' as metric/);
});

test('both stages appear in the report output', () => {
  assert.match(report, /select 'account', metric, today, yesterday, last7, prev7 from av_metric/);
  assert.match(report, /select 'radar', metric, today, yesterday, last7, prev7 from rs_metric/);
});

test('the report stays a single read-only statement', () => {
  const statements = report.split(';').map(part => part.trim()).filter(Boolean);
  assert.equal(statements.length, 1, 'the report must stay one statement so it can run as a read-only query');
  assert.doesNotMatch(report, /\b(insert|update|delete|alter|create)\b/i);
});
