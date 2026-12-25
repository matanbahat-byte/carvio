import test from 'node:test';
import assert from 'node:assert/strict';
import { isIsraelLocation, searchIsraelJobs, jobsForCompanies } from '../lib/israel-jobs-index.ts';

const job = (id, title, location, postedAt = '2026-12-01T00:00:00.000Z') => ({ id, title, company: 'Co' + id, location, url: `https://example.com/${id}`, provider: 'greenhouse', postedAt });
const index = { generatedAt: '2026-12-09T00:00:00.000Z', boardCount: 1, companyCount: 4, jobs: [
  job('1', 'Senior Product Manager', 'Tel Aviv, Israel'),
  job('2', 'Product Manager - Growth', 'Herzliya'),
  job('3', 'Manager, Product Marketing', 'Tel Aviv', '2026-12-05T00:00:00.000Z'),
  job('4', 'Software Engineer', 'Tel Aviv'),
] };

test('Israel location needs explicit evidence', () => {
  assert.equal(isIsraelLocation('Tel Aviv'), true);
  assert.equal(isIsraelLocation('Herzliya, Israel'), true);
  assert.equal(isIsraelLocation('Tel Aviv, Germany'), false);
  assert.equal(isIsraelLocation('Remote'), false);
  assert.equal(isIsraelLocation('New York, NY'), false);
  assert.equal(isIsraelLocation(''), false);
});
test('role search ranks exact matches before similar ones and filters by city', () => {
  const all = searchIsraelJobs(index, { role: 'Product Manager' });
  assert.deepEqual(all.jobs.map(j => j.id).slice(0, 2).sort(), ['1', '2']);
  assert.equal(all.jobs.find(j => j.id === '4'), undefined);
  assert.equal(all.jobs.find(j => j.id === '3')?.tier, 2);
  const tlv = searchIsraelJobs(index, { role: 'Product Manager', city: 'תל אביב' });
  assert.ok(tlv.jobs.every(j => j.location.includes('Tel Aviv')));
  assert.equal(tlv.jobs.find(j => j.id === '2'), undefined);
});
test('empty role returns nothing and limit is respected', () => {
  assert.equal(searchIsraelJobs(index, { role: ' ' }).total, 0);
  assert.equal(searchIsraelJobs(index, { role: 'Product Manager', limit: 1 }).jobs.length, 1);
});

test('public index matches common singular and plural job-title nouns in both directions', () => {
  const sample = { ...index, jobs: [
    job('1', 'Data Analyst', 'Tel Aviv'),
    job('2', 'Senior Data Analysts', 'Haifa'),
    job('3', 'Data Analytics Manager', 'Tel Aviv'),
    job('4', 'Software Engineers', 'Tel Aviv'),
    job('5', 'אנליסטים נתונים', 'Tel Aviv'),
    job('6', 'אנליסטיות נתונים', 'Tel Aviv'),
    job('7', 'Data Scientist', 'Tel Aviv'),
  ] };
  const find = (role, city) => searchIsraelJobs(sample, { role, city, exact: true });
  const ids = (role, city) => find(role, city).jobs.map(j => [j.id, j.direct]);
  assert.deepEqual(find('data analysts'), find('data analyst'));
  assert.deepEqual(ids('data analysts', 'תל אביב'), [['1', true], ['5', true], ['6', true]]);
  assert.deepEqual(ids('Data Analysts', 'חיפה'), [['2', true]]);
  for (const role of ['אנליסטים נתונים', 'אנליסטי נתונים', ' אנליסטים־נתונים ']) {
    assert.deepEqual(find(role), find('אנליסט נתונים'), role);
    assert.ok(ids(role, 'תל אביב').some(([id, direct]) => id === '5' && direct));
  }
  assert.deepEqual(find('אנליסטיות נתונים'), find('אנליסטית נתונים'));
  assert.ok(ids('אנליסטיות נתונים', 'תל אביב').some(([id, direct]) => id === '6' && direct));
  assert.deepEqual(ids('Software Engineer'), [['4', true]]);
  assert.deepEqual(ids('מהנדסי תוכנה'), [['4', true]]);
  assert.deepEqual(ids('data analyt'), []);
  assert.deepEqual(ids('data analytic'), []);
  assert.deepEqual(ids('analystics'), []);
  assert.deepEqual(ids('data analysts', 'Jerusalem'), []);
});

