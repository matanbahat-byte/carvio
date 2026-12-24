import { analyticsCountryCode, countryOptions } from './country-options.ts';
import { professionBySlug } from './israel-job-professions.ts';
import type { IsraelJobsIndex } from './israel-jobs-index.ts';

export const HOME_COUNTRY_PREF = 'carvio.home-search-country.v1';
export const HOME_FEATURED_FIELDS = ['data-analyst', 'product-manager', 'customer-success'] as const;

export const homeSearchCopy = {
  he: { heading: 'המשרה הבאה שלך מתחילה כאן', intro: 'חיפוש משרות ישירות מאתרי החברות', role: 'איזה תפקיד מעניין אותך?', search: 'חיפוש משרות', free: 'חינם לחלוטין · ללא צורך בהרשמה', account: 'הרשמה בחינם / כניסה' },
  en: { heading: 'Your next job starts here', intro: 'Find jobs directly from employer sites', role: 'What role interests you?', search: 'Search jobs', free: 'Completely free · No signup required', account: 'Sign up free / Sign in' },
} as const;

export function homeCountryOption(value: string) {
  if (countryOptions.includes(value)) return value;
  const code = analyticsCountryCode(value);
  return code ? countryOptions.find(option => analyticsCountryCode(option) === code) || '' : '';
}

export function chooseHomeCountry(explicit: string, previous: string, israeliHint: boolean) {
  const restored = homeCountryOption(explicit) || homeCountryOption(previous);
  if (restored) return { value: restored, selection: 'restored' } as const;
  return { value: israeliHint ? 'Israel' : '', selection: 'default' } as const;
}

// The index is refreshed daily, not in real time. Leave room for one delayed refresh.
const INVENTORY_MAX_AGE = 2 * 24 * 60 * 60 * 1000;
export function homeInventory(raw: unknown, now = Date.now()) {
  if (!raw || typeof raw !== 'object' || !('jobs' in raw) || !('generatedAt' in raw)) return null;
  const { jobs, generatedAt } = raw;
  if (typeof jobs !== 'number' || !Number.isSafeInteger(jobs) || jobs < 1 || typeof generatedAt !== 'string') return null;
  const timestamp = Date.parse(generatedAt);
  if (!Number.isFinite(timestamp) || timestamp > now + 300_000 || now - timestamp > INVENTORY_MAX_AGE) return null;
  return { jobs, generatedAt: new Date(timestamp).toISOString() };
}

export function homeFeaturedFields(value: unknown) {
  return Array.isArray(value) ? HOME_FEATURED_FIELDS.flatMap(slug => {
    const profession = value.includes(slug) ? professionBySlug(slug) : null;
    return profession ? [profession] : [];
  }) : [];
}

// Keep the shortlist consistent with the current refresh, not carry-overs from an unavailable board.
export function verifiedHomeIndex(index: IsraelJobsIndex & { unavailableBoards?: string[] }) {
  const unavailable = new Set(index.unavailableBoards);
  return { ...index, jobs: index.jobs.filter(job => job.id && job.company.trim() && !unavailable.has(job.id.split(':', 2).join(':'))) };
}
