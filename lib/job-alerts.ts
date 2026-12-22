// Job alert signup choices. Daily/weekly are stored in the existing frequency_per_week column (7 or 1).
export const ALERT_CONSENT_VERSION = 'job-radar-v2';
// One-click join from the post-search offer uses the 2-3 per week cadence. The save RPC pairs
// 2/3 per week with the v1 consent statement and daily/weekly with v2 (migration 20261201100000).
export const ONE_CLICK_ALERT_FREQUENCY = 3;
export function consentVersionForFrequency(frequency: number): string {
  return frequency === 2 || frequency === 3 ? 'job-radar-v1' : ALERT_CONSENT_VERSION;
}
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
export type PendingAlert = { role: string; country: string; city: string; frequency: 1 | 2 | 3 | 7 };
const clean = (v: unknown) => (typeof v === 'string' ? v.trim().slice(0, 120) : '');
// Pending choices only prefill the form after sign-in. They are never consent.
export function parsePendingAlert(raw: string | null): PendingAlert | null {
  if (!raw) return null;
  try {
    const v = JSON.parse(raw) as Record<string, unknown>;
    const role = clean(v.role), country = clean(v.country);
    if (!role || !country || (v.frequency !== 7 && v.frequency !== 1 && v.frequency !== 2 && v.frequency !== 3)) return null;
    return { role, country, city: clean(v.city), frequency: v.frequency as PendingAlert['frequency'] };
  } catch { return null; }
}

export const ALERT_REVIEW_KEY = 'carvio.job-alert-review.v1';
const ALERT_REVIEW_TTL = 45 * 60_000;
const alertFields = ['role', 'country', 'city', 'workModel', 'seniority', 'employmentType'] as const;
type AlertFields = Record<typeof alertFields[number], string>;
export function readAlertReview(raw: string | null, now = Date.now()): { criteria: AlertFields; search?: Pick<AlertFields, "role" | "country" | "city">; frequency: 1 | 2 | 3 | 7 } | null {
  if (!raw || raw.length > 1800) return null;
  try {
    const v = JSON.parse(raw);
    if (!Number.isFinite(v.expiresAt) || v.expiresAt <= now || v.expiresAt > now + ALERT_REVIEW_TTL || ![1, 2, 3, 7].includes(v.frequency)) return null;
    const criteria = Object.fromEntries(alertFields.map(key => [key, clean(v.criteria?.[key])])) as AlertFields;
    const search = { role: clean(v.search?.role), country: clean(v.search?.country), city: clean(v.search?.city) };
    return criteria.role && criteria.country ? { criteria, frequency: v.frequency, ...(search.role && search.country ? { search } : {}) } : null;
  } catch { return null; }
}