test('22 professions preserve complete ordered match identity across case, spacing, punctuation and number', () => {
  const roles = [
    ['Data Analyst', 'Data Analysts'],
    ['Product Manager', 'Product Managers'],
    ['Product Designer', 'Product Designers'],
    ['Software Engineer', 'Software Engineers'],
    ['Software Developer', 'Software Developers'],
    ['QA Engineer', 'QA Engineers'],
    ['Data Scientist', 'Data Scientists'],
    ['HR Business Partner', 'HR Business Partners'],
    ['Project Manager', 'Project Managers'],
    ['Marketing Manager', 'Marketing Managers'],
    ['Customer Success Manager', 'Customer Success Managers'],
    ['Supply Chain Manager', 'Supply Chain Managers'],
    ['Operations Manager', 'Operations Managers'],
    ['Sales Manager', 'Sales Managers'],
    ['Business Analyst', 'Business Analysts'],
    ['Financial Analyst', 'Financial Analysts'],
    ['Accountant', 'Accountants'],
    ['Bookkeeper', 'Bookkeepers'],
    ['Research Scientist', 'Research Scientists'],
    ['Legal Counsel', 'Legal Counsels'],
    ['Systems Engineer', 'Systems Engineers'],
    ['Analytics Engineer', 'Analytics Engineers'],
  ];
  const data = { ...index, jobs: roles.flatMap(([role, plural], i) => [
    job(`${i}-a`, role, 'Tel Aviv', '2026-12-08T03:00:00Z'),
    job(`${i}-b`, `Senior ${plural}`, 'Tel Aviv', '2026-12-07T03:00:00Z'),
    job(`${i}-c`, role, 'Haifa', '2026-12-08T02:00:00Z'),
    job(`${i}-d`, role, 'Tel Aviv', '2026-11-01T00:00:00Z'),
  ]) };
  for (const [role, plural] of roles) for (const criteria of [
    { exact:true }, { exact:true, city:'תל אביב', since:'7d' }, { exact:true, city:'Haifa', since:'24h' },
  ]) {
    const find = value => searchIsraelJobs(data, { ...criteria, role:value, limit:5000 });
    const baseline = find(role);
    assert.ok(baseline.directTotal > 0, role);
    for (const variant of [role.toLowerCase(), role.toUpperCase(), role.replace(/\w+$/, word=>word.toUpperCase()), plural, plural.toUpperCase(), plural.toLowerCase(), `  ${role.replaceAll(' ', '  ')}  `, role.replaceAll(' ', '‐'), `“${role}”!`]) assert.deepEqual(find(variant),baseline,variant);
  }
});

test('technical tokens do not collapse to another language, a domain or a title without the skill', () => {
  const titles = ['C++ Developer', 'C# Developer', 'C Developer', 'Net Developer', '.NET Developer', 'Node.js Developer', 'Node JS Developer', 'Developer, example.net', 'Developer', 'Java Developer'];
  const sample = { ...index, jobs: titles.map((title, i) => job(String(i), title, 'Tel Aviv')) };
  const find = (role, exact) => searchIsraelJobs(sample, { role, exact }).jobs.map(j => j.title);
  for (const role of ['C++ Developer', 'C# Developer', '.NET Developer', 'Node.js Developer']) {
    for (const q of [role, role.toUpperCase(), `  ${role.replace(' ', '  ')}  `, `${role}!`]) {
      assert.deepEqual(find(q, true), [role], q);
      assert.deepEqual(find(q, false), [role], q);
    }
  }
  assert.deepEqual(find('C Developer', true), ['C Developer']);
});

