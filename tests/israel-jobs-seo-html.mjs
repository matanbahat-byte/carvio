// Run against a candidate with an already authorized connection, e.g. local `next start`.
// No forms are submitted and no real Radar events are triggered.
import assert from 'node:assert/strict';
import {ISRAEL_PROFESSIONS} from '../lib/israel-job-professions.ts';
import {JOBS_HUB, PILOT_COPY, SEO_ORIGIN, jobsAlternates, jobsUrl} from '../lib/israel-jobs-seo.ts';

import { isPhase3Slug, isPhase3FollowupSlug, phase3FollowupTip, phase3Copy, phase3SearchHref } from '../lib/seo-phase3.ts';
import { SEO_CITY_PAGES, cityPagePath } from '../lib/seo-city-paths.ts';

const base = process.env.CARVIO_SEO_BASE_URL;
if (!base) throw Error('Set CARVIO_SEO_BASE_URL');
const bot = { 'User-Agent': 'Mozilla/5.0 (compatible; Googlebot/2.1; +http://www.google.com/bot.html)' };
async function get(path, status = 200) {
  const response = await fetch(new URL(path, base), {headers: bot, redirect: 'manual', signal: AbortSignal.timeout(15000)});
  assert.equal(response.status, status, path);
  return {body: await response.text(), robots: response.headers.get('x-robots-tag') || ''};
}
const attr = (str, name) => str.match(new RegExp(`(?:^|\\s)${name}="([^"]*)"`, 'i'))?.[1];
const links = html => Array.from(html.matchAll(/<a\b([^>]+)>/gi), match => attr(match[1], 'href')?.replaceAll('&amp;', '&'));
const metas = (html, tag) => Array.from(html.matchAll(new RegExp(`<${tag}\\b([^>]+)>`, 'gi')), match => match[1]);
const robotFlag = ({body, robots}) => /\bnoindex\b/i.test(robots) || metas(body, 'meta').some(m => attr(m, 'name') === 'robots' && /\bnoindex\b/i.test(attr(m, 'content') || ''));
function validateMeta(page, path, language) {
  const expected = jobsAlternates(path, language);
  const metaLinks = metas(page.body, 'link');
  const canonical = metaLinks.filter(m => attr(m, 'rel') === 'canonical');
  assert.deepEqual(canonical.map(m => attr(m, 'href')), [expected.canonical], `${path} canonical`);
  for (const lang of ['he', 'en']) assert.ok(metaLinks.some(m => attr(m, 'rel') === 'alternate' && attr(m, 'hrefLang') === lang && attr(m, 'href') === expected.languages[lang]), `${path} ${lang} alternate`);
  const mains = metas(page.body, 'main');
  assert.ok(mains.some(m => attr(m, 'lang') === language && attr(m, 'dir') === (language === 'he' ? 'rtl' : 'ltr')), `${path} main language`);
  assert.equal((page.body.match(/<h1\b/g) || []).length, 1, `${path} h1`);
  assert.ok(!robotFlag(page), `${path} indexable`);
}

