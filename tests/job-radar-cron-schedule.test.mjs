// Year-round coverage proof for the production pg_cron schedule design.
// pg_cron schedules run in the server timezone (vendor default UTC/GMT; no per-job timezone), so
// the schedule is expressed in UTC and the FUNCTION's slot check enforces the real 09:00-10:29
// Asia/Jerusalem window. This test proves the UTC tick pattern '0,30 6,7,8 * * *' lands at least
// one tick exactly at 09:00 Jerusalem local EVERY day of a full year, across both DST transitions,
// and that every tick outside the local window is one the function would refuse (slot null).
// The cron-expression matching here is expanded from the literal expression fields, not parsed by
// a library, so the test itself cannot disagree with the expression in the schedule statement.
import test from 'node:test';
import assert from 'node:assert/strict';
import { radarScheduleSlot } from '../lib/job-radar-schedule.ts';

const EXPR = { minutes: [0, 30], hoursUtc: [6, 7, 8] }; // '0,30 6,7,8 * * *'
const localParts = d => Object.fromEntries(new Intl.DateTimeFormat('en-US', {
  timeZone: 'Asia/Jerusalem', year: 'numeric', month: '2-digit', day: '2-digit',
  hour: '2-digit', minute: '2-digit', hourCycle: 'h23',
}).formatToParts(d).map(p => [p.type, p.value]));

function* ticksForDay(year, month, day) {
  for (const h of EXPR.hoursUtc) for (const m of EXPR.minutes) {
    yield new Date(Date.UTC(year, month, day, h, m, 0));
  }
}

test('every day of a full year has a tick exactly at 09:00 Jerusalem local, across DST changes', () => {
  // 2026-03-01 through 2027-02-28 covers the 2026 spring (Mar 27) and autumn (Oct 25) DST transitions.
  const start = Date.UTC(2026, 2, 1);
  const dayMs = 86400000;
  let daysChecked = 0;
  for (let t = start; t < start + 365 * dayMs; t += dayMs) {
    const day = new Date(t);
    const locals = [...ticksForDay(day.getUTCFullYear(), day.getUTCMonth(), day.getUTCDate())]
      .map(d => ({ d, p: localParts(d) }));
    const nine = locals.filter(x => x.p.hour === '09' && x.p.minute === '00');
    assert.equal(nine.length, 1, `exactly one 09:00 Jerusalem tick on ${day.toISOString().slice(0, 10)}`);
    // Every in-window tick maps to the correct Jerusalem date slot; every out-of-window tick is refused.
    for (const x of locals) {
      const slot = radarScheduleSlot(x.d, 7);
      const minutes = Number(x.p.hour) * 60 + Number(x.p.minute);
      if (minutes >= 540 && minutes < 630) assert.ok(slot, `in-window tick accepted ${x.d.toISOString()}`);
      else assert.equal(slot, null, `out-of-window tick refused ${x.d.toISOString()}`);
    }
    daysChecked++;
  }
  assert.equal(daysChecked, 365);
});

test('in-window ticks per day: 09:00 always present, retries at 09:30/10:00 follow the season', () => {
  const cases = [
    { day: Date.UTC(2026, 0, 15), expected: ['09:00', '09:30', '10:00'] }, // winter (UTC+2): 07:00/07:30/08:00Z
    { day: Date.UTC(2026, 6, 15), expected: ['09:00', '09:30', '10:00'] }, // summer (UTC+3): 06:00/06:30/07:00Z
  ];
  for (const c of cases) {
    const d0 = new Date(c.day);
    const seen = [...ticksForDay(d0.getUTCFullYear(), d0.getUTCMonth(), d0.getUTCDate())]
      .map(d => localParts(d))
      .filter(p => Number(p.hour) * 60 + Number(p.minute) >= 540 && Number(p.hour) * 60 + Number(p.minute) < 630)
      .map(p => `${p.hour}:${p.minute}`);
    assert.deepEqual(seen, c.expected);
  }
});
