import test from 'node:test';
import assert from 'node:assert/strict';
import { israelPlace, parseWorkdayJobs, workdayEndpoint } from '../lib/workday-jobs.ts';
import { isIsraelLocation } from '../lib/israel-jobs-index.ts';

const board = { tenant: 'acme', host: 'wd5', site: 'External', company: 'Acme' };
const payload = { total: 4, jobPostings: [
  { title: 'Verification Engineer', externalPath: '/job/Israel-Tel-Aviv/Verification-Engineer_JR1', bulletFields: ['JR1'] },
  { title: 'Sales Lead, EMEA', externalPath: '/job/Germany-Munich/Sales-Lead_JR2', locationsText: '2 Locations', bulletFields: ['JR2'] },
  { title: 'Counsel', externalPath: '/job/Israel/Counsel_JR3', bulletFields: ['JR3'] },
  { title: 'Duplicate', externalPath: '/job/Israel-Haifa/Duplicate_JR1', bulletFields: ['JR1'] },
] };

test('Workday parser keeps only jobs whose primary location is Israel', () => {
  const jobs = parseWorkdayJobs(board, payload);
  assert.deepEqual(jobs.map(j => j.id), ['workday:acme:JR1', 'workday:acme:JR3']);
  assert.equal(jobs[0].location, 'Tel Aviv, Israel');
  assert.equal(jobs[1].location, 'Israel');
  assert.equal(jobs[0].url, 'https://acme.wd5.myworkdayjobs.com/en-US/External/job/Israel-Tel-Aviv/Verification-Engineer_JR1');
  assert.ok(jobs.every(j => isIsraelLocation(j.location) && j.provider === 'workday'));
});
test('Workday endpoint rejects unsafe board parts', () => {
  assert.throws(() => workdayEndpoint({ ...board, tenant: 'a/b' }));
  assert.throws(() => workdayEndpoint({ ...board, host: 'evil.com' }));
  assert.match(workdayEndpoint(board), /^https:\/\/acme\.wd5\.myworkdayjobs\.com\/wday\/cxs\/acme\/External\/jobs$/);
});

test('Workday place segment accepts the shapes employers actually publish', () => {
  assert.equal(israelPlace('Israel'), '');
  assert.equal(israelPlace('Israel-Tel-Aviv'), 'Tel Aviv');
  assert.equal(israelPlace('Tel-Aviv-Israel'), 'Tel Aviv');
  assert.equal(israelPlace('RehovotISR'), 'Rehovot');
  assert.equal(israelPlace('IL---Petah-Tikva'), 'Petah Tikva');
  assert.equal(israelPlace('Yokneam'), 'Yokneam');
  for (const other of ['Germany-Munich', 'USA-Indianapolis', 'Israel', 'Tel-Aviv', 'ISR', '']) {
    if (other === 'Israel') continue;
    assert.equal(israelPlace(other), null, other + ' must not be read as Israel');
  }
});
test('Workday parser keeps an ISR-suffixed posting and drops a foreign one', () => {
  const jobs = parseWorkdayJobs(board, { total: 2, jobPostings: [
    { title: 'Junior Systems Engineer', externalPath: '/job/RehovotISR/Junior-Systems-Engineer_R1', bulletFields: ['R1'] },
    { title: 'Accountant', externalPath: '/job/USA-Indianapolis/Accountant_R2', bulletFields: ['R2'] },
  ] });
  assert.deepEqual(jobs.map(j => j.id), ['workday:acme:R1']);
  assert.equal(jobs[0].location, 'Rehovot, Israel');
});
