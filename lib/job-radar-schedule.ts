export const RADAR_SENDER = 'carvio.team@gmail.com';
export const RADAR_TIME_ZONE = 'Asia/Jerusalem';
// Existing settings store frequency only. Two/week uses Sunday + Thursday.
// Consent v1 covers the legacy 2/3-per-week slots; v2 covers the daily (7) and weekly (1) choices.
export const RADAR_CONSENT_V1 = 'job-radar-v1';
export const RADAR_CONSENT_V2 = 'job-radar-v2';
export function radarConsentCovers(version: string, frequency: number): boolean {
  return (version === RADAR_CONSENT_V1 && (frequency === 2 || frequency === 3)) || (version === RADAR_CONSENT_V2 && (frequency === 1 || frequency === 7));
}
export const radarConsentAccepted = (version: string) => version === RADAR_CONSENT_V1 || version === RADAR_CONSENT_V2;
export function radarScheduleSlot(now: Date, frequency: number): string | null {
  if (!Number.isFinite(now.getTime()) || ![1,2,3,7].includes(frequency)) return null;
  const parts = Object.fromEntries(new Intl.DateTimeFormat('en-US',{timeZone:RADAR_TIME_ZONE,year:'numeric',month:'2-digit',day:'2-digit',weekday:'short',hour:'2-digit',minute:'2-digit',hourCycle:'h23'}).formatToParts(now).map(p=>[p.type,p.value]));
  const days = frequency===7 ? ['Sun','Mon','Tue','Wed','Thu','Fri','Sat'] : frequency===1 ? ['Sun'] : frequency===2 ? ['Sun','Thu'] : ['Sun','Tue','Thu'];
  // Bounded catch-up for best-effort cron: 09:00 to 10:29 Jerusalem only, never later in the day.
  const minutes = Number(parts.hour) * 60 + Number(parts.minute);
  if (!days.includes(parts.weekday) || minutes < RADAR_WINDOW_START_MIN || minutes >= RADAR_WINDOW_END_MIN) return null;
  return `${parts.year}-${parts.month}-${parts.day}`;
}
export const RADAR_WINDOW_START_MIN = 9 * 60;
export const RADAR_WINDOW_END_MIN = 10 * 60 + 30;
// The last sender tick on the JobFlow rail (cron '2,12,20 7 * * *' UTC = 09:02, 09:12, 09:20 Jerusalem).
// A subscriber who consented after this tick cannot be served that day, so a later same-day signup is
// not a missed delivery. Read-only consumers (the watchdog) use this; the send window itself is unchanged.
export const RADAR_LAST_DISPATCH_MIN = 9 * 60 + 20;
// True while a later tick of the same morning can still run. The primary rail ticks at 09:02, 09:12
// and 09:20, so a run that stops before 09:20 leaves unclaimed users to a tick that follows.
export function radarLaterDispatchTickRemains(now: Date): boolean {
  const parts = Object.fromEntries(new Intl.DateTimeFormat('en-US',{timeZone:RADAR_TIME_ZONE,hour:'2-digit',minute:'2-digit',hourCycle:'h23'}).formatToParts(now).map(p=>[p.type,p.value]));
  return Number(parts.hour) * 60 + Number(parts.minute) < RADAR_LAST_DISPATCH_MIN;
}
export function radarWindowState(now: Date): 'before' | 'in' | 'after' {
  const parts = Object.fromEntries(new Intl.DateTimeFormat('en-US',{timeZone:RADAR_TIME_ZONE,hour:'2-digit',minute:'2-digit',hourCycle:'h23'}).formatToParts(now).map(p=>[p.type,p.value]));
  const minutes = Number(parts.hour) * 60 + Number(parts.minute);
  return minutes < RADAR_WINDOW_START_MIN ? 'before' : minutes < RADAR_WINDOW_END_MIN ? 'in' : 'after';
}
export function radarDueToday(now: Date, frequency: number): boolean {
  const wd = new Intl.DateTimeFormat('en-US',{timeZone:RADAR_TIME_ZONE,weekday:'short'}).format(now);
  const days = frequency===7 ? ['Sun','Mon','Tue','Wed','Thu','Fri','Sat'] : frequency===1 ? ['Sun'] : frequency===2 ? ['Sun','Thu'] : frequency===3 ? ['Sun','Tue','Thu'] : [];
  return days.includes(wd);
}
export function radarJerusalemDate(now: Date): string {
  const p = Object.fromEntries(new Intl.DateTimeFormat('en-US',{timeZone:RADAR_TIME_ZONE,year:'numeric',month:'2-digit',day:'2-digit'}).formatToParts(now).map(x=>[x.type,x.value]));
  return `${p.year}-${p.month}-${p.day}`;
}
