import test from 'node:test';
import assert from 'node:assert/strict';
import { alertBody, runCamvioAlerts } from '../lib/camvio-alert-run.ts';

const now = Date.parse('2027-01-02T12:00:00Z');
const job = (n, date) => ({ title: `Marketing Intern ${n}`, company: `Co ${n}`, location: 'New York, NY', url: `https://example.com/${n}`, date, track: 'Marketing', basis: 'Student / training' });
const jobs = [job(1, '2027-01-01'), job(2, '2026-12-31'), job(3, '2026-01-01')];
const tag = { userId: 'u1', product: 'camvio', taggedAt: '2027-01-01T00:00:00Z' };
const consent = { userId: 'u1', product: 'camvio', consent: true, at: '2027-01-01T00:00:00Z', source: 'signup' };
const watch = (userId = 'u1', watchId = 'w1') => ({ userId, watchId, label: 'Marketing', email: 'student@example.com', query: { track: 'Marketing', studentsOnly: true }, since: '2026-12-25', sentUrls: [] });
const live = { CAMVIO_MAIL_ENABLED: 'true', CAMVIO_MAIL_LIVE: 'true', CAMVIO_MAIL_APPROVAL: 'launch-1', MAILEROO_API_KEY: 'k' };
const deps = (over = {}) => ({ tags: [tag], consents: [consent], jobs, env: live, now, unsubscribeBase: 'https://camvio.example/u', transport: async () => ({ id: 'm1' }), ...over });

test('a tagged, consented user with new matches gets one alert', async () => {
  const summary = await runCamvioAlerts([watch()], deps());
  assert.equal(summary.sent, 1);
  assert.equal(summary.results[0].items, 2);
});

test('no tag or no consent means no email, and the reason is recorded', async () => {
  const noTag = await runCamvioAlerts([watch()], deps({ tags: [] }));
  assert.deepEqual([noTag.sent, noTag.skippedNoTag], [0, 1]);
  const noConsent = await runCamvioAlerts([watch()], deps({ consents: [] }));
  assert.deepEqual([noConsent.sent, noConsent.skippedNoConsent], [0, 1]);
  const wrongProduct = await runCamvioAlerts([watch()], deps({ consents: [{ ...consent, product: 'carvio' }] }));
  assert.equal(wrongProduct.sent, 0);
});

test('a dry run counts nothing as sent and still reports what it would have sent', async () => {
  const dry = await runCamvioAlerts([watch()], deps({ env: { CAMVIO_MAIL_ENABLED: 'true' } }));
  assert.equal(dry.sent, 0);
  assert.equal(dry.failed, 1);
  assert.match(dry.results[0].reason, /live sending is off/);
  assert.equal(dry.results[0].items, 2);
});

test('one email per person per run, and nothing when there is nothing new', async () => {
  const twice = await runCamvioAlerts([watch('u1', 'w1'), watch('u1', 'w2')], deps());
  assert.deepEqual([twice.sent, twice.skippedDuplicateUser], [1, 1]);
  const empty = await runCamvioAlerts([{ ...watch(), since: '2027-02-01' }], deps());
  assert.deepEqual([empty.sent, empty.skippedEmpty], [0, 1]);
});

test('a transport that throws is recorded as not sent, and the run continues', async () => {
  const summary = await runCamvioAlerts([watch()], deps({ transport: async () => { throw new Error('smtp timeout'); } }));
  assert.deepEqual([summary.sent, summary.failed], [0, 1]);
  assert.match(summary.results[0].reason, /smtp timeout/);
});

test('the body carries the unsubscribe link and every job link', () => {
  const body = alertBody('Marketing', [{ title: 'Intern', company: 'Acme', location: 'Newark, NJ', url: 'https://example.com/1', date: '2027-01-01' }], 'https://camvio.example/u?u=1&w=1');
  assert.match(body, /Stop these alerts: https:\/\/camvio\.example\/u\?u=1&w=1/);
  assert.match(body, /https:\/\/example\.com\/1/);
  assert.match(body, /one new role/);
});