test('known Hebrew and English equivalents have one ordered result set and keep adjacent roles labeled', () => {
  const titles = ['HR Business Partner', 'Human Resources Business Partner', 'HRBP', 'HR Manager', 'HR Generalist', 'מנהל מוצר', 'מנהלת מוצר', 'Product Manager', 'QA Engineer', 'Software QA Engineer', 'QA Analyst', 'QA Engineer - Firmware Team', 'מדענית נתונים', 'Data Scientist', 'Research Scientist', 'מפתח תוכנה', 'Software Developer', 'Software Engineer'];
  const sample = { ...index, jobs: titles.map((title, i) => job(String(i).padStart(2,'0'), title, 'Tel Aviv')) };
  const find = role => searchIsraelJobs(sample,{role,exact:true,city:'תל אביב'}).jobs.map(j=>[j.title,j.direct,j.tier]);
  for (const group of [
    ['HRBP','Human Resources Business Partner','HR-Business Partners'], ['Software QA Engineer','Software QA Engineers'],
    ['Product Manager','מנהל־מוצר','מנהלות מוצר','מְנַהֵל מוצר'], ['Data Scientist','מדעני נתונים','מדענית נתונים'],
    ['Software Developer','מפתח תוכנה','מפתחות תוכנה'],
  ]) for(const q of group) assert.deepEqual(find(q),find(group[0]),q);
  assert.deepEqual(find('HRBP'), [['HR Business Partner',true,1], ['Human Resources Business Partner',true,1], ['HRBP',true,1], ['HR Manager',false,1], ['HR Generalist',false,1]]);
  assert.ok(!find('QA Engineer').some(([title])=>title==='QA Analyst'));
  assert.deepEqual(find('Software QA Engineer'), [['Software QA Engineer',true,1], ['QA Engineer',false,1]]);
  assert.ok(find('Data Scientist').some(([title,direct])=>title==='Research Scientist'&&!direct));
  assert.ok(find('Software Developer').some(([title,direct])=>title==='Software Engineer'&&!direct));
});

test('standalone Hebrew student searches find Student postings without widening other queries', () => {
  const sample = { ...index, jobs: [
    job('1', 'PMO Student @ R&D', 'Netanya', '2026-12-14T00:00:00.000Z'),
    job('2', 'Student Position - Legal Operations Internship', 'Tel Aviv, Israel', '2026-12-13T00:00:00.000Z'),
    job('3', 'Bookkeeper & Payroll Accountant', 'Modiin'),
    job('4', 'Graduate Software Engineer', 'Tel Aviv, Israel'),
    job('5', 'Product Manager, Studenthood Platform', 'Tel Aviv, Israel'),
  ] };
  const ids = (role, city) => searchIsraelJobs(sample, { role, city, exact: true }).jobs.map(j => j.id);
  for (const role of ['סטודנט', 'משרת סטודנט', 'סטודנטית', 'משרת סטודנטית', ' משרת־סטודנט ']) {
    assert.deepEqual(ids(role), ids('Student'), role);
    assert.deepEqual(ids(role, 'תל אביב'), ['2'], role);
  }
  assert.deepEqual(ids('Student'), ['1', '2']);
  assert.deepEqual(ids('Internship'), ['2']);
  assert.deepEqual(ids('Bookkeeper'), ['3']);
  assert.deepEqual(ids('מדריך לסטודנט'), []);
  assert.deepEqual(ids('סטודנט תוכנה'), []);
  assert.deepEqual(ids('QAXZV-NEVERMATCH-7281'), []);
});

test('related roles are labeled, ordered after direct matches, and never counted as direct', () => {
  const sample = { ...index, jobs: [
    job('1', 'Global Procurement Manager', 'Tel Aviv, Israel', '2026-12-14T00:00:00.000Z'),
    job('2', 'Supply Chain Manager', 'Haifa, Israel', '2026-12-01T00:00:00.000Z'),
    job('3', 'Logistics Manager', 'Tel Aviv, Israel', '2026-12-13T00:00:00.000Z'),
  ] };
  const r = searchIsraelJobs(sample, { role: 'Supply Chain Manager', exact: true });
  assert.deepEqual(r.jobs.map(j => j.id), ['2', '1', '3']);
  assert.deepEqual(r.jobs.map(j => j.direct), [true, false, false]);
  assert.equal(r.directTotal, 1);
  const noDirect = searchIsraelJobs({ ...sample, jobs: sample.jobs.filter(j => j.id !== '2') }, { role: 'Supply Chain Manager', exact: true });
  assert.equal(noDirect.directTotal, 0);
  assert.equal(noDirect.total, 2);
  assert.ok(noDirect.jobs.every(j => !j.direct));
  const wordSet = searchIsraelJobs(index, { role: 'Product Manager' });
  assert.equal(wordSet.jobs.find(j => j.id === '3')?.direct, false);
});

