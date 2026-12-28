import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {ISRAEL_PROFESSIONS} from '../lib/israel-job-professions.ts';
import {directoryProfessions, jobsAlternates, PILOT_COPY, relatedProfessions, seoLanguage, SEO_ORIGIN, snapshotBoardKey} from '../lib/israel-jobs-seo.ts';
import {isHeldIsraelJob, isIsraelLocation, searchIsraelJobs} from '../lib/israel-jobs-index.ts';

const pilot = ['software-engineer', 'product-manager', 'customer-success', 'data-analyst', 'product-designer'];
const snapshot = JSON.parse(readFileSync(new URL('../data/israel-jobs-index.json', import.meta.url), 'utf8'));
const index = {...snapshot, jobs: snapshot.jobs.filter(job => !isHeldIsraelJob(job.id))};

test('SEO discovery stays on the 17 established professions with eight unique home places', () => {
  const directory = directoryProfessions(false).map(p => p.slug);
  const featured = directoryProfessions(true).map(p => p.slug);
  assert.equal(new Set(directory).size, 17);
  assert.equal(new Set(featured).size, 8);
  for (const slug of featured) assert.ok(directory.includes(slug));
  for (const slug of directory) {
    const links = relatedProfessions(slug).map(p => p.slug);
    assert.ok(links.length >= 3 && links.length <= 5);
    assert.equal(links.length, new Set(links).size);
    assert.ok(links.every(p => p !== slug && directory.includes(p)));
  }
});

test('every profession page receives contextual internal links from other profession pages', () => {
  const slugs = directoryProfessions(false).map(p => p.slug);
  const inbound = Object.fromEntries(slugs.map(slug => [slug, new Set()]));
  for (const slug of slugs) for (const related of relatedProfessions(slug)) inbound[related.slug].add(slug);
  for (const slug of slugs) assert.ok(inbound[slug].size >= 2, `${slug} has ${inbound[slug].size} inbound profession links`);
  // These pages previously had only the hub and one sibling pointing at them.
  for (const slug of ['qa-engineer', 'data-scientist', 'hr-business-partner', 'security-researcher', 'legal-counsel']) {
    assert.ok(inbound[slug].size >= 3, `${slug} has ${inbound[slug].size} inbound profession links`);
  }
});

test('language versions use stable self canonicals and the same reciprocal alternates', () => {
  for (const path of ['/find', '/israel-jobs', ...ISRAEL_PROFESSIONS.map(p => `/israel-jobs/${p.slug}`)]) {
    const he = jobsAlternates(path, 'he');
    const en = jobsAlternates(path, 'en');
    assert.equal(he.canonical, `${SEO_ORIGIN}${path}`);
    assert.equal(en.canonical, `${SEO_ORIGIN}${path}?lang=en`);
    assert.deepEqual(he.languages, en.languages);
    assert.equal(he.languages.he, he.canonical);
    assert.equal(en.languages.en, en.canonical);
  }
  for (const value of [null, undefined, 'he', 'es', ['en', 'he']]) assert.equal(seoLanguage(value), 'he');
});

test('only the approved pilot has editorial copy, and no duplicate titles or summaries', () => {
  assert.deepEqual(Object.keys(PILOT_COPY), pilot);
  for (const field of ['title', 'description', 'heading', 'intro', 'question', 'answer']) {
    assert.equal(new Set(pilot.flatMap(p => [PILOT_COPY[p].en[field], PILOT_COPY[p].he[field]])).size, 2 * pilot.length, field);
  }
});

test('the approved pilot has direct listings from refreshed boards with Israeli locations', () => {
  const unavailable = new Set(index.unavailableBoards);
  for (const slug of pilot) {
    const profession = ISRAEL_PROFESSIONS.find(p => p.slug === slug);
    const rows = searchIsraelJobs(index, {role: profession.role, exact: true, limit: 5000}).jobs
      .filter(job => job.direct && !unavailable.has(snapshotBoardKey(job.id)) && isIsraelLocation(job.location));
    assert.ok(rows.length >= 1, slug);
    assert.ok(new Set(rows.map(job => job.company)).size > 1, slug);
  }
});
