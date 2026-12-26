import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { PHASE3_ROLES, PHASE3_FOLLOWUP_ROLES, phase3FollowupTip, phase3Inventory, phase3Copy, phase3SearchHref, isPhase3RadarEntry } from '../lib/seo-phase3.ts';
import { ISRAEL_PROFESSIONS } from '../lib/israel-job-professions.ts';
const index = JSON.parse(readFileSync(new URL('../data/israel-jobs-index.json', import.meta.url), 'utf8'));

test('five exact phase 3 pages have distinct bilingual metadata and scoped, nonmutating navigation', () => {
  const slugs = Object.keys(PHASE3_ROLES);
  assert.deepEqual(slugs, ['product-designer', 'hr-business-partner', 'devops-engineer', 'sales', 'product-manager']);
  for (const key of ['title','description','heading','intro','question','answer']) assert.equal(new Set(slugs.flatMap(s => ['he','en'].map(l => phase3Copy(s,l)[key]))).size, 10, key);
  for (const slug of slugs) for (const lang of ['he','en']) {
    for (const radar of [true,false]) {
      const u = new URL(phase3SearchHref(slug,lang,radar),'https://example.test');
      assert.equal(u.searchParams.get('lang'),lang);
      assert.equal(u.searchParams.get('q'),PHASE3_ROLES[slug]);
      assert.equal(u.searchParams.get('country'),'Israel');
      assert.equal(u.hash,radar ? '#job-radar-search' : '');
      assert.equal(isPhase3RadarEntry(u.searchParams.get('q'),'Israel','',u.searchParams.get('radar')),radar);
      assert.ok(!isPhase3RadarEntry(u.searchParams.get('q'),'Israel','Haifa','profession'));
      assert.ok(!isPhase3RadarEntry(u.searchParams.get('q'),'UK','','profession'));
    }
  }
  assert.ok(!isPhase3RadarEntry('Unlisted role','Israel','','profession'));
  assert.ok(!isPhase3RadarEntry('Product Designer','Israel','',['profession']));
});

test('cohorts have direct Israeli listings, honest denominators, and narrow HRBP scope', () => {
  for (const slug of Object.keys(PHASE3_ROLES)) {
    const m = phase3Inventory(index,slug);
    assert.ok(m.total > 0);
    assert.equal(new Set(m.jobs.map(j=>j.id)).size,m.total);
    assert.equal(new Set(m.jobs.map(j=>j.url)).size,m.total);
    assert.equal(m.companies.reduce((sum,[,n])=>sum+n,0),m.total);
    assert.equal(m.cities.reduce((sum,[,n])=>sum+n,0)+m.unknownCity,m.total);
    assert.ok(m.postedWeek+m.discoveredWeek<=m.total);
    assert.ok(m.knownLevels<=m.total&&m.knownModels<=m.total);
    if(slug==='hr-business-partner') assert.ok(m.jobs.every(j=>/\b(?:hrbp|hr business partner|people (?:business )?partner)\b|שותפ/i.test(j.title)));
  }
});

test('two existing roles gain snapshot evidence without adding routes or altering the Radar allowlist', () => {
  assert.equal(ISRAEL_PROFESSIONS.length,17);
  assert.deepEqual(Object.keys(PHASE3_FOLLOWUP_ROLES),['customer-success','data-analyst']);
  const tips = [];
  for(const [slug, role] of Object.entries(PHASE3_FOLLOWUP_ROLES)) {
    assert.ok(ISRAEL_PROFESSIONS.some(p=>p.slug===slug&&p.role===role));
    assert.equal(isPhase3RadarEntry(role,'Israel','','profession'),false);
    for(const lang of ['he','en']) tips.push(phase3FollowupTip(slug,lang));
    const metrics=phase3Inventory(index,slug);
    assert.ok(metrics.companies.length>0);
    assert.ok(metrics.jobs.every(j=>j.direct));
    assert.equal(new Set(metrics.jobs.map(j=>j.url)).size,metrics.total);
    assert.ok(metrics.postedWeek + metrics.discoveredWeek<=metrics.total);
  }
  assert.equal(new Set(tips).size,4);
});

test('unknown and future dates, duplicate IDs and URLs, held and stale boards, and ambiguous location cannot inflate counts', () => {
  const basis = {title:'DevOps Engineer',company:'Example',provider:'ashby',location:'Tel Aviv, Israel',postedAt:null,firstSeenAt:null};
  const make=(s,rest={})=>({...basis,id:`ashby:board:${s}`,url:`https://example.test/${s}`,...rest});
  const jobs=[make(1,{postedAt:'2026-12-20',firstSeenAt:'2026-12-21'}),make(2,{firstSeenAt:'2026-12-21',location:'Haifa or Tel Aviv, Israel'}),make(3,{postedAt:'2026-12-25',firstSeenAt:'2026-12-22'}),make(4,{postedAt:'2026-12-16'}),make(5),make(1),make(6,{url:'https://example.test/1'}),make(7,{location:'London UK'}),make(8,{id:'ashby:stale:8'}),make(9,{id:'ashby:brandlight:9'})];
  const m=phase3Inventory({jobs,generatedAt:'2026-12-24T08:00:00Z',boardCount:1,companyCount:1,unavailableBoards:['ashby:stale']},'devops-engineer');
  assert.equal(m.total,5);
  assert.equal(m.postedWeek,1);
  assert.equal(m.discoveredWeek,1);
  assert.equal(m.unknownCity,1);
  assert.equal(m.knownModels,0);
});