test('Hebrew student aliases and translated roles stay direct matches', () => {
  const sample = { ...index, jobs: [
    job('1', 'PMO Student @ R&D', 'Netanya', '2026-12-14T00:00:00.000Z'),
    job('2', 'Software Engineer', 'Tel Aviv, Israel'),
    job('3', 'Software Developer', 'Tel Aviv, Israel'),
  ] };
  const student = searchIsraelJobs(sample, { role: 'משרת סטודנט', exact: true });
  assert.equal(student.jobs[0]?.direct, true);
  assert.equal(student.directTotal, 1);
  const translated = searchIsraelJobs(sample, { role: 'מפתח תוכנה', exact: true });
  assert.equal(translated.jobs.find(j => j.id === '3')?.direct, true);
  assert.equal(translated.jobs.find(j => j.id === '2')?.direct, false);
  assert.equal(translated.directTotal, 1);
  const browsing = searchIsraelJobs(sample, { role: '', since: '7d', now: Date.parse('2026-12-15T00:00:00Z') });
  assert.ok(browsing.jobs.every(j => j.direct));
});

import { parseComeetJobs, comeetCareersUrl } from '../lib/comeet-jobs.ts';
test('Comeet page parser keeps only the company own posting pages and Israel country', () => {
  const board = { slug: 'acme', uid: '12.345' };
  const data = [
    { uid: '1.1', name: 'Backend Dev', company_name: 'Acme', url_comeet_hosted_page: 'https://www.comeet.com/jobs/acme/12.345/backend-dev/1.1', location: { name: 'Tel Aviv', country: 'IL' } },
    { uid: '2.2', name: 'Other', company_name: 'Acme', url_comeet_hosted_page: 'https://evil.example/jobs/acme/12.345/x/2.2', location: { name: 'Tel Aviv', country: 'IL' } },
    { uid: '3.3', name: 'Internal', is_internal: true, company_name: 'Acme', url_comeet_hosted_page: 'https://www.comeet.com/jobs/acme/12.345/internal/3.3', location: { name: 'Haifa', country: 'IL' } },
  ];
  const html = `<script>var COMPANY_POSITIONS_DATA = ${JSON.stringify(data)};\nvar x=1;</script>`;
  const { jobs } = parseComeetJobs(board, html);
  assert.equal(jobs.length, 1);
  assert.equal(jobs[0].id, 'comeet:acme:1.1');
  assert.equal(jobs[0].location, 'Tel Aviv, Israel');
  assert.equal(comeetCareersUrl(board), 'https://www.comeet.com/jobs/acme/12.345');
  assert.throws(() => comeetCareersUrl({ slug: '../x', uid: '1' }));
  assert.deepEqual(parseComeetJobs(board, '<html></html>').jobs, []);
});

test('freshness filter uses the posting date, then first-seen, and never invents newness', () => {
  const now = Date.parse('2026-12-10T08:00:00Z');
  const mk = (id, extra) => ({ id, title: 'Product Manager', company: 'A', location: 'Tel Aviv, Israel', url: 'https://x.test/' + id, provider: 'greenhouse', postedAt: null, ...extra });
  const index = { generatedAt: '2026-12-10T08:00:00Z', boardCount: 1, companyCount: 1, jobs: [
    mk('old', { postedAt: '2026-11-01T00:00:00Z' }),
    mk('today', { postedAt: '2026-12-10T01:00:00Z' }),
    mk('week', { postedAt: '2026-12-05T00:00:00Z' }),
    mk('seen', { firstSeenAt: '2026-12-10T02:00:00Z' }),
    mk('unknown', {}),
  ] };
  const ids = (since) => searchIsraelJobs(index, { role: 'Product Manager', since, now }).jobs.map(j => j.id);
  assert.deepEqual(ids('24h').sort(), ['seen', 'today']);
  assert.deepEqual(ids('7d').sort(), ['seen', 'today', 'week']);
  assert.equal(ids(undefined).length, 5);
  assert.equal(searchIsraelJobs(index, { role: '', since: '24h', now }).total, 2);
  assert.equal(searchIsraelJobs(index, { role: '' }).total, 0);
});

