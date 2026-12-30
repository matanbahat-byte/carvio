import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import test from 'node:test';
import {verifiedPublicIndex} from '../lib/public-job-inventory.ts';
import {summarizeJobInventory} from '../lib/daily-alert-inventory.ts';
import {marketStats} from '../lib/israel-market-stats.ts';
import {searchIsraelJobs} from '../lib/israel-jobs-index.ts';

const at = '2026-12-26T08:39:59.383Z';
const row = (key, extra={}) => ({id:`greenhouse:${key}`, title:'Data Analyst', company:'Acme Staffing', location:'Tel Aviv, Israel', url:`https://ats.example/jobs/${key}`, provider:'greenhouse', postedAt:null, ...extra});

test('public view excludes carry-over, duplicates, closed/expired jobs and invalid listing URLs; normalizes employer names', () => {
  const first = row('acme:1');
  const second = row('acme:2',{company:' ACME   STAFFING '});
  const unavailable = row('miss:1');
  const urlDupe = row('acme:3',{url:first.url+'/?utm_source=social#overview'});
  const idDupe = {...first,url:'https://other.example/path'};
  const closed = row('acme:4',{status:'closed'});
  const expired = row('acme:5',{validThrough:'2026-12-25T00:00:00Z'});
  const closedAt = row('acme:6',{closedAt:'2026-12-25T00:00:00Z'});
  const invalid = row('acme:7',{url:'http://ats.example/7'});
  const snapshot={generatedAt:at, boardCount:2, companyCount:9, unavailableBoards:['greenhouse:miss'],jobs:[first,second,unavailable,urlDupe,idDupe,closed,expired,closedAt,invalid]};
  const view=verifiedPublicIndex(snapshot);
  assert.deepEqual(view.jobs,[first,second]);
  assert.equal(view.companyCount,1);
  assert.equal(view.generatedAt,at);
  assert.equal(snapshot.jobs.length,9);
  const summary=summarizeJobInventory(view);
  assert.deepEqual([summary.jobs,summary.companies,summary.generatedAt],[2,1,at]);
  const market=marketStats(view);
  assert.deepEqual([market.totalJobs,market.companies,market.generatedAt],[2,1,at]);
  assert.equal(searchIsraelJobs(view,{role:'Data Analyst'}).companies,1);
});

test('current committed inventory delta is carry-over unless new evidence says otherwise', () => {
  const snapshot=JSON.parse(readFileSync(new URL('../data/israel-jobs-index.json',import.meta.url)));
  const view=verifiedPublicIndex(snapshot);
  const summary=summarizeJobInventory(view); const market=marketStats(view);
  const summaryTuple=[summary.jobs,summary.companies,summary.generatedAt];
  const marketTuple=[market.totalJobs,market.companies,market.generatedAt];
  assert.deepEqual(summaryTuple,marketTuple,`The API summary ${summaryTuple.join(' / ')} and the market view ${marketTuple.join(' / ')} disagree on data/israel-jobs-index.json (generatedAt ${snapshot.generatedAt}). If this branch changes no counting rule, it is behind main: the index refresh or a counting fix landed there, so update the branch from main and re-run. If it does change a counting rule, make both counters apply the same rule.`);
  assert.equal(view.jobs.some(job => view.unavailableBoards.includes(job.id.split(':',2).join(':')) && !job.verifiedAt),false);
  assert.equal(new Set(view.jobs.map(job=>job.id)).size,view.jobs.length);
});

test('a carried listing from a failed board stays public only while a cross-provider check is fresh', () => {
  const recent = row('miss:2',{verifiedAt:'2026-12-26T06:00:00.000Z'});
  const stale = row('miss:3',{verifiedAt:'2026-12-23T06:00:00.000Z'});
  const future = row('miss:4',{verifiedAt:'2026-12-27T06:00:00.000Z'});
  const unverified = row('miss:5');
  const snapshot={generatedAt:at, boardCount:1, companyCount:4, unavailableBoards:['greenhouse:miss'],jobs:[recent,stale,future,unverified]};
  const view=verifiedPublicIndex(snapshot);
  assert.deepEqual(view.jobs.map(job=>job.id),['greenhouse:miss:2']);
});
