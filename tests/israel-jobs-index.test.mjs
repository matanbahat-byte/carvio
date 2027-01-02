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

test('Hebrew "jobs" word in front of the role is not part of the role', () => {
  // 2027-01-01 January brief: "משרות סטודנט" (student jobs) returned nothing while the
  // singular "משרת סטודנט" returned 34 postings in production. The word for jobs is dropped,
  // the rest of the query is searched as written, and a query that is only a job word stays empty.
  const sample = { ...index, jobs: [
    job('1', 'PMO Student @ R&D', 'Netanya'),
    job('2', 'Bookkeeper & Payroll Accountant', 'Modiin'),
  ] };
  const ids = role => searchIsraelJobs(sample, { role }).jobs.map(j => j.id);
  assert.deepEqual(ids('משרות סטודנט'), ['1']);
  assert.deepEqual(ids('עבודות סטודנט'), ['1']);
  assert.deepEqual(ids('משרות סטודנטית'), ['1']);
  assert.deepEqual(ids('סטודנטים'), ['1']);
  assert.deepEqual(ids('משרות'), []);
  assert.deepEqual(ids('עבודות'), []);
  // A student word that belongs to another role is still not a student search.
  assert.deepEqual(ids('מדריך לסטודנט'), []);
});

test('a Hebrew work-model search answers with the listings that name it', () => {
  // The index has no work-model field; the only evidence is the listing's own text. Before this,
  // "משרות היברידיות" and "משרות חלקיות" returned nothing at all.
  const sample = { ...index, jobs: [
    job('1', 'Product Manager', 'Tel-Aviv, Israel (Hybrid)'),
    job('2', 'Bookkeeper', 'Tel Aviv, Israel (Part-time)'),
    job('3', 'Software Engineer', 'Tel Aviv, Israel'),
  ] };
  const ids = role => searchIsraelJobs(sample, { role }).jobs.map(j => j.id);
  assert.deepEqual(ids('משרות היברידיות'), ['1']);
  assert.deepEqual(ids('היברידי'), ['1']);
  assert.deepEqual(ids('משרות חלקיות'), ['2']);
  assert.deepEqual(ids('משרה חלקית'), ['2']);
  assert.deepEqual(ids('Product Manager'), ['1']);
});

test('related roles are labeled, ordered after direct matches, and never counted as direct', () => {
  const sample = { ...index, jobs: [
    job('1', 'Global Procurement Manager', 'Tel Aviv, Israel', '2026-12-14T00:00:00.000Z'),
    job('2', 'Supply Chain Manager', 'Haifa, Israel', '2026-12-01T00:00:00.000Z'),
    job('3', 'Logistics Manager', 'Tel Aviv, Israel', '2026-12-13T00:00:00.000Z'),
  ] };
  const r = searchIsraelJobs(sample, { role: 'Supply Chain Manager' });
  assert.deepEqual(r.jobs.map(j => j.id), ['2', '1', '3']);
  assert.deepEqual(r.jobs.map(j => j.direct), [true, false, false]);
  assert.equal(r.directTotal, 1);
  const noDirect = searchIsraelJobs({ ...sample, jobs: sample.jobs.filter(j => j.id !== '2') }, { role: 'Supply Chain Manager' });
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
  // 2026-12-30 (P0 search quality brief): Software Engineer and Software Developer are the
  // same role, so both are direct for מפתח תוכנה. Before this, the translation reached only
  // the literal English title and 259 of 275 software engineering jobs were not direct.
  const translated = searchIsraelJobs(sample, { role: 'מפתח תוכנה', exact: true });
  assert.equal(translated.jobs.find(j => j.id === '3')?.direct, true);
  assert.equal(translated.jobs.find(j => j.id === '2')?.direct, true);
  assert.equal(translated.directTotal, 2);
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
  // Distinct titles, same role: the result list shows one line per employer and title, so the
  // fixture keeps five separate requisitions distinguishable while every one still matches.
  const mk = (id, extra) => ({ id, title: 'Product Manager ' + id, company: 'A', location: 'Tel Aviv, Israel', url: 'https://x.test/' + id, provider: 'greenhouse', postedAt: null, ...extra });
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
    const r = searchIsraelJobs(sample, { role, city: 'תל אביב' });
    assert.deepEqual(r.jobs.map(({ id, direct }) => [id, direct]), [['2', true], ['1', false], ['5', false]]);
    assert.equal(r.directTotal, 1);
  }
  assert.equal(searchIsraelJobs(sample, { role: 'People Operations Manager' }).jobs[0]?.direct, true);
});

test('logistics translations keep true managers direct and related titles in the chosen city', () => {
  const sample = { ...index, jobs: [
    job('1', 'Logistics Manager', 'Tel Aviv'),
    job('2', 'Head of Supply Chain', 'Tel Aviv'),
    job('3', 'Global Logistics & Shipping Coordinator', 'Haifa'),
    job('4', 'Chief Financial Officer', 'Tel Aviv'),
  ] };
  for (const role of ['מנהל לוגיסטיקה', 'מנהלת לוגיסטיקה', 'Logistics Manager']) {
    const r = searchIsraelJobs(sample, { role, city: 'TLV' });
    assert.deepEqual(r.jobs.map(({id,direct}) => [id,direct]), [['1',true],['2',false]]);
  }
  assert.deepEqual(searchIsraelJobs(sample, { role: 'מנהל לוגיסטיקה', city: 'חיפה' }).jobs.map(({id,direct}) => [id,direct]), [['3',false]]);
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
