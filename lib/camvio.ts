// CAMVIO product configuration and feature flags.
//
// CAMVIO runs on the same codebase, database and engines as CARVIO. Everything
// that differs between the two products is configuration, not a fork: brand,
// language, market, audience and the defaults a new visitor starts from.
//
// Every CAMVIO flag defaults to off. CAMVIO_ENABLED is the kill switch: when it
// is not "true", /camvio routes answer 404 and no CAMVIO code path runs, so
// CARVIO Israel keeps behaving exactly as it did before this product existed.

export const CARVIO_PRODUCT = {
  key: 'carvio',
  brand: 'CARVIO',
  languages: ['he', 'en'],
  defaultLanguage: 'he',
  market: 'Israel',
  audience: 'General job seekers',
} as const;

export const CAMVIO_PRODUCT = {
  key: 'camvio',
  brand: 'CAMVIO',
  tagline: 'From Campus to Career',
  poweredBy: 'Powered by CARVIO',
  languages: ['en'],
  defaultLanguage: 'en',
  locale: 'en-US',
  dir: 'ltr',
  country: 'United States',
  currency: 'USD',
  timezone: 'America/New_York',
  dateFormat: 'MM/DD/YYYY',
  distance: 'miles',
  market: 'New York City & New Jersey',
  audience: 'Students in their final year and recent graduates',
  defaultExperience: '0-2 years',
  disclosure:
    'CAMVIO is an independent career discovery platform and is not affiliated with or endorsed by this university.',
} as const;

export type CamvioFlags = {
  enabled: boolean;
  inventory: boolean;
  alerts: boolean;
  analytics: boolean;
};

type Env = Record<string, string | undefined>;

// Sub-flags require the master flag. Turning CAMVIO_ENABLED off turns
// everything off in one step, which is what a kill switch has to mean.
export function camvioFlags(env: Env = process.env): CamvioFlags {
  const enabled = env.CAMVIO_ENABLED === 'true';
  return {
    enabled,
    inventory: enabled && env.CAMVIO_INVENTORY_ENABLED === 'true',
    alerts: enabled && env.CAMVIO_ALERTS_ENABLED === 'true',
    analytics: enabled && env.CAMVIO_ANALYTICS_ENABLED === 'true',
  };
}

export function isCamvioPath(pathname: string): boolean {
  return /^\/camvio(?:\/|$)/.test(pathname);
}

// Inventory older than this is not shown. The date the feeds were last read is
// printed on every CAMVIO surface, so a stale file can never look fresh.
export const CAMVIO_INVENTORY_MAX_AGE_MS = 14 * 24 * 60 * 60 * 1000;

export function inventoryIsCurrent(checked: string, now = Date.now()): boolean {
  const at = Date.parse(checked);
  return Number.isFinite(at) && now - at < CAMVIO_INVENTORY_MAX_AGE_MS && now >= at;
}
