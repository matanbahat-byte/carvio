import test from 'node:test';
import assert from 'node:assert/strict';
import { searchIsraelJobs } from '../lib/israel-jobs-index.ts';

const mk = (id, title, location = 'Tel Aviv, Israel') => ({ id, title, location, company: 'Fixture', provider: 'lever', url: `https://example.test/${id}`, postedAt: null });
const index = { generatedAt: '2026-12-10T03:00:00Z', boardCount: 1, companyCount: 1, jobs: [
  mk('junior', 'Junior Software Development Engineer'), mk('plain', 'Software Engineer'),
  mk('haifa', 'Software Engineer - New College Grad', 'Haifa, Israel'), mk('senior', 'Senior Software Engineer'),
  mk('misleading', 'Junior Principal Software Engineer'), mk('other', 'Junior Sales Executive'),
  mk('student', 'NOC Engineer - Student Position'), mk('student-he', 'סטודנטית לצוות תפעול', 'Haifa, Israel'),
  mk('product', 'Senior Product Manager'), mk('entry', 'Entry-Level Frontend Developer'),
] };
const ids = (role, city) => searchIsraelJobs(index, { role, city }).jobs.map(j => j.id).sort();

test('junior software and Hebrew junior intent keep explicit early-career software titles only', () => {
  for (const q of ['Junior Software Engineer', 'New Grad Software Engineer', 'ג׳וניור מהנדס תוכנה', 'מהנדסת תוכנה ג\'וניור']) {
    assert.deepEqual(ids(q), ['entry', 'haifa', 'junior']);
  }
});

test('keeps city constraints and a truthful empty result', () => {
  assert.deepEqual(ids('Junior Software Engineer', 'חיפה'), ['haifa']);
  assert.deepEqual(ids('Junior Software Engineer', 'Tel Aviv'), ['entry', 'junior']);
  assert.deepEqual(ids('Junior Software Engineer', 'Jerusalem'), []);
  assert.deepEqual(ids('Junior Product Manager'), []);
});

test('English and Hebrew student queries have identical observed listing IDs', () => {
  for (const query of ['Student', 'Students', 'סטודנט', 'סטודנטית', 'סטודנטים']) {
    assert.deepEqual(ids(query), ['student', 'student-he']);
    assert.deepEqual(ids(query, 'חיפה'), ['student-he']);
  }
});

test('ordinary and no-experience searches do not change meaning', () => {
  assert.deepEqual(ids('Product Manager'), ['product']);
  assert.ok(ids('Software Engineer').includes('senior'));
  assert.deepEqual(ids('ללא ניסיון'), []);
  assert.deepEqual(ids('No experience'), []);
  assert.deepEqual(ids('Entry Level'), ['entry']);
});
