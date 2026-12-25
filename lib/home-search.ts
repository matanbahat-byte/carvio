import { analyticsCountryCode, countryOptions } from './country-options.ts';
import { professionBySlug } from './israel-job-professions.ts';
import type { IsraelJobsIndex } from './israel-jobs-index.ts';

export const HOME_COUNTRY_PREF = 'carvio.home-search-country.v1';
export const HOME_FEATURED_FIELDS = ['data-analyst', 'product-manager', 'customer-success'] as const;

export const homeSearchCopy = {
  he: { heading: 'משרות ישירות מאתרי החברות', intro: 'משרות ממקור ראשון וכלים בחינם.', role: 'איזה תפקיד מעניין אותך?', search: 'חיפוש משרות', free: 'חיפוש חינם · ללא הרשמה', account: 'הרשמה בחינם | כניסה' },
  en: { heading: 'Jobs directly from employers', intro: 'Find jobs at the source. Free tools.', role: 'What role interests you?', search: 'Search jobs', free: 'Free search · No signup required', account: 'Sign up free | Sign in' },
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

export function homeInventoryStatus(raw: unknown, sample = false, now = Date.now()) {
  if (!raw || typeof raw !== 'object' || !('generatedAt' in raw) || typeof raw.generatedAt !== 'string') return null;
  const timestamp = Date.parse(raw.generatedAt);
  if (!Number.isFinite(timestamp) || timestamp > now + 300_000) return null;
  const counts = homeInventory(raw, now);
  const companies = 'companies' in raw && typeof raw.companies === 'number' && Number.isSafeInteger(raw.companies) && raw.companies > 0 && counts && raw.companies <= counts.jobs ? raw.companies : null;
  const new24h = counts && raw && 'firstSeenComplete' in raw && raw.firstSeenComplete === true && 'new24h' in raw && typeof raw.new24h === 'number' && Number.isSafeInteger(raw.new24h) && raw.new24h > 0 && raw.new24h <= counts.jobs && now - timestamp <= 86_400_000 ? raw.new24h : null;
  return { new24h, generatedAt: new Date(timestamp).toISOString(), jobs: counts?.jobs ?? null, companies,
    fresh: !sample && Boolean(counts) && 'unavailableBoards' in raw && raw.unavailableBoards === 0 && now - timestamp <= 86_400_000,
    sample,
  };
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
