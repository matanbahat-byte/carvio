import test from 'node:test';
import assert from 'node:assert/strict';
import {addActivity, enterJourney, journeySearch, prioritizeJourney, readJourney, writeJourney, weeklyCounts, newJobSearchHref, RETURNING_PREFIX} from '../lib/phase2-returning.ts';
import {readContextJob} from '../lib/phase2-job-context.ts';
import {recentIndexedMatches} from '../lib/phase2-new-jobs.ts';

const now=Date.parse('2026-12-20T10:00:00Z');
const later=Date.parse('2026-12-21T10:00:00Z');
const memory=()=>{const m=new Map();return {getItem:k=>m.get(k)??null,setItem:(k,v)=>m.set(k,v)};};
const base={role:'Product Manager',company:'Fixture Co',status:'Considering',appliedDate:'',capturedAt:'2026-12-17',nextStep:'',nextStepDue:'',eventDateTime:'',eventType:''};
const job=(id,more={})=>({id:`greenhouse:fixture:${id}`,title:'Product Manager',company:'Fixture Co',location:'Tel Aviv, Israel',provider:'greenhouse',url:`https://boards.greenhouse.io/fixture/jobs/${id}`,postedAt:'2026-11-28',firstSeenAt:'2026-12-19',...more});
test('returning history belongs to exact account and first visit carries no prior cutoff',()=>{
  const a=memory();assert.equal(readJourney(a,'alpha').latestVisit,0);
  writeJourney(a,'alpha',p=>enterJourney(p,now,false));assert.equal(readJourney(a,'alpha').previousVisit,0);
  writeJourney(a,'alpha',p=>addActivity(p,{kind:'application',id:'app-alpha',at:now+1}));
  writeJourney(a,'alpha',p=>enterJourney(p,now+200,true));assert.equal(readJourney(a,'alpha').latestVisit,now);
  writeJourney(a,'alpha',p=>enterJourney(p,later,false));assert.equal(readJourney(a,'alpha').previousVisit,now);
  assert.deepEqual(readJourney(a,'beta').activities,[]);
  a.setItem(RETURNING_PREFIX+'beta','invalid');assert.deepEqual(readJourney(a,'beta').seenJobs,[]);
});
test('public career handoff preloads only bounded listing data and never carries arbitrary fields',()=>{
  const payload={id:'greenhouse:fixture:123',role:'Product Manager',company:'Fixture Co',location:'Tel Aviv',jobUrl:'https://example.test/jobs/123',until:now+1_000,cv:'private',email:'fixture@example.test'};
  const job=readContextJob(JSON.stringify(payload),now);
  assert.deepEqual(job,{id:'public:greenhouse:fixture:123',role:payload.role,company:payload.company,location:payload.location,jobUrl:payload.jobUrl});
  assert.equal(readContextJob(JSON.stringify({...payload,until:now-1}),now),null);
  assert.equal(readContextJob('{broken',now),null);
});
test('career recommendations are ranked and capped, exclude closed steps, honor snooze',()=>{
  const apps=[{...base,id:'saved'},{...base,id:'old',status:'Applied',appliedDate:'2026-12-04',lastActivityAt:'2026-12-06'},
    {...base,id:'call',status:'Interview',eventDateTime:'2026-12-21T10:00:00Z'},{...base,id:'closed',status:'Rejected',eventType:'Interview',eventDateTime:'2026-12-21T09:00:00Z'}];
  const data={applications:apps,tasks:[{id:'task',action:'Review contacts',due:'2026-12-20',completed:false}],hasNewJobs:true,hasCv:true,snoozed:{},now};
  assert.deepEqual(prioritizeJourney(data).map(x=>x.kind),['interview','task','followup']);
  assert.deepEqual(prioritizeJourney({...data,snoozed:{'interview:call':now+60_000}}).map(x=>x.kind),['task','followup','saved']);
  assert.equal(prioritizeJourney({...data,snoozed:{'interview:call':now-1}})[0].id,'interview:call');
});
test('added since previous visit uses first seen, strict relevance, exclusions and dedupe',()=>{
  const added=job(1),seen=job(2),hidden=job(3),closed=job(4),notRelevant=job(5,{title:'Product Designer'}),old=job(6,{firstSeenAt:'2026-12-04',postedAt:'2026-12-19'}),dup=job(7,{url:added.url}),noFirst=job(8,{firstSeenAt:undefined,postedAt:'2026-12-19'}),unavailable=job(9,{id:'greenhouse:down:9'});
  const data={generatedAt:'2026-12-20',jobs:[added,seen,hidden,closed,notRelevant,old,dup,noFirst,unavailable],boardCount:1,companyCount:1,unavailableBoards:['greenhouse:down']};
  const prior=Date.parse('2026-12-18');
  assert.deepEqual(recentIndexedMatches(data,{role:'Product Manager',city:'Tel Aviv'},new Set([seen.id,hidden.id]),prior,now,new Map([[closed.id,'not-published']])).map(x=>x.id),[added.id]);
  assert.deepEqual(recentIndexedMatches(data,{role:'Product Manager',city:'Haifa'},new Set(),prior,now,new Map()),[]);
  assert.deepEqual(recentIndexedMatches(data,{role:'Product Manager'},new Set(),0,now,new Map()),[]);
});
test('search continuity retains user filters but no attribution or account fields',()=>{
  const s=journeySearch({language:'he',q:'Product Manager',country:'Israel',city:'Tel Aviv',posted:'7d',workMode:'hybrid',seniority:'senior',campaign:{utm_source:'private'},foo:'account'});
  const href=new URL(newJobSearchHref(s,'en'),'http://localhost');
  assert.equal(href.searchParams.get('posted'),'7d');assert.equal(href.searchParams.get('seniority'),'senior');assert.equal(href.searchParams.get('utm_source'),null);assert.equal(href.searchParams.get('lang'),'en');
});
test('weekly progress uses dated records, not placeholders or sign-in',()=>{
  const apps=[{...base,id:'saved'}, {...base,id:'applied',appliedDate:'2026-12-19',capturedAt:'2026-10-10'}, {...base,id:'old',capturedAt:'2026-11-17'}];
  const action=[{name:'sign_in',targetId:'agent',occurredAt:'2026-12-19'}, {name:'application_action_completed',targetId:'applied',occurredAt:'2026-12-20'}];
  assert.deepEqual(weeklyCounts(apps,action,now),{saved:1,submitted:1,interviews:0,followups:1});
});
