import test from 'node:test';
import assert from 'node:assert/strict';
import { isIsraelLocation, searchIsraelJobs } from '../lib/israel-jobs-index.ts';

const now = Date.parse('2026-12-20T18:00:00Z');
const job = (id, title, extra = {}) => ({ id, title, company: id, location: 'Tel Aviv, Israel', url: `https://careers.example.test/jobs/${id}`, provider: 'greenhouse', postedAt: null, ...extra });
const idx = (jobs, extra = {}) => ({ generatedAt: new Date(now).toISOString(), boardCount: 7, companyCount: jobs.length, jobs, ...extra });
const find = (jobs, role, criteria = {}) => searchIsraelJobs(idx(jobs), { role, exact: true, now, limit: 50, ...criteria });
const directIds = result => result.jobs.filter(j => j.direct).map(j => j.id).sort();

test('natural Hebrew and English phrasing yields equivalent results without changing city', () => {
  const jobs = [job('a', 'Product Manager'), job('b', 'Product Manager', { location: 'Haifa, Israel' }), job('c', 'Product Marketing Manager')];
  for (const role of ['looking for a product manager job in Israel', 'מחפשת משרה כמנהלת מוצר בישראל', 'מחפש עבודה כמנהל מוצר בישראל']) {
    const result = find(jobs, role, { city: 'TLV' });
    assert.deepEqual(directIds(result), ['a']);
    assert.equal(result.effectiveCity, 'TLV');
  }
  assert.equal(find(jobs, 'Product Manager in Haifa').effectiveCity, 'haifa');
  assert.deepEqual(directIds(find(jobs, 'Product Manager in Haifa')), ['b']);
  assert.equal(find(jobs, 'Product Manager in Haifa', { city: 'TLV' }).total, 0);
  assert.equal(find(jobs, 'Product Manager in Berlin').total, 0);
});

test('families keep exact HR, recruiting, project and planning intent separate', () => {
  const jobs = [job('a', 'HR Business Partner'), job('b', 'Talent Acquisition Manager'), job('c', 'HR Director'), job('d', 'VP HR'), job('e', 'People Business Partner'), job('f', 'Project Manager'), job('g', 'Program Manager'), job('h', 'Demand Planner'), job('i', 'Supply Planner'), job('j', 'Financial Planner'), job('k', 'Senior Planner')];
  const exact = (role, expected) => assert.deepEqual(directIds(find(jobs, role)), expected, role);
  exact('HRBP', ['a', 'e']); exact('שותפה עסקית משאבי אנוש', ['a', 'e']);
  exact('HR Director', ['c']); exact('גיוס', ['b']); exact('VP Human Resources', ['d']);
  exact('מנהל פרויקטים', ['f']); exact('Demand Planner', ['h']); exact('פלנר', ['h', 'i', 'k']); exact('Senior Planner', ['k']);
  assert.equal(find(jobs, 'Project Manager').jobs.find(j => j.id === 'g')?.direct, false);
  assert.equal(find(jobs, 'Project Manager').relatedTotal, 1);
  assert.ok(find(jobs, 'מנהל פרויקטים').alternatives.includes('Project Manager'));
});

test('explicit level rejects conflicting and unknown evidence; no experience is a distinct fact', () => {
  const jobs = [job('a', 'Junior Backend Developer'), job('b', 'Senior Software Developer'), job('c', 'Software Developer'), job('d', 'Software Engineering Team Lead'), job('e','Junior Sales Development Representative'), job('f', 'Software Developer Mid-Level'), job('g', 'Junior Developer - No Experience Required'), job('h', 'Marketing Intern'), job('i', 'VP, Engineering'), job('j', 'Student Position, QA'), job('k', 'Executive Assistant'), job('l', 'Product Manager, Student Experience')];
  assert.deepEqual(directIds(find(jobs, 'Junior Developer')), ['a', 'g']);
  assert.deepEqual(directIds(find(jobs, 'מפתח תוכנה ג׳וניור')), ['a', 'g']);
  assert.deepEqual(directIds(find(jobs, 'Senior Software Developer')), ['b']);
  assert.deepEqual(directIds(find(jobs, 'Mid-Level Software Developer')), ['f']);
  assert.deepEqual(directIds(find(jobs, 'משרה ללא ניסיון')), ['g']);
  assert.deepEqual(directIds(find(jobs, 'Working Student')), ['j']);
  assert.deepEqual(directIds(find(jobs, 'internship')), ['h']);
  assert.deepEqual(directIds(find(jobs, 'executive')), ['i']);
  assert.equal(find(jobs, 'Junior Software Developer').alternatives.length, 0);
  assert.equal(find(jobs, 'Software Developer').jobs.find(j => j.id === 'c')?.seniority, 'unknown');
});

