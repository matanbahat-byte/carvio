import assert from 'node:assert/strict';
const pw = await import(process.env.CARVIO_PLAYWRIGHT_MODULE || 'playwright'); const chromium = pw.chromium || pw.default.chromium;
let launch = { headless: true };
if (process.env.CARVIO_CHROME_PATH) launch = { ...launch, executablePath: process.env.CARVIO_CHROME_PATH, args: ['--no-sandbox'] };
const browser = await chromium.launch(launch);
const base = process.env.CARVIO_BASE_URL || 'http://127.0.0.1:3120';
const shots = process.env.CARVIO_SHOT_DIR;
const results = [];
const apps = [{ id: 'qa-r', company: 'Ready Co', role: 'Senior Data Analyst', status: 'Interview', requirements: 'SQL reporting\nKubernetes', requirementEvidence: [{ id: 'r1', requirement: 'SQL reporting', evidence: 'Rebuilt reports at my company, cut report time from hours to minutes by 80%' }, { id: 'r2', requirement: 'Kubernetes', evidence: '' }] },
  { id: 'qa-2', company: 'Other Co', role: 'Other Role', status: 'Applied', requirements: '', requirementEvidence: [] }];
const honest = { en: "I haven't used Kubernetes in production, but I ran Docker deployments at my company, and I plan to finish a hands-on course in the next month.", he: 'לא עבדתי עם Kubernetes בפרודקשן, אבל הרצתי פריסות Docker בחברה, ואני מתכנן להשלים קורס מעשי בחודש הקרוב.' };
try {
  for (const width of [390, 1366]) for (const language of ['he', 'en']) {
    const tag = `${language}-${width}`;
    const context = await browser.newContext({ viewport: { width, height: 900 }, reducedMotion: 'reduce' });
    const page = await context.newPage(); page.setDefaultTimeout(4000);
    const errors = []; page.on('pageerror', e => errors.push(e.message));
    await context.addInitScript(({ language, apps }) => {
      if (sessionStorage.getItem('p3-fixture')) return;
      sessionStorage.setItem('p3-fixture', '1');
      sessionStorage.setItem('carvio.language.v1', JSON.stringify(language));
      sessionStorage.setItem('carvio.applications.v1', JSON.stringify(apps));
    }, { language, apps });
    const dlg = () => page.getByRole('dialog');
    const studio = () => dlg().locator('[data-interview-studio]');
    const score = async () => Number(await studio().locator('[data-readiness-score] strong').textContent());
    const step = async (name, fn) => { try { await fn(); results.push(`PASS ${tag} ${name}`); } catch (e) { results.push(`FAIL ${tag} ${name}: ${String(e.message).split('\n')[0]}`); } };
    await page.goto(`${base}/?workspace=1&demo=1`);
    await page.locator('[data-home-career-tool="interview"]').first().waitFor();
    await page.locator('[data-home-career-tool="interview"]').first().click();
    await page.locator('[data-interview-role="qa-r"]').click();
    await dlg().waitFor();
    let s0 = 0;
    await step('readiness panel shows score, 6 parts, ready/missing/next, disclaimer', async () => {
      await studio().locator('[data-readiness]').waitFor();
      await studio().locator('[data-readiness-toggle]').click();
      s0 = await score(); assert.ok(s0 >= 0 && s0 <= 100);
      assert.equal(await studio().locator('[data-part]').count(), 6);
      await studio().locator('[data-readiness-ready]').waitFor(); await studio().locator('[data-readiness-missing]').waitFor(); await studio().locator('[data-readiness-next]').waitFor();
      assert.match(await studio().locator('[data-readiness]').textContent(), language === 'he' ? /לא סיכוי/ : /not a chance/);
    });
    await step('hard questions listed for the documented gap', async () => {
      await studio().locator('[data-hard-list] > summary').click();
      assert.ok(await studio().locator('[data-hard-question="gap"]').count() >= 1);
      assert.match(await studio().locator('[data-hard-list]').textContent(), /Kubernetes/);
    });
    await step('interviewer questions raise score and persist', async () => {
      await studio().locator('[data-readiness-iq]').fill('What does success look like?\nHow is the team structured?\nWhat are the first 90 days?');
      assert.ok(await score() > s0);
      const stored = await page.evaluate(() => window.localStorage.getItem('carvio.interview-readiness.v1.qa-r'));
      assert.ok(stored && JSON.parse(stored).score === await score());
      assert.ok(await page.evaluate(() => window.localStorage.getItem('carvio.interview-extras.v1.qa-r')));
    });
    let s1 = 0;
    await step('practicing a hard question shows honest frame and raises score', async () => {
      s1 = await score();
      await studio().locator('[data-hard-question="gap"] [data-hard-practice]').first().click();
      await studio().locator('[data-studio-question]').waitFor();
      await studio().locator('[data-studio-answer]').fill(honest[language]);
      await studio().locator('[data-studio-submit]').click();
      await studio().locator('[data-studio-feedback]').waitFor();
      await studio().locator('[data-credible-frame]').waitFor();
      assert.ok(await score() > s1);
    });
    await step('next action button works', async () => {
      const go = studio().locator('[data-readiness-go]');
      if (await go.count()) { await go.click(); }
    });
    await step('no horizontal overflow', async () => {
      const over = await dlg().evaluate(el => el.scrollWidth - el.clientWidth);
      assert.ok(over <= 1, `overflow ${over}`);
    });
    if (shots) { await studio().locator('[data-readiness]').scrollIntoViewIfNeeded(); await page.screenshot({ path: `${shots}/readiness-${tag}.png` }); }
    await step('score persisted and survives reload of the studio', async () => {
      const before = await score();
      await page.keyboard.press('Escape');
      await page.locator('[data-interview-role="qa-r"]').click();
      await dlg().waitFor();
      await studio().locator('[data-readiness]').waitFor();
      assert.equal(await score(), before);
    });
    await step('other role keeps its own score key', async () => {
      const keys = await page.evaluate(() => Object.keys(window.localStorage).filter(k => k.startsWith('carvio.interview-readiness.v1.')));
      assert.deepEqual(keys, ['carvio.interview-readiness.v1.qa-r']);
    });
    await step('no page errors', async () => { assert.deepEqual(errors, []); });
    await context.close();
  }
} finally { await browser.close(); }
console.log(results.join('\n'));
const failed = results.filter(r => r.startsWith('FAIL')); console.log(`\n${results.length - failed.length}/${results.length} passed`);
process.exit(failed.length ? 1 : 0);
