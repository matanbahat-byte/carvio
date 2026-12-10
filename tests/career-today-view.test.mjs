import test from 'node:test';
import assert from 'node:assert/strict';
import { summarizeFresh, freshContextLine, moreLinkText, shouldMarkVisit } from '../lib/career-today-view.ts';

const jobs = (n, open) => [...Array(n).fill({ isNew: true }), ...Array(open).fill({ isNew: false })];

test('summarizeFresh counts every new job, not only the listed five', () => {
  const s = summarizeFresh(jobs(23, 18));
  assert.equal(s.totalNew, 23);
  assert.equal(s.shown, 5);
  assert.equal(s.moreCount, 18);
  assert.equal(s.openTotal, 41);
});

test('summarizeFresh handles zero new and fewer than the cap', () => {
  assert.deepEqual(summarizeFresh(jobs(0, 7)), { totalNew: 0, shown: 0, moreCount: 0, openTotal: 7 });
  assert.deepEqual(summarizeFresh(jobs(3, 0)), { totalNew: 3, shown: 3, moreCount: 0, openTotal: 3 });
  assert.deepEqual(summarizeFresh([]), { totalNew: 0, shown: 0, moreCount: 0, openTotal: 0 });
});

test('context line includes the last-visit date when one exists, both languages', () => {
  const s = summarizeFresh(jobs(2, 40));
  const he = freshContextLine(s, '2026-12-08T09:00:00.000Z', true);
  assert.match(he, /2 משרות חדשות/);
  assert.match(he, /42 פתוחות בחברות שבמעקב/);
  assert.match(he, /מאז הביקור האחרון \(/);
  const en = freshContextLine(s, '2026-12-08T09:00:00.000Z', false);
  assert.match(en, /2 new since your last visit \(Dec 8\)/);
  assert.match(en, /42 open at followed companies/);
});

test('context line works without a recorded visit and ignores junk', () => {
  const s = summarizeFresh(jobs(0, 7));
  assert.equal(freshContextLine(s, null, true), '0 משרות חדשות מאז הביקור האחרון · 7 פתוחות בחברות שבמעקב');
  assert.equal(freshContextLine(s, 'not-a-date', false), '0 new since your last visit · 7 open at followed companies');
});

test('more-link wording, both languages', () => {
  assert.equal(moreLinkText(18, true), 'ועוד 18 חדשות בחברות שבמעקב');
  assert.equal(moreLinkText(2, false), '2 more new at followed companies');
});

test('a visit counts only when every new job was listed', () => {
  assert.equal(shouldMarkVisit(summarizeFresh(jobs(8, 30))), false);
  assert.equal(shouldMarkVisit(summarizeFresh(jobs(5, 30))), true);
  assert.equal(shouldMarkVisit(summarizeFresh(jobs(0, 30))), true);
  assert.equal(shouldMarkVisit(summarizeFresh([])), true);
});
