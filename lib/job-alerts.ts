// Job alert signup choices. Daily/weekly are stored in the existing frequency_per_week column (7 or 1).
export const ALERT_CONSENT_VERSION = 'job-radar-v2';
export const ALERT_PENDING_KEY = 'carvio.job-alerts.pending.v1';
export const ALERT_FREQUENCIES = [7, 1] as const;
export type AlertFrequency = 7 | 1;
export function alertFrequencyLabel(frequency: number, he: boolean): string {
  if (frequency === 7) return he ? 'כל יום' : 'Every day';
  if (frequency === 1) return he ? 'פעם בשבוע' : 'Once a week';
  if (frequency === 2) return he ? 'פעמיים בשבוע' : 'Twice a week';
  if (frequency === 3) return he ? '3 פעמים בשבוע' : '3 times a week';
  return he ? 'לפי ההעדפות שנשמרו' : 'As saved';
}
export type PendingAlert = { role: string; country: string; city: string; frequency: AlertFrequency };
const clean = (v: unknown) => (typeof v === 'string' ? v.trim().slice(0, 120) : '');
// Pending choices only prefill the form after sign-in. They are never consent.
export function parsePendingAlert(raw: string | null): PendingAlert | null {
  if (!raw) return null;
  try {
    const v = JSON.parse(raw) as Record<string, unknown>;
    const role = clean(v.role), country = clean(v.country);
    if (!role || !country || (v.frequency !== 7 && v.frequency !== 1)) return null;
    return { role, country, city: clean(v.city), frequency: v.frequency };
  } catch { return null; }
}
