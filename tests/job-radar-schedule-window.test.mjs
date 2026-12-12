// Boundary proof for the radar send window, due-day and consent-version logic, with exact UTC
// instants so Jerusalem winter (UTC+2) AND summer daylight-saving (UTC+3) are both pinned.
// This is the timing layer the hosted G2 proof cannot exercise outside 09:00-10:30 Jerusalem.
import test from 'node:test';
import assert from 'node:assert/strict';
import { radarScheduleSlot, radarWindowState, radarDueToday, radarConsentCovers } from '../lib/job-radar-schedule.ts';

const at = iso => new Date(iso);

test('window: winter boundaries are 07:00:00Z inclusive to 08:30:00Z exclusive (09:00-10:29 Jerusalem)', () => {
  assert.equal(radarWindowState(at('2026-12-13T06:59:59Z')), 'before');
  assert.equal(radarWindowState(at('2026-12-13T07:00:00Z')), 'in');   // 09:00:00 IST
  assert.equal(radarWindowState(at('2026-12-13T08:29:59Z')), 'in');   // 10:29:59 IST
  assert.equal(radarWindowState(at('2026-12-13T08:30:00Z')), 'after'); // 10:30:00 IST, hard cutoff
});

test('window: daylight-saving boundaries are 06:00:00Z to 07:30:00Z (same 09:00-10:29 Jerusalem local)', () => {
  assert.equal(radarWindowState(at('2026-07-15T05:59:59Z')), 'before');
  assert.equal(radarWindowState(at('2026-07-15T06:00:00Z')), 'in');
  assert.equal(radarWindowState(at('2026-07-15T07:29:59Z')), 'in');
  assert.equal(radarWindowState(at('2026-07-15T07:30:00Z')), 'after');
});

test('slot: due fixture gets the Jerusalem date inside the window on winter and DST dates, never outside', () => {
  assert.equal(radarScheduleSlot(at('2026-12-13T07:00:00Z'), 7), '2026-12-13'); // Sunday 09:00 IST
  assert.equal(radarScheduleSlot(at('2026-07-15T06:00:00Z'), 7), '2026-07-15'); // Wednesday 09:00 IDT
  assert.equal(radarScheduleSlot(at('2026-12-13T08:30:00Z'), 7), null);         // after cutoff
  assert.equal(radarScheduleSlot(at('2026-12-13T06:59:59Z'), 7), null);         // before window
});

test('due: daily (7) is due every day, 3/week is due Sun/Tue/Thu only, weekly (1) is Sunday only', () => {
  assert.equal(radarDueToday(at('2026-12-13T07:00:00Z'), 7), true);  // Sunday
  assert.equal(radarDueToday(at('2026-12-12T07:00:00Z'), 7), true);  // Saturday
  assert.equal(radarDueToday(at('2026-12-12T07:00:00Z'), 3), false); // Saturday: NOT due (the Dec 11 miss)
  assert.equal(radarDueToday(at('2026-12-13T07:00:00Z'), 3), true);  // Sunday
  assert.equal(radarDueToday(at('2026-12-14T07:00:00Z'), 3), false); // Monday
  assert.equal(radarDueToday(at('2026-12-15T07:00:00Z'), 3), true);  // Tuesday
  assert.equal(radarDueToday(at('2026-12-13T07:00:00Z'), 1), true);  // Sunday weekly
  assert.equal(radarDueToday(at('2026-12-14T07:00:00Z'), 1), false);
});

test('consent: v1 covers only 2/3-per-week, v2 covers only daily/weekly, never crossed', () => {
  assert.equal(radarConsentCovers('job-radar-v1', 3), true);
  assert.equal(radarConsentCovers('job-radar-v1', 2), true);
  assert.equal(radarConsentCovers('job-radar-v1', 7), false);
  assert.equal(radarConsentCovers('job-radar-v2', 7), true);
  assert.equal(radarConsentCovers('job-radar-v2', 1), true);
  assert.equal(radarConsentCovers('job-radar-v2', 3), false);
  assert.equal(radarConsentCovers('anything-else', 7), false);
});
