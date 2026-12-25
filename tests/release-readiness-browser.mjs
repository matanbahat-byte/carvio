// Isolated browser checks. External requests and all real POSTs are blocked.
import assert from 'node:assert/strict';
import { mkdir, readFile, writeFile } from 'node:fs/promises';
const { chromium } = await import(process.env.CARVIO_PLAYWRIGHT_MODULE || 'playwright');
const base = new URL(process.env.CARVIO_BASE_URL || 'http://127.0.0.1:3120');
assert.ok(['127.0.0.1', 'localhost'].includes(base.hostname));
const output = process.env.CARVIO_READINESS_OUTPUT || 'artifacts/short-search/release-readiness';
const inventory = JSON.parse(await readFile(new URL('../data/israel-jobs-index.json', import.meta.url), 'utf8'));
const job = inventory.jobs.find(({ title }) => /^software engineer$/i.test(title)) || inventory.jobs[0];
const browser = await chromium.launch({ headless: true });
const rows = [];
await mkdir(output, { recursive: true });
try {
  for (const lang of ['en', 'he']) for (const [width, height] of [[320, 568], [390, 844], [1440, 1000]]) {
    const context = await browser.newContext({ viewport: {width, height}, isMobile: width < 768, hasTouch: width < 768, reducedMotion:'reduce', extraHTTPHeaders: { DNT:'1', 'Sec-GPC':'1' } });
    let resumeScripts;
    const gate = new Promise(resolve => { resumeScripts = resolve; });
    let hold = true, submitted;
    await context.route('**/*', async route => {
      const req = route.request();
      const url = new URL(req.url());
      if (url.origin !== base.origin) return route.abort();
      if (req.method() === 'POST' && url.pathname === '/api/israel-jobs/open') {
        submitted = Object.fromEntries(new URLSearchParams(req.postData() || ''));
        return route.fulfill({status: 200, contentType:'text/html', body:'<title>QA only</title><p>Employer request intercepted in QA</p>'});
      }
      if (!['GET', 'HEAD'].includes(req.method())) return route.abort();
      if (hold && req.resourceType() === 'script') await gate;
      return route.continue();
    });
    const page = await context.newPage();
    await page.goto(new URL(`/?lang=${lang}`, base).href, { waitUntil:'commit' });
    await page.locator('.home-first-loading h1').waitFor();
    await page.evaluate(() => document.fonts.ready);
    const measure = scope => page.locator(scope).evaluate(el => Object.fromEntries(Object.entries({header:'.home-first-nav',climber:'.home-first-climb',heading:'h1',intro:'.home-search-intro',form:'.home-search-fields',cta:'.home-search-primary',free:'.home-search-free'}).map(([key, selector]) => [key, Math.round([...el.querySelectorAll(selector)].find(node => node.getClientRects().length).getBoundingClientRect().top * 10) / 10])));
    const before = await measure('.home-first-loading');
    assert.equal(await page.locator('.home-first-loading a.home-search-primary:visible').getAttribute('href'), `/find?lang=${lang}`);
    assert.equal(await page.locator('.home-first-loading input:enabled:visible').count(), 0);
    if (width === 390) await page.screenshot({ path:`${output}/${lang}-loading.png`, animations:'disabled' });
    hold = false;
    resumeScripts();
    await page.locator('.carvio-welcome .home-search-primary').waitFor();
    await page.evaluate(() => document.fonts.ready);
    const after = await measure('.carvio-welcome');
    const shifts = Object.fromEntries(Object.entries(after).map(([key, y]) => [key, Math.round((y - before[key]) * 10) / 10]));
    for (const [key, delta] of Object.entries(shifts)) assert.ok(Math.abs(delta) <= (key === 'intro' ? 12 : 4), `${lang} ${width}px ${key}: ${delta}px`);
    const nav = page.locator('.carvio-welcome .calm-mobile-nav');
    assert.equal(await nav.locator('button').count(), 5);
    if (width < 768) {
      assert.equal(await nav.isVisible(), true);
      assert.equal(await nav.locator('button').nth(3).getAttribute('data-nav-alerts'), 'true');
      await nav.locator('button').last().click();
      await page.locator('[data-mobile-more-networking]').waitFor();
      await page.locator('[data-mobile-more-insights]').waitFor();
      await nav.locator('button').last().click();
    }
    if (width === 390) await page.screenshot({path:`${output}/${lang}-loaded.png`,animations:'disabled'});
    const role = 'Software Engineer', city = 'Tel Aviv';
    await page.goto(new URL(`/israel-jobs/job/${encodeURIComponent(job.id)}?${new URLSearchParams({lang,fromSearch:role,fromCity:city})}`, base).href);
    const form = page.locator('main header [data-employer-apply]');
    const cta = form.getByRole('button', {name:lang==='he'?'הגשת מועמדות באתר המעסיק':'Apply on employer site'});
    assert.equal(await page.locator('form[action="/api/israel-jobs/open"]').count(), 1);
    const rect = await cta.boundingBox();
    const steps = await page.locator('main ol').boundingBox();
    assert.ok(rect && steps && rect.height >= 44 && rect.y + rect.height < Math.min(height, steps.y), `${lang} ${width}: employer CTA is not prominent`);
    await cta.focus();
    assert.ok(await cta.evaluate(el => el.matches(':focus-visible')));
    if (width === 390) await page.screenshot({path:`${output}/${lang}-employer-mobile.png`,animations:'disabled'});
    await cta.press('Enter');
    await page.getByText('Employer request intercepted in QA').waitFor();
    assert.deepEqual(submitted, {id:job.id,q:role,city,lang});
    rows.push({lang,width,shifts,employerCta:rect});
    await context.close();
  }
} finally { await browser.close(); await writeFile(`${output}/geometry.json`, JSON.stringify(rows, null, 2)); }
console.log(`PASS: ${rows.length} cold-to-hydrated geometry, fixed navigation and isolated employer CTA checks.`);
