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
export type PendingAlert = { role: string; country: string; city: string; frequency: 1 | 2 | 3 | 7; origin?: 'search_results'; guest?: boolean; at?: number };
const clean = (v: unknown) => (typeof v === 'string' ? v.trim().slice(0, 120) : '');
// Pending choices only prefill the form after sign-in. They are never consent.
export function parsePendingAlert(raw: string | null): PendingAlert | null {
  if (!raw) return null;
  try {
    const v = JSON.parse(raw) as Record<string, unknown>;
    const role = clean(v.role), country = clean(v.country);
    if (!role || !country || (v.frequency !== 7 && v.frequency !== 1 && v.frequency !== 2 && v.frequency !== 3)) return null;
    const from = v.origin === 'search_results';
    return { role, country, city: clean(v.city), frequency: v.frequency as PendingAlert['frequency'],
      ...(from ? { origin: 'search_results' as const, guest: v.guest !== false, ...(typeof v.at === 'number' && Number.isFinite(v.at) ? { at: v.at } : {}) } : {}) };
  } catch { return null; }
}

// Search-results opt-in: the criteria of the search the visitor just ran, kept on this device only
// until they confirm after sign-in. Never consent, never sent to analytics.
export function searchResultsPending(input: { role: string; country: string; city: string }, guest: boolean, now = Date.now()): PendingAlert | null {
  const role = clean(input.role), country = clean(input.country);
  if (!role || !country) return null;
  return { role, country, city: clean(input.city), frequency: ONE_CLICK_ALERT_FREQUENCY, origin: 'search_results', guest, at: now };
}
// A guest counts as a new signup only when the account was created after they clicked the offer.
export function optInAccountKind(pending: PendingAlert | null, userCreatedAt: string | undefined): 'signed_in' | 'new_account' | 'existing_account' {
  if (!pending || pending.guest === false) return 'signed_in';
  const created = userCreatedAt ? Date.parse(userCreatedAt) : NaN;
  return Number.isFinite(created) && typeof pending.at === 'number' && created >= pending.at - 60_000 ? 'new_account' : 'existing_account';
}
