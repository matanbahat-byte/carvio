import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import test from 'node:test';
import {searchPublicIsraelJobs, jobFreshAt} from '../lib/israel-jobs-index.ts';
import {verifiedPublicIndex} from '../lib/public-job-inventory.ts';

const read = name => readFileSync(new URL(name, import.meta.url), 'utf8');
const corpus=verifiedPublicIndex(JSON.parse(read('../data/israel-jobs-index.json')));
const roles=['Data Analyst','Product Manager','HR Business Partner','Customer Success','Supply Chain Manager','Software Engineer','Marketing Manager','Financial Analyst','משרת סטודנט','מנהל משאבי אנוש','מנהל תפעול','מזכירה',"משרת ג'וניור",'מנהל מכירות','מנהל רכש, מנהל תפעול'];

test('both public routes call the same full-inventory lookup and preview uses five', () => {
  assert.match(read('../app/find/page.tsx'), /searchPublicIsraelJobs\(publicIsraelJobsIndex,\{role:q,city:cityFilter,limit:5,since\}\)/);
  assert.match(read('../app/israel-jobs/page.tsx'), /searchPublicIsraelJobs\(publicIsraelJobsIndex, \{ role: q, city, limit: pageSize, offset:/);
});

test('preview and directory counts and top IDs agree for every requested Hebrew or English role, with and without a city', () => {
  for (const role of roles) for (const city of ['', 'תל אביב', 'Tel Aviv']) {
    const preview=searchPublicIsraelJobs(corpus,{role,city,limit:5});
    const directory=searchPublicIsraelJobs(corpus,{role,city,limit:30});
    assert.deepEqual({...preview,jobs:[]},{...directory,jobs:[]}, `${role} / ${city}`);
    assert.deepEqual(preview.jobs,directory.jobs.slice(0,5), `${role} / ${city}`);
    assert.equal(preview.jobs.length,Math.min(preview.total,5));
    assert.ok(preview.directTotal<=preview.total);
  }
});

test('directory pages expose all unique full results without changing counts or scan filters', () => {
  const role='Software Engineer'; const query={role,city:'Tel Aviv',since:'7d',limit:30};
  const first=searchPublicIsraelJobs(corpus,query);
  const full=searchPublicIsraelJobs(corpus,{role,limit:30});
  assert.ok(full.total>30);
  const pages=Array.from({length:Math.ceil(full.total/30)},(_,i)=>searchPublicIsraelJobs(corpus,{role,limit:30,offset:30*i}));
  assert.ok(pages.every(p=>[p.total,p.companies,p.directTotal].join('|')===[full.total,full.companies,full.directTotal].join('|')));
  const ids=pages.flatMap(page=>page.jobs.map(j=>j.id));
  assert.equal(ids.length,full.total); assert.equal(new Set(ids).size,full.total);
  assert.deepEqual(searchPublicIsraelJobs(corpus,{role,limit:30,offset:999999}),pages.at(-1));
  assert.ok(first.jobs.every(job=>/tel[ -]aviv|\btlv\b/i.test(job.location) || job.location.includes('תל אביב')));
  assert.ok(first.jobs.every(job=>jobFreshAt(job)>=Date.parse(corpus.generatedAt)-7*86400000));
  assert.equal(searchPublicIsraelJobs(corpus,{role:'QZX-no-vacancies',limit:5}).total,0);
});

test('the week count on the results header is a real subset of the total, and the page only shows it when it is', () => {
  for (const role of ['Product Manager', 'Software Engineer', 'מנהל מכירות']) {
    const all=searchPublicIsraelJobs(corpus,{role,limit:1});
    const week=searchPublicIsraelJobs(corpus,{role,limit:1,since:'7d'});
    assert.ok(week.total<=all.total, `${role}: week ${week.total} > total ${all.total}`);
  }
  const page=read('../app/find/page.tsx');
  assert.match(page, /searchPublicIsraelJobs\(publicIsraelJobsIndex, \{ role: q, city: cityFilter, limit: 1, since: "7d" \}\)\.total/);
  assert.match(page, /freshWeek < matches\.total/);
  assert.match(page, /מהן חדשות מהשבוע האחרון/);
});
