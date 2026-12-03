// Next-day reminder timing. Pure functions, no I/O.
import {RADAR_TIME_ZONE} from './job-radar-schedule.ts';
export const NEXT_STEP_MIN_DAYS_BETWEEN = 7;
const parts = (d: Date) => Object.fromEntries(new Intl.DateTimeFormat('en-US', {timeZone: RADAR_TIME_ZONE, year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit', hourCycle: 'h23'}).formatToParts(d).map(p => [p.type, p.value]));
export const israelDate = (d: Date): string | null => { if (!Number.isFinite(d.getTime())) return null; const p = parts(d); return `${p.year}-${p.month}-${p.day}`; };
const shiftDay = (ymd: string, days: number) => new Date(Date.parse(ymd + 'T12:00:00Z') + days * 86400000).toISOString().slice(0, 10);
// 09:00 to 09:14 Israel time, every day. Returns that day's date, otherwise null. Never catches up at another hour.
export function nextStepSlot(now: Date): string | null {
  if (!Number.isFinite(now.getTime())) return null;
  const p = parts(now);
  return p.hour === '09' && Number(p.minute) < 15 ? `${p.year}-${p.month}-${p.day}` : null;
}
// "Return reminder": the person was last active yesterday (Israel date) and has not come back today.
export function nextStepEligible(slot: string, lastSignInAt: string | null | undefined): boolean {
  if (!lastSignInAt) return false;
  const last = israelDate(new Date(lastSignInAt));
  return !!last && last === shiftDay(slot, -1);
}