test('Israel geography is a hard filter and never treats an unqualified remote or district as a city', () => {
  const jobs = [job('a', 'Software Engineer', { location: 'Remote from Israel' }), job('b', 'Software Engineer', { location: 'Remote' }), job('c', 'Software Engineer', { location: 'Chicago, IL' }), job('d', 'Software Engineer', { location: 'London / Tel Aviv, Israel' }), job('e', 'Software Engineer', { location: 'Herzliya, Tel Aviv District, Israel' }), job('f', 'Software Engineer', { location: 'Tel Aviv, Germany' }), job('g', 'Software Engineer', { location: 'Remote worldwide, excluding Israel' })];
  assert.equal(isIsraelLocation('Remote Germany'), false);
  assert.equal(isIsraelLocation('Remote from Israel'), true);
  assert.equal(isIsraelLocation('Boston Office + Ireland Office + Israel - Office - Tel-Aviv'), true);
  assert.deepEqual(directIds(find(jobs, 'Software Engineer')), ['a', 'd', 'e']);
  assert.deepEqual(directIds(find(jobs, 'Software Engineer', { city: 'תל אביב' })), ['d']);
  assert.equal(find(jobs, 'Software Engineer', { city: 'London' }).total, 0);
});

test('trusted closure, unreachable feed and first-seen are distinct', () => {
  const jobs = [job('greenhouse:down:a', 'Data Analyst'), job('branded', 'Data Analyst', { url: 'https://employer.example.test/jobs/branded' }), job('gone', 'Data Analyst'), job('bad', 'Data Analyst', { url: 'http://example.test/jobs/bad' }), job('listed', 'Data Analyst')];
  const result = searchIsraelJobs(idx(jobs, { unavailableBoards: ['greenhouse:down'] }), { role: 'Data Analyst', availabilityById: new Map([['gone', 'not-published'], ['listed', 'published']]) });
  assert.deepEqual(result.jobs.map(({ id, availability }) => [id, availability]), [['listed', 'published'], ['branded', 'indexed'], ['greenhouse:down:a', 'unknown']]);
});

test('de-duplicates tracked URLs across sources; prefers direct employer duplicate without collapsing multiple requisitions', () => {
  const jobs = [
    job('ats', 'Product Manager', { company: 'ACME', location: 'Tel Aviv', url: 'https://boards.greenhouse.io/acme/jobs/10?gh_src=1' }),
    job('tracked', 'Product Manager', { company: 'ACME', location: 'Tel Aviv', url: 'https://job-boards.greenhouse.io/acme/jobs/10?utm_source=x' }),
    job('brand', 'Product Manager', { company: 'Acme', location: 'תל אביב, ישראל', url: 'https://careers.acme.test/jobs/42', provider: 'lever' }),
    job('separate-requisition-1', 'Product Manager', { company: 'OtherCo', location: 'Tel Aviv' }),
    job('separate-requisition-2', 'Product Manager', { company: 'OtherCo', location: 'Tel Aviv' }),
    job('separate-city', 'Product Manager', { company: 'ACME', location: 'Haifa, Israel' }),
  ];
  assert.deepEqual(directIds(find(jobs, 'Product Manager')), ['brand', 'separate-city', 'separate-requisition-1', 'separate-requisition-2']);
  // In a single board, tracking variants have the same canonical job URL.
  assert.equal(find(jobs.filter(j => ['ats', 'tracked'].includes(j.id)), 'Product Manager').total, 1);
});

test('mode, experience, and actual posting date are hard filters and company is still opt-in', () => {
  const jobs = [
    job('r', 'Junior Data Analyst - No Experience Required', { location: 'Remote from Israel', company: 'TalentCo', postedAt: '2026-12-20T12:00:00Z' }),
    job('u', 'Data Analyst', { company: 'TalentCo', firstSeenAt: '2026-12-20T12:00:00Z' }),
    job('h', 'Data Analyst', { location: 'Tel Aviv, Israel (Hybrid)' }),
    job('s', 'Remote Sensing Data Analyst', { location: 'Tel Aviv' }),
    job('o', 'Data Analyst (On-site)'),
    job('v', 'Data Analyst - No Experience in Finance Required')
  ];
  assert.deepEqual(directIds(find(jobs, 'Data Analyst', { workMode: 'remote' })), ['r']);
  assert.deepEqual(directIds(find(jobs, 'Data Analyst', { workMode: 'hybrid' })), ['h']);
  assert.deepEqual(directIds(find(jobs, 'Data Analyst', { workMode: 'onsite' })), ['o']);
  assert.deepEqual(directIds(find(jobs, 'Data Analyst', { seniority: 'junior', experience: 'no-experience', postedSince: '24h' })), ['r']);
  assert.deepEqual(directIds(find(jobs, 'Data Analyst', { since: '24h' })), ['r', 'u']);
  assert.deepEqual(directIds(find(jobs, 'Data Analyst', { postedSince: '24h' })), ['r']);
  assert.equal(find(jobs, 'TalentCo').total, 0);
  assert.deepEqual(directIds(find(jobs, 'TalentCo', { includeExactCompany: true, workMode: 'remote' })), ['r']);
});
