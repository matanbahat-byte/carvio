import test from 'node:test';
import assert from 'node:assert/strict';
import {firstPartyAnalyticsEnabled, guestGateway, indexedSearchAnalyticsEnabled} from '../lib/guest-gateway.ts';

const KEYS = ['VERCEL_ENV','CARVIO_GUEST_SUPABASE_URL','CARVIO_GUEST_SUPABASE_ANON_KEY','CARVIO_GUEST_GATEWAY_KEY','CARVIO_GROWTH_ANALYTICS_ENABLED','CARVIO_GROWTH_PREVIEW_DATABASE_URL','NEXT_PUBLIC_SUPABASE_URL','NEXT_PUBLIC_SUPABASE_ANON_KEY','NEXT_PUBLIC_COUNTRY_ACTIVITY_ENABLED','NEXT_PUBLIC_GUEST_ANALYTICS_ENABLED'];
const URL1 = 'https://pzykndfxenwqnpvrbkby.supabase.co';
function withEnv(overrides, fn) {
  const saved = Object.fromEntries(KEYS.map(k => [k, process.env[k]]));
  for (const k of KEYS) { if (k in overrides) process.env[k] = overrides[k]; else delete process.env[k]; }
  try { fn(); } finally { for (const k of KEYS) { if (saved[k] === undefined) delete process.env[k]; else process.env[k] = saved[k]; } }
}
const validPreview = {VERCEL_ENV:'preview',CARVIO_GUEST_SUPABASE_URL:URL1,CARVIO_GUEST_SUPABASE_ANON_KEY:'anon-key',CARVIO_GUEST_GATEWAY_KEY:'s'.repeat(40),CARVIO_GROWTH_ANALYTICS_ENABLED:'true',CARVIO_GROWTH_PREVIEW_DATABASE_URL:URL1,NEXT_PUBLIC_SUPABASE_URL:URL1,NEXT_PUBLIC_SUPABASE_ANON_KEY:'anon-key',NEXT_PUBLIC_COUNTRY_ACTIVITY_ENABLED:'true',NEXT_PUBLIC_GUEST_ANALYTICS_ENABLED:'true'};

test('indexed-search analytics mounts only on an explicitly isolated Preview', () => {
  withEnv({}, () => assert.equal(indexedSearchAnalyticsEnabled(), false)); // local dev: no VERCEL_ENV
  withEnv({...validPreview, VERCEL_ENV:'production'}, () => assert.equal(indexedSearchAnalyticsEnabled(), false)); // never production
  withEnv({...validPreview, CARVIO_GROWTH_ANALYTICS_ENABLED:'false'}, () => assert.equal(indexedSearchAnalyticsEnabled(), false)); // flag off
  withEnv(validPreview, () => assert.equal(indexedSearchAnalyticsEnabled(), true)); // isolated preview, all set
  withEnv({...validPreview, CARVIO_GROWTH_PREVIEW_DATABASE_URL:'https://other-project.supabase.co'}, () => assert.equal(indexedSearchAnalyticsEnabled(), false)); // not the isolated db
  withEnv({...validPreview, CARVIO_GUEST_GATEWAY_KEY:'short'}, () => assert.equal(indexedSearchAnalyticsEnabled(), false)); // invalid gateway secret
});

test('both legacy and new Preview collectors fail closed on mismatched or missing databases', () => {
  const other = 'https://uvaurzhmziscgfqbgopt.supabase.co';
  for (const overrides of [
    {CARVIO_GUEST_SUPABASE_URL:other,CARVIO_GROWTH_PREVIEW_DATABASE_URL:other,NEXT_PUBLIC_SUPABASE_URL:other},
    {NEXT_PUBLIC_SUPABASE_URL:other}, {NEXT_PUBLIC_SUPABASE_ANON_KEY:''}, {NEXT_PUBLIC_GUEST_ANALYTICS_ENABLED:'false'},
    {NEXT_PUBLIC_COUNTRY_ACTIVITY_ENABLED:'false'}, {CARVIO_GROWTH_ANALYTICS_ENABLED:'false'},
  ]) withEnv({...validPreview,...overrides}, () => {
    assert.equal(firstPartyAnalyticsEnabled(),false);
    assert.equal(indexedSearchAnalyticsEnabled(),false);
    assert.equal(guestGateway(),null);
  });
  withEnv(validPreview, () => assert.equal(firstPartyAnalyticsEnabled(),true));
  withEnv({}, () => assert.equal(firstPartyAnalyticsEnabled(),false));
  withEnv({VERCEL_ENV:'production'}, () => assert.equal(firstPartyAnalyticsEnabled(),true));
});
