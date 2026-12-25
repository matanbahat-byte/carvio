// Local integration only. Registration uses a fictional account and mocked routes.
import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import { mkdir } from 'node:fs/promises';
import { createRequire } from 'node:module';
import { setTimeout as wait } from 'node:timers/promises';
import { join } from 'node:path';
import { HOME_COUNTRY_PREF, homeSearchCopy } from '../lib/home-search.ts';

const playwright = await import(process.env.CARVIO_PLAYWRIGHT_MODULE || 'playwright');
const require = createRequire(import.meta.url);
const appDir = new URL('..', import.meta.url).pathname;
const snapshotDir = process.env.CARVIO_SCREENSHOTS_DIR;
const baselineDir = process.env.CARVIO_BEFORE_DIR;
const fixtureOrigin = process.env.CARVIO_QA_SUPABASE_ORIGIN || 'https://carvio-fixture.supabase.test';
const fixtureHost = new URL(fixtureOrigin).hostname;
assert.ok(fixtureHost.endsWith('.test') || fixtureHost === '127.0.0.1', 'Use a synthetic hostname or loopback only');
const servers = [];
const uid = '11111111-1111-4111-8111-111111111111';
const user = { id: uid, email: 'fixture@example.test', email_confirmed_at: '2026-01-01T00:00:00Z', is_anonymous: false, aud: 'authenticated', role: 'authenticated', app_metadata: { provider: 'email' }, user_metadata: {} };
const cookieName = `sb-${fixtureHost.split('.')[0]}-auth-token`;
const jwt = 'eyJhbGciOiJIUzI1NiJ9.' + Buffer.from(JSON.stringify({ sub: uid, exp: 4102444800, role: 'authenticated' })).toString('base64url') + '.fixture';
const session = 'base64-' + Buffer.from(JSON.stringify({ access_token: jwt, refresh_token: 'fake-fixture', expires_at: 4102444800, token_type: 'bearer', user })).toString('base64url');

async function serve(dir, port) {
  const base = `http://127.0.0.1:${port}`;
  servers.push(spawn(process.execPath, ['node_modules/next/dist/bin/next', 'start', '--hostname', '127.0.0.1', '--port', String(port)], { cwd: dir, stdio: ['ignore', 'inherit', 'inherit'] }));
  for (let i = 0; i < 100; i++) {
    try { if ((await fetch(base, { signal: AbortSignal.timeout(250) })).ok) return base; } catch { /* Still starting. */ }
    await wait(100);
  }
  throw Error(`Local server did not start: ${dir}`);
}

async function visitor(browser, base, lang, viewport, { country = '', timezoneId = 'Asia/Jerusalem', edgeCountry = 'IL', isMember = false } = {}) {
  const context = await browser.newContext({ viewport, locale: lang === 'he' ? 'he-IL' : 'en-GB', timezoneId, isMobile: viewport.width <= 480, hasTouch: viewport.width <= 480, reducedMotion: 'reduce', extraHTTPHeaders: { 'x-vercel-ip-country': edgeCountry } });
  await context.addInitScript(({ lang, country, key }) => {
    if (!localStorage.getItem('carvio.language.v1')) localStorage.setItem('carvio.language.v1', JSON.stringify(lang));
    if (country && !localStorage.getItem(key)) localStorage.setItem(key, country);
  }, { lang, country, key: HOME_COUNTRY_PREF });
  if (isMember) await context.addCookies([{name: cookieName, value: session, url: base }]);
  await context.route('**/*', route => {
    const request = route.request(), url = new URL(request.url());
    if (url.origin === base) return route.continue();
    if (url.origin === fixtureOrigin) {
      const body = url.pathname === '/auth/v1/user' ? user : request.method() === 'OPTIONS' ? '' : [];
      return route.fulfill({ status: 200, contentType: 'application/json', headers: { 'Access-Control-Allow-Origin': base, 'Access-Control-Allow-Headers': '*' }, body: JSON.stringify(body) });
    }
    return route.abort();
  });
  return context;
}

