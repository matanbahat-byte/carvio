import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { metroLocations, metroArea, searchMetro } from '../lib/nyc-market.ts';
const {jobs,checked}=JSON.parse(fs.readFileSync('data/nyc-openings.json','utf8'));
test('US pilot excludes unrelated cities and retains explicit multiple locations',()=>{
 for(const s of ['Newark, CA','Newark, DE','York, UK','New York Mills, NY','Remote, United States','Albany, New York','Camden, NJ'])assert.equal(metroLocations(s),'');
 assert.equal(metroLocations('Livingston, NJ / New York, NY / San Francisco, CA'),'Livingston, NJ / New York, NY');
 assert.equal(metroArea('Jersey City, NJ'),'Jersey City');
 assert.equal(metroArea('New York City'),'NYC');
 assert.equal(metroArea('Orlando'),'');
});
test('Local inventory has distinct, HTTPS job links and valid dates',()=>{
 assert.ok(jobs.length>=2000);
 assert.equal(new Set(jobs.map(j=>j.url)).size,jobs.length);
 for(const j of jobs){
  assert.equal(new URL(j.url).protocol,'https:');
  assert.ok(j.location&&j.company&&j.title&&j.track&&Date.parse(j.date)<=Date.parse(checked));
  assert.ok(!j.until||Date.parse(j.until)>Date.parse(checked));
 }
});
test('Search filters and expiry work independently of Israeli listings',()=>{
 const a=searchMetro(jobs,'NJ','','',true,Date.parse(checked));
 assert.ok(a.length>0&&a.every(j=>j.early&&j.location.includes(', NJ')));
 const b=searchMetro(jobs,'NYC','analyst','',false,Date.parse(checked));
 assert.ok(b.length>0&&b.every(j=>j.location.includes(', NY')));
 assert.equal(searchMetro([{...jobs[0],until:'2020-01-01'}],'','','',false,Date.now()).length,0);
});
import { campusSignal } from '../lib/camvio-fit.ts';
test('CAMVIO distinguishes experience signals from titles',()=>{
 assert.equal(campusSignal('Analyst'),'');
 assert.equal(campusSignal('Senior Analyst',undefined,'2 years experience'),'');
 assert.equal(campusSignal('Analyst',undefined,'3+ years of experience and 1 year of experience in SQL'),'');
 assert.ok(campusSignal('Finance Intern'));
 assert.ok(campusSignal('Analyst',undefined,'Two years of relevant experience'));
 assert.ok(metroLocations('New York, NY (HQ)').length);
});
