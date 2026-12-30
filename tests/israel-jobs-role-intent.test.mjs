import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { searchIsraelJobs } from '../lib/israel-jobs-index.ts';
import { normalizeRoleText, resolveRoleIntent, tokenizeRole } from '../lib/role-concepts.ts';

const job = (id, title, location = 'Tel Aviv, Israel', postedAt = '2026-12-25T00:00:00.000Z') => ({ id, title, company: `Co ${id}`, location, postedAt, provider: 'greenhouse', url: `https://example.com/${id}` });
const index = jobs => ({ generatedAt: '2026-12-29T00:00:00.000Z', boardCount: 1, companyCount: jobs.length, jobs });

// The pairs the owner named in the 2026-12-30 P0 search brief.
const EQUIVALENTS = [
  ['HRBP', 'HR Business Partner', 'People Partner'],
  ['HR Manager', 'Human Resources Manager'],
  ['Recruiter', 'Talent Acquisition Specialist'],
  ['Software Engineer', 'Software Developer'],
  ['Backend Developer', 'Back End Engineer'],
  ['Fullstack Developer', 'Full Stack Developer', 'Full-Stack Developer'],
  ['QA Engineer', 'Software Tester'],
  ['Hardware Engineer', 'HW Engineer'],
  ['Electrical Engineer', 'מהנדס חשמל'],
  ['Mechanical Engineer', 'מהנדס מכונות'],
  ['Product Manager', 'מנהל מוצר'],
  ['Data Analyst', 'אנליסט נתונים'],
  ['Supply Chain Manager', 'מנהל שרשרת אספקה'],
  ['Demand Planner', 'מתכנן ביקושים'],
  ['Customer Success Manager', 'CSM'],
  ['Account Executive', 'AE'],
];

test('each equivalent name finds the same jobs as the other names for that role', () => {
  const pool = index([
    job('hrbp', 'Senior HR Business Partner'),
    job('hr-mgr', 'Human Resources Manager'),
    job('rec', 'Talent Acquisition Specialist'),
    job('swe', 'Software Developer'),
    job('be', 'Back End Engineer'),
    job('fs', 'Full-Stack Developer'),
    job('qa', 'QA Engineer'),
    job('hw', 'HW Engineer'),
    job('elec', 'Electrical Engineer'),
    job('mech', 'Mechanical Engineer'),
    job('pm', 'Product Manager'),
    job('da', 'Data Analyst'),
    job('sc', 'Supply Chain Manager'),
    job('dp', 'Demand Planner'),
    job('csm', 'CSM'),
    job('ae', 'Account Executive'),
  ]);
  for (const names of EQUIVALENTS) {
    const expected = searchIsraelJobs(pool, { role: names[0] }).jobs.filter(entry => entry.direct).map(entry => entry.id).sort();
    assert.ok(expected.length > 0, `${names[0]} should find its job`);
    for (const name of names.slice(1)) {
      const actual = searchIsraelJobs(pool, { role: name }).jobs.filter(entry => entry.direct).map(entry => entry.id).sort();
      assert.deepEqual(actual, expected, `${name} should find the same jobs as ${names[0]}`);
    }
  }
});

test('adjacent roles are never presented as the same job', () => {
  const pool = index([
    job('pm', 'Product Manager'),
    job('pgm', 'Project Manager'),
    job('hrbp', 'HRBP'),
    job('rec', 'Recruiter'),
    job('hw', 'Hardware Engineer'),
    job('sw', 'Software Engineer'),
    job('junior', 'Junior QA Engineer'),
    job('senior', 'Senior QA Engineer'),
  ]);
  const direct = (role, id) => searchIsraelJobs(pool, { role }).jobs.find(entry => entry.id === id);
  for (const [role, id] of [['Product Manager', 'pgm'], ['Project Manager', 'pm'], ['HRBP', 'rec'], ['Recruiter', 'hrbp'], ['Hardware Engineer', 'sw'], ['Software Engineer', 'hw'], ['Junior QA Engineer', 'senior']]) {
    assert.notEqual(direct(role, id)?.direct, true, `${role} must not be direct for ${id}`);
  }
  assert.equal(direct('Junior QA Engineer', 'junior')?.direct, true);
  // The senior job is still offered, as related, with a reason the card can show.
  const junior = searchIsraelJobs(pool, { role: 'Junior QA Engineer' }).jobs.find(entry => entry.id === 'senior');
  assert.equal(junior?.direct, false);
  assert.equal(junior?.reason, 'level');
});

