import test from 'node:test';
import assert from 'node:assert/strict';
import {indexedSearchAnalyticsEnabled} from '../lib/guest-gateway.ts';

const KEYS = ['VERCEL_ENV','CARVIO_GUEST_SUPABASE_URL','CARVIO_GUEST_SUPABASE_ANON_KEY','CARVIO_GUEST_GATEWAY_KEY','CARVIO_GROWTH_ANALYTICS_ENABLED','CARVIO_GROWTH_PREVIEW_DATABASE_URL'];
const URL1 = 'https://isolated-telemetry-example.supabase.co';
function withEnv(overrides, fn) {
  const saved = Object.fromEntries(KEYS.map(k => [k, process.env[k]]));
  for (const k of KEYS) { if (k in overrides) process.env[k] = overrides[k]; else delete process.env[k]; }
  try { fn(); } finally { for (const k of KEYS) { if (saved[k] === undefined) delete process.env[k]; else process.env[k] = saved[k]; } }
}
const validPreview = {VERCEL_ENV:'preview',CARVIO_GUEST_SUPABASE_URL:URL1,CARVIO_GUEST_SUPABASE_ANON_KEY:'anon-key',CARVIO_GUEST_GATEWAY_KEY:'s'.repeat(40),CARVIO_GROWTH_ANALYTICS_ENABLED:'true',CARVIO_GROWTH_PREVIEW_DATABASE_URL:URL1};

test('indexed-search analytics mounts only on an explicitly isolated Preview', () => {
  withEnv({}, () => assert.equal(indexedSearchAnalyticsEnabled(), false)); // local dev: no VERCEL_ENV
  withEnv({...validPreview, VERCEL_ENV:'production'}, () => assert.equal(indexedSearchAnalyticsEnabled(), false)); // never production
  withEnv({...validPreview, CARVIO_GROWTH_ANALYTICS_ENABLED:'false'}, () => assert.equal(indexedSearchAnalyticsEnabled(), false)); // flag off
  withEnv(validPreview, () => assert.equal(indexedSearchAnalyticsEnabled(), true)); // isolated preview, all set
  withEnv({...validPreview, CARVIO_GROWTH_PREVIEW_DATABASE_URL:'https://other-project.supabase.co'}, () => assert.equal(indexedSearchAnalyticsEnabled(), false)); // not the isolated db
  withEnv({...validPreview, CARVIO_GUEST_GATEWAY_KEY:'short'}, () => assert.equal(indexedSearchAnalyticsEnabled(), false)); // invalid gateway secret
});