const home = await get('/');
for (const lang of ['he','en']) assert.equal(new Set(links(home.body).filter(h => /^\/israel-jobs\/[a-z-]+(?:\?lang=en)?$/.test(h || '') && h.endsWith('?lang=en') === (lang === 'en'))).size, 8);
for (const lang of ['he','en']) {
  const hub = await get(jobsUrl(JOBS_HUB, lang));
  validateMeta(hub, JOBS_HUB, lang);
  validateMeta(await get(jobsUrl('/find', lang)), '/find', lang);
  for (const {slug} of ISRAEL_PROFESSIONS) {
    const p = `${JOBS_HUB}/${slug}`;
    assert.ok(links(hub.body).includes(jobsUrl(p, lang)), `hub ${p} ${lang}`);
    const page = await get(jobsUrl(p, lang));
    validateMeta(page, p, lang);
    const related = metas(page.body, 'a').filter(a => /\bdata-related-profession\b/.test(a));
    assert.ok(related.length >= 3 && related.length <= 5, p);
    for (const a of related) assert.ok(ISRAEL_PROFESSIONS.some(r => r.slug !== slug && attr(a, 'href') === jobsUrl(`${JOBS_HUB}/${r.slug}`, lang)), p);
    if (PILOT_COPY[slug] || isPhase3Slug(slug)) {
      assert.ok(page.body.includes('BreadcrumbList') && page.body.includes('data-pilot-jobs-count'), p);
      assert.ok(page.body.includes(isPhase3FollowupSlug(slug) ? 'data-phase3-followup-search' : 'data-pilot-alert-entry'), p);
      const copy = isPhase3Slug(slug) ? phase3Copy(slug, lang) : PILOT_COPY[slug][lang];
      assert.ok(page.body.includes(copy.heading), p);
      assert.ok(!page.body.includes('"@type":"JobPosting"'), p);
      if (isPhase3Slug(slug)) {
        const {title, description, question} = copy;
        assert.ok(page.body.includes(`<title>${title.replaceAll('&', '&amp;')}</title>`), `${p} ${lang} editorial title`);
        assert.ok(metas(page.body, 'meta').some(m => attr(m, 'name') === 'description' && attr(m, 'content') === description), `${p} ${lang} description`);
        assert.ok(page.body.includes(question), `${p} ${lang} role FAQ`);
        assert.ok(page.body.includes('data-phase3-freshness') && page.body.includes('data-phase3-breakdown'), `${p} ${lang} dataset caveats and freshness`);
        const cta = phase3SearchHref(slug, lang, true);
        assert.ok(links(page.body).includes(cta), `${p} ${lang} scoped Radar handoff`);
        const search = await get(cta.split('#')[0]);
        assert.ok(robotFlag(search) && search.body.includes('id="job-radar-search"'), `${p} ${lang} anchored search noindex`);
        const ordinarySearch = await get(phase3SearchHref(slug, lang, false));
        assert.ok(!ordinarySearch.body.includes('id="job-radar-search"'), `${p} ${lang} ordinary search unchanged`);
      } else {
        assert.ok(!links(page.body).some(h => h?.includes('radar=profession')), `${p} no scoped Radar offer`);
        if (isPhase3FollowupSlug(slug)) {
          const search = metas(page.body, 'a').find(a => a.includes('data-phase3-followup-search'));
          const href = new URL(attr(search, 'href').replaceAll('&amp;','&'), base);
          assert.equal(href.pathname, '/find');
          assert.equal(href.searchParams.get('lang'), lang);
          assert.equal(href.searchParams.get('q'), slug === 'data-analyst' ? 'Data Analyst' : 'Customer Success');
          assert.equal(href.searchParams.get('country'), 'Israel');
          assert.equal(href.searchParams.has('radar'), false);
          assert.equal(href.searchParams.has('city'), false);
          assert.ok(page.body.includes(phase3FollowupTip(slug, lang)) && page.body.includes('data-phase3-freshness'), `${p} focused tip and snapshot`);
        }
      }
    } else assert.ok(!page.body.includes('data-pilot-jobs-count'), p);
  }
}
const track = await get('/israel-jobs/customer-success?utm_source=validation&lang=en');
validateMeta(track, '/israel-jobs/customer-success', 'en');
validateMeta(await get('/israel-jobs?lang=he&utm_source=validation'), '/israel-jobs', 'he');
for (const path of ['/?workspace=1', '/?demo=1', '/find?lang=en&q=Data+Analyst&country=Israel', '/israel-jobs?city=Haifa', '/radar/preferences', '/radar/unsubscribe', '/israel-jobs/following', '/career-today', '/card']) assert.ok(robotFlag(await get(path)), `${path} noindex`);
const pilotExample = await get('/israel-jobs/data-analyst');
const job = links(pilotExample.body).find(h => h?.startsWith('/israel-jobs/job/'));
assert.ok(job);
assert.ok(robotFlag(await get(job)), 'job detail remains noindex');
await get('/israel-jobs/not-a-current-profession', 404);
for (const page of SEO_CITY_PAGES) {
  for (const lang of ['he', 'en']) {
    const path = jobsUrl(cityPagePath(page), lang);
    const city = await get(path);
    assert.ok(city.body.includes('BreadcrumbList'), `${path} breadcrumb`);
    assert.ok(city.body.includes(`data-city-jobs-count`), `${path} city count`);
    assert.ok(!city.body.includes('"@type":"JobPosting"'), `${path} no JobPosting`);
    assert.ok(links(city.body).some(h => h === jobsUrl(`/israel-jobs/${page.slug}`, lang)), `${path} links up to its profession page`);
    assert.ok(links((await get(jobsUrl(`/israel-jobs/${page.slug}`, lang))).body).includes(path), `${path} is discoverable from the profession page`);
  }
}
await get('/israel-jobs/product-manager-herzliya', 404);
await get('/israel-jobs/product-designer/tel-aviv', 404);
const sitemap = (await get('/sitemap.xml')).body;
const sitemapLoc = [...sitemap.matchAll(/<loc>([^<]+)<\/loc>/g)].map(row => row[1]);
assert.equal(sitemapLoc.length, 40 + SEO_CITY_PAGES.length * 2);
assert.equal(new Set(sitemapLoc).size, 40 + SEO_CITY_PAGES.length * 2);
assert.ok(!sitemapLoc.some(u => u.includes('/job/') || u.includes('/radar/') || u.includes('/admin/')));
for (const page of SEO_CITY_PAGES) assert.ok(sitemapLoc.includes(SEO_ORIGIN + cityPagePath(page)), `${page.slug}/${page.city} is in the sitemap`);
for (const path of ['/find', JOBS_HUB, ...ISRAEL_PROFESSIONS.map(p => `${JOBS_HUB}/${p.slug}`), ...SEO_CITY_PAGES.map(page => cityPagePath(page))]) {
  const { languages } = jobsAlternates(path, 'he');
  for (const url of Object.values(languages)) {
    assert.ok(sitemapLoc.includes(url), `${url} is its own loc`);
    const record = sitemap.split('<url>').find(block => block.includes(`<loc>${url}</loc>`));
    assert.ok(record);
    for (const [language, href] of Object.entries(languages)) assert.ok(record.includes(`hreflang="${language}" href="${href}"`), `${url} alternate ${language}`);
  }
}
for (const url of sitemapLoc) { const u = new URL(url); assert.equal(u.origin, SEO_ORIGIN); assert.ok(!robotFlag(await get(u.pathname + u.search)), url); }
console.log('Raw response checks passed: home, 34 profession versions, hub/find, variants, utility/job noindex and sitemap.');
