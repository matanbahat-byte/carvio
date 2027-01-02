import test from 'node:test';
import assert from 'node:assert/strict';
import { camvioChapter } from '../lib/camvio-report.ts';
import { CAMVIO_EVENTS } from '../lib/camvio-analytics.ts';

const rows = [
  { name: 'camvio_landing_view', props: { visitor: 'a', device: 'desktop', source: 'google' } },
  { name: 'camvio_search_completed', props: { visitor: 'a', device: 'desktop', university: 'NYU', degree: 'computer-science' } },
  { name: 'camvio_job_saved', props: { visitor: 'a', device: 'desktop', university: 'NYU' } },
  { name: 'camvio_landing_view', props: { visitor: 'b', device: 'mobile' } },
  { name: 'camvio_university_view', props: { visitor: 'b', device: 'mobile', university: 'Columbia' } },
  { name: 'camvio_return_visit', props: { visitor: 'b', device: 'mobile' } },
  { name: 'camvio_purchase', props: { visitor: 'c' } },
  { name: 'camvio_zero_results', props: {} },
];

test('the chapter counts only CAMVIO events and keeps every funnel step', () => {
  const chapter = camvioChapter(rows);
  assert.equal(chapter.events, 7);
  assert.equal(chapter.empty, false);
  assert.equal(chapter.funnel.length, CAMVIO_EVENTS.length);
  const get = (name) => chapter.funnel.find((step) => step.event === name).count;
  assert.equal(get('camvio_landing_view'), 2);
  assert.equal(get('camvio_job_saved'), 1);
  assert.equal(get('camvio_signup_completed'), 0);
});

test('splits count visitors, and a missing dimension is Unknown', () => {
  const chapter = camvioChapter(rows);
  assert.deepEqual(chapter.splits.university.map((s) => [s.label, s.visitors]), [['Unknown', 2], ['NYU', 1], ['Columbia', 1]]);
  assert.deepEqual(chapter.splits.device.map((s) => [s.label, s.visitors]), [['desktop', 1], ['mobile', 1], ['Unknown', 0]]);
  assert.equal(chapter.splits.source.find((s) => s.label === 'google').visitors, 1);
  assert.equal(chapter.splits.source.find((s) => s.label === 'Unknown').visitors, 2);
});

test('new versus returning is counted per visitor, never per event', () => {
  const chapter = camvioChapter(rows);
  assert.deepEqual(chapter.newVsReturning, { fresh: 1, returning: 1, unknown: 1 });
});

test('an empty chapter says it is empty instead of showing zeros as data', () => {
  const chapter = camvioChapter([]);
  assert.equal(chapter.empty, true);
  assert.equal(chapter.visitors, 0);
  assert.equal(chapter.funnel.every((step) => step.count === 0), true);
});