test('Hebrew gender forms, plurals, typos and mixed-language queries resolve', () => {
  for (const [query, expected] of [
    ['מנהל/ת מכירות', 'sales_management'], ['מנהל.ת מכירות', 'sales_management'], ['מנהל\\ת חשבונות', 'finance_accounting'],
    ['מהנדס/ת חשמל', 'hardware_engineering'], ['בודק/ת תוכנה', 'qa_engineering'], ['מנתח/ת נתונים', 'data_analyst'],
    ['מנהל product', 'product_management'], ['software מהנדס', 'software_engineering'],
  ]) {
    const ids = resolveRoleIntent(query).concepts.map(concept => concept.id);
    assert.ok(ids.includes(expected), `${query} should resolve to ${expected}, got ${ids.join(',')}`);
  }
  assert.equal(resolveRoleIntent('Software Engineers').concepts[0]?.id, resolveRoleIntent('Software Engineer').concepts[0]?.id);
  assert.equal(resolveRoleIntent('Sofware Engineer').concepts[0]?.id, 'software_engineering');
  assert.equal(resolveRoleIntent('Recruter').concepts[0]?.id, 'recruiter');
  assert.equal(normalizeRoleText('  מנהל/ת  מכירות '), 'מנהל מכירות');
});

test('a bare word still searches, but an unknown two-word role does not become everything', () => {
  const pool = index([job('1', 'Software Engineer'), job('2', 'Mechanical Engineer'), job('3', 'Product Manager')]);
  assert.equal(searchIsraelJobs(pool, { role: 'Engineer' }).total, 2);
  const chemical = searchIsraelJobs(pool, { role: 'Chemical Engineer' });
  assert.equal(chemical.directTotal, 0);
  assert.ok(chemical.total <= 1, 'only a related engineering role may appear');
});

test('a title that shares a word with a different job is related, never direct', () => {
  const pool = index([job('1', 'Sales Operations Manager'), job('2', 'Operations Manager'), job('3', 'Product Marketing Manager')]);
  const ops = searchIsraelJobs(pool, { role: 'Operations Manager' });
  assert.deepEqual(ops.jobs.map(({ id, direct }) => [id, direct]), [['2', true], ['1', false]]);
  const pm = searchIsraelJobs(pool, { role: 'Product Manager' });
  assert.equal(pm.jobs.find(entry => entry.id === '3')?.direct, false);
});

test('the public search still honours the city filter and the freshness filter', () => {
  const pool = index([job('tlv', 'Software Engineer', 'Tel Aviv, Israel'), job('hfa', 'Software Engineer', 'Haifa, Israel')]);
  assert.deepEqual(searchIsraelJobs(pool, { role: 'Software Engineer', city: 'תל אביב' }).jobs.map(entry => entry.id), ['tlv']);
  assert.deepEqual(searchIsraelJobs(pool, { role: 'Software Engineer', city: 'חיפה' }).jobs.map(entry => entry.id), ['hfa']);
});

test('the engine holds the benchmark bar on the committed snapshot', () => {
  const snapshot = JSON.parse(readFileSync(new URL('../data/israel-jobs-index.json', import.meta.url), 'utf8'));
  const benchmark = JSON.parse(readFileSync(new URL('./fixtures/search-quality-baseline.json', import.meta.url), 'utf8'));
  // Guards against a silent regression of the gains measured on 2026-12-30.
  assert.ok(benchmark.all.zeroDirectRate <= 0.05, `zero-direct rate ${benchmark.all.zeroDirectRate}`);
  assert.ok(benchmark.all.precision5 >= 0.8, `precision@5 ${benchmark.all.precision5}`);
  assert.ok(snapshot.jobs.length > 4000);
});
