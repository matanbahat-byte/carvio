import test from 'node:test';
import assert from 'node:assert/strict';
import { searchIsraelJobs } from '../lib/israel-jobs-index.ts';

const job = (id, title) => ({ id, title, company: 'Co' + id, location: 'Tel Aviv, Israel', url: `https://example.com/${id}`, provider: 'greenhouse', postedAt: '2026-12-20T00:00:00.000Z' });
const index = { generatedAt: '2026-12-29T00:00:00.000Z', boardCount: 1, companyCount: 12, jobs: [
  job('1', 'Data Analyst'), job('2', 'QA Engineer'), job('3', 'Accountant'), job('4', 'Bookkeeper'),
  job('5', 'Graphic Designer'), job('6', 'Recruiter'), job('7', 'Sales Representative'), job('8', 'Sales Manager'),
  job('9', 'Customer Service Representative'), job('10', 'Procurement Manager'), job('11', 'Electrical Engineer'),
  job('12', 'Mechanical Engineer'), job('13', 'Technician'),
] };
const count = role => searchIsraelJobs(index, { role }).total;

test('common Hebrew role names reach the English-titled jobs behind them', () => {
  const pairs = [
    ['מנתח נתונים', 'Data Analyst'], ['מנתחת נתונים', 'Data Analyst'],
    ['בודק תוכנה', 'QA'], ['בודקת תוכנה', 'QA'], ['בדיקות תוכנה', 'QA'],
    ['רו״ח', 'Accountant'], ['רואה חשבון', 'Accountant'], ['חשבונאי', 'Accountant'], ['חשבונאית', 'Accountant'],
    ['מנהל חשבונות', 'Bookkeeper'], ['מעצב גרפי', 'Graphic Designer'], ['מעצבת גרפית', 'Graphic Designer'],
    ['רכז גיוס', 'Recruiter'], ['רכזת גיוס', 'Recruiter'],
    ['איש מכירות', 'Sales Representative'], ['נציג מכירות', 'Sales Representative'],
    ['מנהל מכירות', 'Sales Manager'], ['מנהלת מכירות', 'Sales Manager'],
    ['נציג שירות לקוחות', 'Customer Service'],
    ['מנהל רכש', 'Procurement Manager'], ['מהנדס חשמל', 'Electrical Engineer'],
    ['מהנדס מכונות', 'Mechanical Engineer'], ['טכנאי', 'Technician'],
  ];
  for (const [hebrew, english] of pairs) {
    assert.ok(count(hebrew) > 0, `${hebrew} should find jobs`);
    assert.equal(count(hebrew), count(english), `${hebrew} should match what ${english} matches`);
  }
});

test('a Hebrew role with no jobs in the pool still returns nothing instead of everything', () => {
  assert.equal(count('מלצר'), 0);
  assert.equal(count('נהג'), 0);
});
