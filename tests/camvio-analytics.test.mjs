import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import {
  CAMVIO_EVENTS, CAMVIO_DIMENSIONS, camvioAnalyticsAllowed, camvioDevice, camvioProps,
  eventForPath, isBotAgent, isCamvioEvent, looksPersonal, newVisitorId,
} from '../lib/camvio-analytics.ts';
import { CAMVIO_SAVED_KEY, addSaved, isSaved, parseSaved, removeSaved, savedKey } from '../lib/camvio-saved.ts';

test('every event the brief names exists and nothing else is accepted', () => {
  const brief = ['camvio_landing_view','camvio_university_view','camvio_search_started','camvio_search_completed','camvio_zero_results','camvio_job_opened','camvio_apply_clicked','camvio_job_saved','camvio_signup_started','camvio_signup_completed','camvio_alert_created','camvio_email_sent','camvio_email_clicked','camvio_return_visit'];
  assert.deepEqual([...CAMVIO_EVENTS], brief);
  for (const name of brief) assert.equal(isCamvioEvent(name), true);
  assert.equal(isCamvioEvent('camvio_purchase'), false);
  assert.equal(isCamvioEvent(''), false);
});

test('properties are limited to the agreed dimensions', () => {
  const props = camvioProps({ university: 'NYU', degree: 'Computer Science', unknownField: 'x', results: 268.7, track: 'Technology' });
  assert.deepEqual(props, { university: 'NYU', degree: 'Computer Science', results: 269, track: 'Technology' });
  assert.equal(CAMVIO_DIMENSIONS.includes('unknownField'), false);
});

test('personal data never rides along with an event', () => {
  assert.equal(looksPersonal('matan@example.com'), true);
  assert.equal(looksPersonal('+972 50 679 5362'), true);
  assert.equal(looksPersonal('https://example.com/job'), true);
  assert.equal(looksPersonal('New York'), false);
  const props = camvioProps({ university: 'matan@example.com', location: '212-555-0100', track: 'Technology' });
  assert.deepEqual(props, { track: 'Technology' });
});

test('the gate needs the switch, a human, no Do Not Track and no team flag', () => {
  const human = 'Mozilla/5.0 (Macintosh) AppleWebKit/537.36 Chrome/120 Safari/537.36';
  assert.equal(camvioAnalyticsAllowed({ enabled: true, userAgent: human }), true);
  assert.equal(camvioAnalyticsAllowed({ enabled: false, userAgent: human }), false);
  assert.equal(camvioAnalyticsAllowed({ enabled: true, team: true, userAgent: human }), false);
  assert.equal(camvioAnalyticsAllowed({ enabled: true, test: true, userAgent: human }), false);
  assert.equal(camvioAnalyticsAllowed({ enabled: true, doNotTrack: true, userAgent: human }), false);
  assert.equal(camvioAnalyticsAllowed({ enabled: true, userAgent: 'Googlebot/2.1' }), false);
  assert.equal(isBotAgent('Mozilla/5.0 HeadlessChrome/120'), true);
});

test('device, path and visitor helpers behave', () => {
  assert.equal(camvioDevice('Mozilla/5.0 (iPhone; CPU iPhone OS 17_0) Mobile'), 'mobile');
  assert.equal(camvioDevice('Mozilla/5.0 (iPad; CPU OS 17_0)'), 'tablet');
  assert.equal(camvioDevice('Mozilla/5.0 (Windows NT 10.0)'), 'desktop');
  assert.equal(eventForPath('/camvio'), 'camvio_landing_view');
  assert.equal(eventForPath('/camvio/nyu'), 'camvio_university_view');
  assert.equal(eventForPath('/camvio/jobs'), 'camvio_search_completed');
  assert.equal(eventForPath('/nyc'), '');
  assert.match(newVisitorId(), /^[0-9a-f]{16}$/);
  assert.notEqual(newVisitorId(), newVisitorId());
});

test('the collector stores nothing personal and stays off without the flag', () => {
  const route = fs.readFileSync('app/api/camvio-events/route.ts', 'utf8');
  assert.match(route, /camvioFlags\(\)/);
  assert.match(route, /isCamvioEvent/);
  assert.match(route, /camvioAnalyticsAllowed/);
  assert.doesNotMatch(route, /supabase|createServerSupabaseClient/i);
  assert.doesNotMatch(route, /email|ip\b/i);
});

test('saved jobs dedupe, cap and survive bad storage', () => {
  const job = { url: 'https://boards.example.com/jobs/123?utm_source=x', title: 'Intern', company: 'Acme', location: 'Newark, NJ', track: 'Technology', date: '2026-12-30' };
  const now = new Date('2027-01-02T00:00:00Z');
  const first = addSaved([], job, now);
  assert.equal(first.added, true);
  assert.equal(first.list.length, 1);
  assert.equal(first.list[0].savedAt, now.toISOString());
  const second = addSaved(first.list, { ...job, url: 'https://www.boards.example.com/jobs/123' }, now);
  assert.equal(second.added, false);
  assert.equal(second.list.length, 1);
  assert.equal(isSaved(first.list, 'https://boards.example.com/jobs/123/'), true);
  assert.equal(removeSaved(first.list, job.url).length, 0);
  assert.equal(savedKey('https://www.Example.com/a/?b=1'), 'example.com/a');
  assert.deepEqual(parseSaved('not json'), []);
  assert.deepEqual(parseSaved('[{"url":"javascript:alert(1)"}]'), []);
  assert.equal(parseSaved(JSON.stringify(first.list))[0].title, 'Intern');
  assert.equal(CAMVIO_SAVED_KEY, 'camvio.saved.v1');
});
