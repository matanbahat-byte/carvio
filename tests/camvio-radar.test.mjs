import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { RADAR_MAX_ITEMS, buildRadarDigest, deliverRadar, planRadarRun, radarSendAllowed } from '../lib/camvio-radar.ts';

const now = Date.parse('2027-01-02T12:00:00Z');
const job = (n, date, extra = {}) => ({
  title: `Marketing Intern ${n}`, company: `Co ${n}`, location: 'New York, NY',
  url: `https://example.com/jobs/${n}`, date, track: 'Marketing', basis: 'Student / training', ...extra,
});
const jobs = [job(1, '2026-12-31'), job(2, '2026-12-20'), job(3, '2027-01-01'), job(4, '2026-11-01')];

test('a digest only carries postings dated on or after the watch date', () => {
  const digest = buildRadarDigest({ id: 'w1', label: 'Marketing', query: { track: 'Marketing', studentsOnly: true }, since: '2026-12-25' }, jobs, now);
  assert.deepEqual(digest.items.map((i) => i.url), ['https://example.com/jobs/3', 'https://example.com/jobs/1']);
  assert.equal(digest.total, 2);
  assert.equal(digest.empty, false);
  assert.match(digest.subject, /^2 new student roles/);
});

test('a digest never repeats a posting it already delivered', () => {
  const digest = buildRadarDigest({
    id: 'w1', label: 'Marketing', query: { track: 'Marketing', studentsOnly: true }, since: '2026-12-25',
    sentUrls: ['https://example.com/jobs/3'],
  }, jobs, now);
  assert.deepEqual(digest.items.map((i) => i.url), ['https://example.com/jobs/1']);
});

test('a digest is capped and an empty watch is skipped', () => {
  const many = Array.from({ length: 30 }, (_, i) => job(i + 10, '2027-01-01'));
  const digest = buildRadarDigest({ id: 'w2', label: 'Marketing', query: { track: 'Marketing', studentsOnly: true }, since: '2026-12-25' }, many, now);
  assert.equal(digest.items.length, RADAR_MAX_ITEMS);
  assert.equal(digest.total, 30);
  const empty = buildRadarDigest({ id: 'w3', label: 'Nothing', query: { track: 'Marketing', studentsOnly: true }, since: '2027-02-01' }, jobs, now);
  assert.equal(empty.empty, true);
  assert.equal(empty.subject, '0 new student roles match your radar');
});

test('the run plan is a dry run and counts what a live run would send', () => {
  const plan = planRadarRun([
    { id: 'a', label: 'Marketing', query: { track: 'Marketing', studentsOnly: true }, since: '2026-12-25' },
    { id: 'b', label: 'Nothing', query: { track: 'Marketing', studentsOnly: true }, since: '2027-02-01' },
  ], jobs, now);
  assert.equal(plan.mode, 'dry-run');
  assert.equal(plan.wouldSend, 1);
  assert.equal(plan.skippedEmpty, 1);
});

test('no delivery path opens without the live switch and a launch approval', () => {
  const digest = buildRadarDigest({ id: 'w1', label: 'Marketing', query: { track: 'Marketing', studentsOnly: true }, since: '2026-12-25' }, jobs, now);
  assert.deepEqual(radarSendAllowed({}), { allowed: false, reason: 'live sending is off' });
  assert.equal(radarSendAllowed({ CAMVIO_RADAR_LIVE: 'true' }).allowed, false);
  assert.deepEqual(deliverRadar(digest, {}), { sent: false, reason: 'live sending is off' });
  assert.throws(() => deliverRadar(digest, { CAMVIO_RADAR_LIVE: 'true', CAMVIO_RADAR_APPROVAL: 'x' }), /dry-run only/);
  const source = fs.readFileSync('lib/camvio-radar.ts', 'utf8');
  assert.doesNotMatch(source, /fetch\(|nodemailer|resend|sendgrid/i);
});
