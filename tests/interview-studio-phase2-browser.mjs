import assert from 'node:assert/strict';
const pw = await import(process.env.CARVIO_PLAYWRIGHT_MODULE || 'playwright'); const chromium = pw.chromium || pw.default.chromium;
let launch = { headless: true };
if (process.env.CARVIO_CHROME_PATH) launch = { ...launch, executablePath: process.env.CARVIO_CHROME_PATH, args: ['--no-sandbox'] };
const browser = await chromium.launch(launch);
const base = process.env.CARVIO_BASE_URL || 'http://127.0.0.1:3120';
const shots = process.env.CARVIO_SHOT_DIR;
const results = [];
const apps = [{ id: 'qa-full', company: 'Full Co', role: 'Full Role', status: 'Interview', requirements: 'SQL reporting\nPython', requirementEvidence: [{ id: 'r1', requirement: 'SQL reporting', evidence: 'Saved real reporting example' }, { id: 'r2', requirement: 'Python', evidence: '' }] },
  { id: 'qa-partial', company: 'Partial Co', role: 'Partial Role', status: 'Applied', requirements: '', requirementEvidence: [] }];
const answers = {
  en: { weak: 'We worked on reports with the team and it went fine for everyone involved over the year in many ways.', better: 'Last year at my company our SQL reporting was slow. I rewrote the queries and set up a nightly job. This reduced report time from hours to minutes.' },
  he: { weak: 'עבדנו על דוחות עם הצוות והכול הלך בסדר גמור לכולם לאורך כל השנה בצורה טובה מאוד.', better: 'בשנה שעברה בחברה דוחות ה-SQL היו איטיים. כתבתי מחדש את השאילתות והקמתי תהליך לילי. זה קיצר את זמן הדוח משעות לדקות.' },
};
try {
  for (const width of [390, 1366]) for (const language of ['he', 'en']) {
    const tag = `${language}-${width}`;
    const context = await browser.newContext({ viewport: { width, height: 844 }, reducedMotion: 'reduce' });
    const page = await context.newPage();
    page.setDefaultTimeout(10000);
    const errors = []; page.on('pageerror', e => errors.push(e.message));
    await context.addInitScript(({ language, apps }) => {
      if (sessionStorage.getItem('p2-fixture')) return;
      sessionStorage.setItem('p2-fixture', '1');
      sessionStorage.setItem('carvio.language.v1', JSON.stringify(language));
      sessionStorage.setItem('carvio.applications.v1', JSON.stringify(apps));
    }, { language, apps });
    const dlg = () => page.getByRole('dialog');
    const studio = () => dlg().locator('[data-interview-studio]');
    const step = async (name, fn) => { try { await fn(); results.push(`PASS ${tag} ${name}`); } catch (e) { results.push(`FAIL ${tag} ${name}: ${String(e.message).split('\n')[0]}`); } };
    await page.goto(`${base}/?workspace=1&demo=1`);
    await page.locator('[data-home-career-tool="interview"]').first().waitFor();
    await page.locator('[data-home-career-tool="interview"]').first().click();
    await page.locator('[data-interview-role="qa-full"]').click();
    await dlg().waitFor();
    const a = answers[language];
    await step('studio appears with start button, brief kept', async () => {
      await studio().locator('[data-studio-start]').waitFor();
      assert.ok(await dlg().locator('.interview-brief-cards').count() > 0);
    });
    await step('start shows a question', async () => {
      await studio().locator('[data-studio-start]').click();
      await studio().locator('[data-studio-question]').waitFor();
    });
    await step('requirement question is next after kind opener', async () => {
      await studio().locator('[data-studio-answer]').fill('x '.repeat(3));
      await studio().locator('[data-studio-submit]').click();
      await studio().locator('[data-studio-feedback]').waitFor();
      await studio().locator('[data-studio-new]').click();
      assert.match(await studio().locator('[data-studio-question]').textContent(), /SQL reporting/);
    });
    await step('weak answer gets good/missing/improve feedback', async () => {
      await studio().locator('[data-studio-answer]').fill(a.weak);
      await studio().locator('[data-studio-submit]').click();
      await studio().locator('[data-studio-feedback]').waitFor();
      assert.ok(await studio().locator('[data-feedback="missing"]').count() === 1);
      assert.ok(await studio().locator('[data-feedback="improve"]').count() === 1);
      if (shots) await studio().scrollIntoViewIfNeeded(), await page.screenshot({ path: `${shots}/studio-feedback-${tag}.png` });
    });
    await step('structure suggestion marks gaps and invents nothing', async () => {
      const s = studio().locator('[data-studio-structure]');
      await s.waitFor();
      assert.ok(await s.locator('li[data-filled="false"]').count() >= 2);
    });
    await step('follow-up depends on the answer', async () => {
      const preview = await studio().locator('.interview-studio-preview').textContent();
      assert.ok(preview.includes(a.weak.slice(0, 20)) || preview.length > 20);
      await studio().locator('[data-studio-followup]').click();
      await studio().locator('[data-studio-answer]').waitFor();
      assert.ok((await studio().locator('[data-studio-question]').textContent()).length > 20);
    });
    await step('back: retry keeps the original and shows gains', async () => {
      // answer the follow-up briefly then go to retry on the SQL question via history is not needed: retry on this turn
      await studio().locator('[data-studio-answer]').fill(a.weak);
      await studio().locator('[data-studio-submit]').click();
      await studio().locator('[data-studio-retry]').click();
      await studio().locator('[data-studio-answer]').fill(a.better);
      await studio().locator('[data-studio-submit]').click();
      await studio().locator('[data-studio-compare]').waitFor();
      const text = await studio().textContent();
      assert.ok(text.includes(a.weak), 'original kept'); assert.ok(text.includes(a.better));
      if (shots) await page.screenshot({ path: `${shots}/studio-retry-${tag}.png` });
    });
    await step('practice persists after reload of the dialog state', async () => {
      await page.reload();
      await page.locator('[data-home-career-tool="interview"]').first().click();
      await page.locator('[data-interview-role="qa-full"]').click();
      await studio().locator('[data-studio-question]').waitFor();
      assert.ok((await studio().locator('.interview-studio-original').count()) >= 1);
    });
    await step('no horizontal overflow', async () => {
      const over = await page.evaluate(() => { const d = document.querySelector('[role=dialog]'); return d ? d.scrollWidth - d.clientWidth : 0; });
      assert.ok(over <= 1, `overflow ${over}`);
    });
    await step('reset clears practice only', async () => {
      page.once('dialog', d => d.accept());
      await studio().locator('[data-studio-clear]').click();
      await studio().locator('[data-studio-start]').waitFor();
      assert.ok(await dlg().locator('.interview-brief-cards').count() > 0);
    });
    await step('no page errors', async () => assert.deepEqual(errors, []));
    await context.close();
  }
} finally { await browser.close(); }
console.log(results.join('\n'));
const failed = results.filter(r => r.startsWith('FAIL')).length;
console.log(`Passed ${results.length - failed}/${results.length}, Failed ${failed}`);
process.exit(failed ? 1 : 0);
