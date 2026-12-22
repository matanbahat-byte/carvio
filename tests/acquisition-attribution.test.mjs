import test from 'node:test';
import assert from 'node:assert/strict';
import { classifyAcquisition, parseAcquisitionState, recordAcquisitionTouch, acquisitionProperties } from '../lib/acquisition-attribution.ts';
import { sanitizeAnalyticsProperties } from '../lib/product-analytics.ts';

const origin = 'https://carvio.test';
const run = (input = {}) => classifyAcquisition({ origin, userAgent:'Safari', ...input });

test('the seven delivered UTM links classify and safe placements remain distinct', () => {
  for (const [source, medium, placement] of [
    ['linkedin','organic_social','comment'], ['linkedin','organic_social','post'],
    ['whatsapp','messaging','channel'], ['whatsapp','messaging','group'],
    ['facebook','organic_social'], ['instagram','organic_social'], ['email','email'],
  ]) {
    const params = new URLSearchParams({ utm_source:source, utm_medium:medium, utm_campaign:'carvio_p0', ...(placement ? {utm_content:placement} : {}) });
    const actual = run({ search: `?${params}`, userAgent:'FBAN/FBIOS', referrer:'https://www.google.com/' });
    assert.deepEqual(actual, { source, browser:'facebook', confidence:'tagged', landing:'home', ...(placement ? {placement} : {}) });
  }
});

test('official referrer domains, low-confidence app hints and unknown are distinct', () => {
  assert.equal(run({referrer:'https://l.linkedin.com/?hidden=profile'}).source,'linkedin');
  assert.equal(run({referrer:'https://www.google.co.il/search?q=private'}).source,'google');
  assert.equal(run({referrer:'https://mail.google.com/mail/u/0'}).source,'email');
  assert.equal(run({referrer:'https://linkedin.com.external.test/?instagram'}).source,'referral');
  assert.equal(run({referrer:'android-app://com.linkedin.android'}).source,'linkedin');
  assert.deepEqual(run({userAgent:'Mozilla LinkedInApp/22'}), {source:'linkedin',browser:'linkedin',confidence:'inferred',landing:'home'});
  assert.equal(run({userAgent:'Mozilla (Linux; wv)'}).source,'unknown');
  assert.equal(run({referrer:'bad/referrer'}).source,'unknown');
  assert.equal(run({referrer:origin + '/?utm_source=facebook'}).source,'unknown');
  assert.equal(run().source,'direct');
});

test('first + last non-direct touch have a bounded window and sanitize raw inputs', () => {
  const first = run({search:'?utm_source=linkedin&utm_campaign=private&utm_content=alice@example.test', referrer:'https://elsewhere.test/private', pathname:'/find/private'});
  const second = run({search:'?utm_source=whatsapp&utm_campaign=carvio_p0&utm_content=group'});
  const firstState = recordAcquisitionTouch(null,first,10);
  const state = recordAcquisitionTouch(firstState,second,20);
  assert.deepEqual(recordAcquisitionTouch(state,run(),30),state);
  const stored = JSON.stringify(state);
  assert.equal(parseAcquisitionState(stored,31)?.last.placement,'group');
  assert.equal(parseAcquisitionState(stored,31)?.first.landing,'find');
  assert.equal(parseAcquisitionState(stored,30*24*60*60*1000+11),null);
  assert.equal(parseAcquisitionState(stored,19),null);
  assert.doesNotMatch(stored, /alice|example|https|private/);
  const properties = acquisitionProperties(state);
  assert.deepEqual(sanitizeAnalyticsProperties(properties),properties);
  assert.deepEqual(sanitizeAnalyticsProperties({firstSource:'alice@example.test',lastPlacement:'private name',lastLanding:'/private'}),{});
});