test('followed companies list their jobs and flag the ones newer than the last visit', () => {
  const mk = (id, company, postedAt) => ({ id, title: 'Engineer', company, location: 'Tel Aviv, Israel', url: 'https://x.test/' + id, provider: 'lever', postedAt });
  const idx = { generatedAt: '2026-12-10T00:00:00Z', boardCount: 1, companyCount: 2, jobs: [mk('1', 'Wolt', '2026-12-09T10:00:00Z'), mk('2', 'Wolt', '2026-11-01T00:00:00Z'), mk('3', 'Other', '2026-12-09T10:00:00Z')] };
  const r = jobsForCompanies(idx, ['wolt'], '2026-12-05T00:00:00Z');
  assert.deepEqual(r.jobs.map(j => [j.id, j.isNew]), [['1', true], ['2', false]]);
  assert.equal(r.byCompany.Wolt, 2);
  assert.equal(jobsForCompanies(idx, ['wolt']).jobs.some(j => j.isNew), false);
  assert.equal(jobsForCompanies(idx, []).jobs.length, 0);
});

test('English and Hebrew general operations searches keep specialized roles related and city filters intact', () => {
  const sample = { ...index, jobs: [
    job('1', 'People Operations Manager', 'Tel Aviv', '2026-12-15T00:00:00.000Z'),
    job('2', 'Operations Manager, Oasis', 'Tel Aviv', '2026-12-12T00:00:00.000Z'),
    job('3', 'Senior Operations Manager', 'Haifa'),
    job('4', 'Operations Assistant', 'Tel Aviv'),
    job('5', 'Sales Operations Manager', 'Tel Aviv', '2026-12-14T00:00:00.000Z'),
  ] };
  for (const role of ['Operations Manager', 'מנהל תפעול', 'מנהלת תפעול']) {
    const r = searchIsraelJobs(sample, { role, city: 'תל אביב', exact: true });
    assert.deepEqual(r.jobs.map(({ id, direct }) => [id, direct]), [['2', true], ['1', false], ['5', false]]);
    assert.equal(r.directTotal, 1);
  }
  assert.equal(searchIsraelJobs(sample, { role: 'People Operations Manager', exact: true }).jobs[0]?.direct, true);
});

test('logistics translations keep true managers direct and related titles in the chosen city', () => {
  const sample = { ...index, jobs: [
    job('1', 'Logistics Manager', 'Tel Aviv'),
    job('2', 'Head of Supply Chain', 'Tel Aviv'),
    job('3', 'Global Logistics & Shipping Coordinator', 'Haifa'),
    job('4', 'Chief Financial Officer', 'Tel Aviv'),
  ] };
  for (const role of ['מנהל לוגיסטיקה', 'מנהלת לוגיסטיקה', 'Logistics Manager']) {
    const r = searchIsraelJobs(sample, { role, city: 'TLV', exact: true });
    assert.deepEqual(r.jobs.map(({id,direct}) => [id,direct]), [['1',true],['2',false]]);
  }
  assert.deepEqual(searchIsraelJobs(sample, { role: 'מנהל לוגיסטיקה', city: 'חיפה', exact: true }).jobs.map(({id,direct}) => [id,direct]), [['3',false]]);
});

test('cyber spellings include only real security-adjacent infrastructure roles without dropping the city', () => {
  const sample = { ...index, jobs: [
    job('1', 'Cybersecurity Engineer', "Be’er Sheva"),
    job('2', 'Senior System Administrator (IT, Cloud & Security)', "Be'er Sheva"),
    job('3', 'Senior System Administrator (IT, Cloud)', 'Beer Sheva'),
    job('4', 'Cyber Security Analyst', 'Tel Aviv'),
  ] };
  for (const role of ['סייבר', 'אבטחת סייבר', 'Cyber Security', 'Cybersecurity']) {
    assert.deepEqual(searchIsraelJobs(sample,{role,city:'באר שבע',exact:true}).jobs.map(({id,direct}) => [id,direct]), [['1',true],['2',false]]);
  }
});
