import test from 'node:test';
import assert from 'node:assert/strict';
import { silenceDays, SILENCE_REMINDER_DAYS } from '../lib/silence-clock.ts';

const day = 86_400_000;
const now = Date.parse('2027-01-01T12:00:00.000Z');

test('silence counts from the later of the applied date and the last activity', () => {
  assert.equal(silenceDays({ appliedDate: '2026-12-23T12:00:00.000Z' }, now), 9);
  assert.equal(silenceDays({ appliedDate: '2026-12-01T12:00:00.000Z', lastActivityAt: '2026-12-25T12:00:00.000Z' }, now), 7);
});

test('a missing or unreadable date yields no silence line rather than a zero', () => {
  assert.equal(silenceDays({ appliedDate: '' }, now), null);
  assert.equal(silenceDays({ appliedDate: 'not a date' }, now), null);
});

test('the reminder waits a week', () => {
  assert.equal(SILENCE_REMINDER_DAYS, 7);
  assert.equal(silenceDays({ appliedDate: '2026-12-30T12:00:00.000Z' }, now) < SILENCE_REMINDER_DAYS, true);
});