const inventories = [390, 1366].map(width => ({ width, height: width < 500 ? 844 : 900 }));
const metrics = [];
let browser;
try {
  const port = Number(process.env.CARVIO_PORT || 16722);
  const base = await serve(appDir, port);
  const before = baselineDir ? await serve(baselineDir, port + 1) : null;
  const api = await fetch(`${base}/api/israel-jobs/inventory?home=1`, { headers: { 'x-vercel-ip-country': 'IL' } });
  assert.equal(api.headers.get('cache-control'), 'private, no-store');
  const verified = await api.json();
  const latest = await (await fetch(`${base}/api/israel-jobs/inventory`)).json();
  assert.deepEqual(verified.inventory, latest.inventory, 'Home uses the same verified snapshot as existing consumers');
  assert.equal(verified.countryHint, 'Israel');
  assert.ok(!('featuredFields' in latest), 'Other callers retain the original response');
  assert.ok(verified.featuredFields.length > 0, 'With a current local snapshot, show featured fields with actual open indexed matches');
  console.log(`Inventory: ${verified.inventory.jobs} verified active jobs at ${verified.inventory.generatedAt}; ${verified.featuredFields.join(', ')}`);
  browser = await playwright.chromium.launch({ headless: true, executablePath: process.env.CARVIO_CHROME, args: ['--no-sandbox'] });
  if (snapshotDir) await mkdir(snapshotDir, { recursive: true });
  for (const language of ['he', 'en']) for (const viewport of inventories) {
    for (const [phase, origin] of [['before', before], ['after', base]]) {
      if (!origin) continue;
      const ctx = await visitor(browser, origin, language, viewport);
      const page = await ctx.newPage();
      const start = performance.now();
      await page.goto(origin, { waitUntil: 'domcontentloaded' });
      const landing = page.locator('[data-home-public-search]');
      const submit = landing.locator('button[type=submit]');
      await submit.waitFor();
      await page.locator('[data-home-inventory]').waitFor();
      metrics.push({ language, width: viewport.width, phase, formReadyMs: Math.round(performance.now() - start), submitTopPx: Math.round((await submit.boundingBox()).y), ...await page.evaluate(() => ({ ttfbMs: Math.round(performance.getEntriesByType('navigation')[0].responseStart), fcpMs: Math.round(performance.getEntriesByName('first-contentful-paint')[0]?.startTime ?? 0) })) });
      if (snapshotDir) await page.screenshot({ path: join(snapshotDir, `${phase}-${language}-${viewport.width}.png`), animations: 'disabled' });
      if (phase === 'after') {
        const selectors = page.locator('.home-first-nav, .home-first-hero');
        const copy = homeSearchCopy[language];
        assert.equal(await page.locator('main').first().getAttribute('dir'), language === 'he' ? 'rtl' : 'ltr');
        assert.equal(await page.locator('main').first().getAttribute('lang'), language);
        assert.equal(await landing.locator('select[name=country]').inputValue(), 'Israel');
        assert.equal(await landing.getByText(copy.free, { exact: true }).count(), 1);
        assert.equal(await landing.locator('[data-home-inventory] strong').innerText(), verified.inventory.jobs.toLocaleString(language === 'he' ? 'he-IL' : 'en-GB'));
        assert.equal(await landing.locator('.home-search-featured button').count(), verified.featuredFields.length);
        assert.equal(await selectors.locator('.home-search-primary').count(), 1);
        const account = page.locator('#home-account');
        const signup = account.locator('summary');
        assert.equal(await signup.innerText(), copy.account);
        assert.equal(await account.evaluate(e => e.open), false);
        await signup.click();
        await account.getByRole('button', { name: /Continue with Google|המשך באמצעות Google/ }).waitFor();
        await page.keyboard.press('Escape');
        assert.equal(await account.evaluate(e => e.open), false);
        assert.equal(await signup.evaluate(e => document.activeElement === e), true);
        const buttonBox = await submit.boundingBox();
        assert.ok(buttonBox.y + buttonBox.height < viewport.height - (viewport.width < 500 ? 65 : 0), 'Search above the fold and safe from fixed nav');
        assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth));
        assert.equal(await page.locator('[data-home-career-tool="cv-entry"]').count(), 1);
        assert.equal(await page.locator('#job-alerts').count(), 1);
        await page.addScriptTag({ path: require.resolve('axe-core/axe.min.js') });
        const errors = await page.evaluate(async () => (await window.axe.run({include: ['.home-first-nav', '.home-first-hero']}, {runOnly: {type: 'tag', values: ['wcag2a', 'wcag2aa', 'wcag21aa']}})).violations.map(x => ({ id: x.id, nodes: x.nodes.map(n => n.target) })));
        assert.deepEqual(errors, [], JSON.stringify(errors));
      }
      await ctx.close();
    }
  }

  for (const language of ['he', 'en']) for (const { isMember, viewport } of [
    { isMember: false, viewport: { width: 320, height: 568 } },
    { isMember: true, viewport: { width: 390, height: 844 } },
    { isMember: true, viewport: { width: 1366, height: 900 } },
  ]) {
    const ctx = await visitor(browser, base, language, viewport, { isMember });
    const page = await ctx.newPage();
    await page.goto(base);
    const form = page.locator('form[data-search-surface=home]');
    const button = form.locator('button[type=submit]');
    await button.waitFor();
    const box = await button.boundingBox();
    assert.ok(box.y + box.height < viewport.height - (viewport.width > 500 ? 0 : 65), 'Search above the fold on 320×568 mobile');
    assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth));
    if (isMember) {
      await page.locator('#home-account summary').click();
      await page.locator('#home-account').getByText(user.email, { exact: true }).waitFor();
      await page.keyboard.press('Escape');
    }
    await form.locator('select').selectOption('France');
    assert.equal(await page.evaluate(key => localStorage.getItem(key), HOME_COUNTRY_PREF), 'France', 'Explicit selection is written');
    await page.reload();
    await page.waitForFunction(() => document.querySelector('form[data-search-surface=home] select')?.value === 'France', { }, { timeout: 5000 });
    assert.equal(await form.locator('select').inputValue(), 'France', 'Country choice persists despite edge Israel hint');
    await form.locator('input[name=city]').fill('Paris');
    await form.locator('.home-search-featured button').first().click();
    await page.waitForURL('**/find?**');
    const params = new URL(page.url()).searchParams;
    assert.equal(params.get('country'), 'France');
    assert.equal(params.get('city'), 'Paris');
    assert.equal(params.get('lang'), language);
    assert.ok(params.get('q') && params.get('searchedAt'));
    await page.locator('#search-sources').waitFor();
    await ctx.close();
  }

  // Localized language and browser time zone are not evidence of a destination.
  // Deliberately combine Hebrew + Israel time zone with a US edge hint.
  for (const language of ['he', 'en']) {
    const us = await visitor(browser, base, language, { width: 390, height: 844 }, { edgeCountry: 'US' });
    try {
      const page = await us.newPage();
      await page.goto(base);
      const form = page.locator('form[data-search-surface=home]');
      const country = form.locator('select[name=country]');
      const shortcut = form.locator('.home-search-featured button').first();
      await shortcut.waitFor();
      assert.equal(await country.inputValue(), '');
      await shortcut.click();
      assert.equal(new URL(page.url()).pathname, '/', 'Blank destination blocks submission, even from a shortcut');
      assert.equal(await country.inputValue(), '');
      assert.ok(await form.locator('[name=q]').inputValue(), 'The shortcut fills only the role');
      assert.equal(await country.evaluate(input => document.activeElement === input), true);
      const city = form.locator('[name=city]');
      await country.selectOption('Israel');
      assert.ok(await city.getAttribute('list'), 'Israel has city suggestions');
      await city.fill('Tel Aviv');
      await country.selectOption('United States');
      assert.equal(await city.inputValue(), '', 'A country change clears the previous city');
      assert.equal(await city.getAttribute('list'), null, 'Do not suggest Israeli cities in the US');
      await city.fill('New York');
      await shortcut.click();
      await page.waitForURL('**/find?**');
      const params = new URL(page.url()).searchParams;
      assert.equal(params.get('country'), 'United States');
      assert.equal(params.get('city'), 'New York');
      const external = page.locator('#search-sources');
      await external.waitFor();
      assert.equal(await external.getAttribute('data-search-result-state'), 'external-only');
      assert.equal(await page.locator('[data-find-indexed-job]').count(), 0);
      assert.match(await external.getByRole('status').innerText(), language === 'he' ? /רק קישורים לחיפוש חיצוני/ : /Only external search links/);
      const linkedin = new URL(await external.locator('[data-search-provider=linkedin]').getAttribute('href'));
      assert.match(linkedin.searchParams.get('location'), /New York, United States/);
      await page.goto(base);
      await page.locator('.home-first-nav .carvio-language-switch').click();
      const otherLanguage = language === 'he' ? 'en' : 'he';
      await page.waitForFunction(expected => document.querySelector('form[data-search-surface=home] input[name=lang]')?.value === expected, otherLanguage);
      assert.equal(await country.inputValue(), 'United States');
    } finally { await us.close(); }
  }

  const local = await visitor(browser, base, 'en', { width: 390, height: 844 }, { edgeCountry: 'GB', timezoneId: 'Europe/London' });
  await local.route('**/api/israel-jobs/inventory?home=1', route => route.fulfill({ json: { countryHint: '', inventory: { jobs: 888888, generatedAt: '2020-01-01T00:00:00Z' }, featuredFields: ['data-analyst'] } }));
  const fallback = await local.newPage();
  await fallback.goto(base);
  assert.equal(await fallback.locator('.home-search-intro').innerText(), homeSearchCopy.en.intro);
  assert.equal(await fallback.locator('[data-home-inventory]').count(), 0);
  assert.equal(await fallback.locator('.home-search-featured button').count(), 0);
  const form = fallback.locator('form[data-search-surface=home]');
  assert.equal(await form.locator('select').inputValue(), '');
  await form.locator('input[name=q]').fill('Data Analyst');
  await form.locator('select').selectOption('Israel');
  await form.locator('button[type=submit]').click();
  await fallback.waitForURL('**/find?**');
  await fallback.getByText('Jobs from the CARVIO index', { exact: true }).waitFor();
  await local.close();

  const noJs = await browser.newContext({ javaScriptEnabled: false, viewport: { width: 320, height: 568 } });
  const firstPaint = await noJs.newPage();
  await firstPaint.goto(base);
  assert.equal(await firstPaint.locator('h1').count(), 1);
  await firstPaint.getByRole('link', { name: 'Search jobs', exact: true }).click();
  await firstPaint.waitForURL('**/find?lang=en');
  await firstPaint.goto(`${base}/find?lang=he`);
  assert.equal(await firstPaint.locator('form[data-find-search] select[name=country]').inputValue(), '', 'The no-JS Hebrew form starts without an inferred destination');
  await noJs.close();
  console.log(JSON.stringify(metrics));
  console.log('PASS: HE/EN × mobile/desktop, axe home header/hero, free search, one-click shortcuts, country restoration, dated/live inventory and stale fallback, signed-in fixture, JS-disabled public search.');
} finally {
  await browser?.close();
  for (const server of servers) server.kill();
}
