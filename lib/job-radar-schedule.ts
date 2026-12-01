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
  // Small delay window for best-effort cron; never catch up at a different hour.
  if (!days.includes(parts.weekday) || parts.hour!=='09' || Number(parts.minute)>=15) return null;
  return `${parts.year}-${parts.month}-${parts.day}`;
}
