import test from 'node:test';
import assert from 'node:assert/strict';
import { emptySearchProfile, jobSearchSources, roleTermsForMarket } from '../lib/job-search.ts';

const HEBREW = /[\u0590-\u05FF]/;

test('a search aimed at another market never carries Hebrew role terms', () => {
  const terms = ['Software Engineer', 'Software Developer', 'מפתח תוכנה', 'מפתחת תוכנה'];
  assert.deepEqual(roleTermsForMarket(terms, 'United States'), ['Software Engineer', 'Software Developer']);
  assert.deepEqual(roleTermsForMarket(terms, 'Israel'), terms, 'Israel keeps both scripts');
});

test('the LinkedIn, Indeed and Google queries for a US search are Hebrew-free end to end', () => {
  const profile = { ...emptySearchProfile, role: 'Software Engineer', filterRole: 'Software Engineer', country: 'United States', location: 'New Jersey',
    alternativeRoles: 'Software Developer, מפתח תוכנה, מפתחת תוכנה' };
  for (const source of jobSearchSources(profile, 'en')) {
    assert.ok(!HEBREW.test(source.query), `${source.id} query carries Hebrew: ${source.query}`);
    assert.ok(!HEBREW.test(decodeURIComponent(source.url)), `${source.id} URL carries Hebrew: ${source.url}`);
  }
});

test('the same search in Israel still sends the Hebrew terms', () => {
  const profile = { ...emptySearchProfile, role: 'Software Engineer', filterRole: 'Software Engineer', country: 'Israel', location: 'Tel Aviv',
    alternativeRoles: 'מפתח תוכנה' };
  const linkedin = jobSearchSources(profile, 'he').find(source => source.id === 'linkedin');
  assert.ok(HEBREW.test(linkedin.query), 'Israel must keep its Hebrew terms');
});

test('the external-source note tells the reader to check the location on the destination', async () => {
  const { readFile } = await import('node:fs/promises');
  const page = await readFile(new URL('../app/find/page.tsx', import.meta.url), 'utf8');
  assert.match(page, /the location shown on the destination matches the one you asked for/);
  assert.match(page, /Check availability at the source\./);
  assert.match(page, /שהמיקום שמופיע באתר היעד הוא המיקום שביקשתם/);
});

test('the LinkedIn source tells the reader what to do when AI search hides the filters', () => {
  const profile = { ...emptySearchProfile, role: 'Software Engineer', filterRole: 'Software Engineer', country: 'United States', location: 'New Jersey' };
  const en = jobSearchSources(profile, 'en').find(source => source.id === 'linkedin');
  const he = jobSearchSources(profile, 'he').find(source => source.id === 'linkedin');
  assert.match(en.description, /AI-powered job search/);
  assert.match(he.description, /מבוסס AI/);
});

test('the location field says it takes a region or a state, not only a city', async () => {
  const { readFile } = await import('node:fs/promises');
  const page = await readFile(new URL('../app/find/page.tsx', import.meta.url), 'utf8');
  assert.match(page, /Location \(city, region or state\)/);
  assert.match(page, /מיקום \(עיר, אזור או מדינה\)/);
  assert.match(page, /City, region or state/);
});
