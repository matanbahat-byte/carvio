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
const answer = { en: 'Last year at my company our SQL reporting was slow. I rewrote the queries and set up a nightly job. This reduced report time from hours to minutes.', he: 'בשנה שעברה בחברה דוחות ה-SQL היו איטיים. כתבתי מחדש את השאילתות והקמתי תהליך לילי. זה קיצר את זמן הדוח משעות לדקות.' };
try {
  for (const width of [390, 1366]) for (const language of ['he', 'en']) {
    const tag = `${language}-${width}`;
    const context = await browser.newContext({ viewport: { width, height: 900 }, reducedMotion: 'reduce', permissions: ['clipboard-read', 'clipboard-write'] });
    const page = await context.newPage(); page.setDefaultTimeout(4000);
    const errors = []; page.on('pageerror', e => errors.push(e.message));
    await context.addInitScript(({ language, apps }) => {
      window.__prints = 0; window.print = () => { window.__prints += 1; };
      if (sessionStorage.getItem('p4-fixture')) return;
      sessionStorage.setItem('p4-fixture', '1');
      sessionStorage.setItem('carvio.language.v1', JSON.stringify(language));
      sessionStorage.setItem('carvio.applications.v1', JSON.stringify(apps));
    }, { language, apps });
    const dlg = () => page.getByRole('dialog');
    const studio = () => dlg().locator('[data-interview-studio]');
    const step = async (name, fn) => { try { await fn(); results.push(`PASS ${tag} ${name}`); } catch (e) { results.push(`FAIL ${tag} ${name}: ${String(e.message).split('\n')[0]}`); console.log(results[results.length - 1]); } };
    const openRole = async id => { const home = page.locator('[data-home-career-tool="interview"]').first(); if (await home.isVisible()) await home.click(); await page.locator(`[data-interview-role="${id}"]`).click(); await dlg().waitFor(); await studio().waitFor(); };
    await page.goto(`${base}/?workspace=1&demo=1`);
    await page.locator('[data-home-career-tool="interview"]').first().waitFor();
    await openRole('qa-r');
    await step('no resume card or progress before starting; readiness is collapsed', async () => {
      assert.equal(await studio().locator('[data-studio-resume]').count(), 0);
      assert.equal(await studio().locator('[data-studio-progress]').count(), 0);
      assert.equal(await studio().locator('[data-readiness]').evaluate(el => el.open), false);
      assert.equal(await studio().locator('[data-hard-list]').evaluate(el => el.open), false);
    });
    await step('first answer gets feedback, progress shows 1 of 5', async () => {
      await studio().locator('[data-studio-start]').click();
      await studio().locator('[data-studio-answer]').fill(answer[language]);
      await studio().locator('[data-studio-submit]').click();
      await studio().locator('[data-studio-feedback]').waitFor();
      assert.equal(await studio().locator('[data-studio-progress]').getAttribute('aria-valuenow'), '1');
    });
    let q2 = '';
    await step('unsent draft is typed on a new question', async () => {
      await studio().locator('[data-studio-new]').click();
      q2 = (await studio().locator('[data-studio-question]').textContent()).trim();
      await studio().locator('[data-studio-answer]').fill('Draft in progress that I have not submitted yet');
    });
    if (shots) { await studio().locator('[data-studio-progress]').scrollIntoViewIfNeeded({ timeout: 2000 }).catch(() => {}); await page.screenshot({ path: `${shots}/p4-question-${tag}.png` }); }
    await step('reload: resume card, same question, draft restored, progress kept', async () => {
      await page.reload();
      await page.locator('[data-home-career-tool="interview"]').first().waitFor();
      await openRole('qa-r');
      await studio().locator('[data-studio-resume]').waitFor();
      assert.equal((await studio().locator('[data-studio-question]').textContent()).trim(), q2);
      assert.equal(await studio().locator('[data-studio-answer]').inputValue(), 'Draft in progress that I have not submitted yet');
      assert.equal(await studio().locator('[data-studio-progress]').getAttribute('aria-valuenow'), '1');
      await studio().locator('[data-studio-resume-go]').click();
      assert.equal(await studio().locator('[data-studio-resume]').count(), 0);
    });
    await step('switching roles keeps each role separate and returns to the saved practice', async () => {
      await page.keyboard.press('Escape');
      await openRole('qa-2');
      assert.equal(await studio().locator('[data-studio-resume]').count(), 0);
      assert.equal(await studio().locator('[data-studio-progress]').count(), 0);
      await page.keyboard.press('Escape');
      await openRole('qa-r');
      await studio().locator('[data-studio-resume]').waitFor();
      assert.equal((await studio().locator('[data-studio-question]').textContent()).trim(), q2);
    });
    await step('language switch keeps questions, answers and draft', async () => {
      const draftBefore = await studio().locator('[data-studio-answer]').inputValue();
      const label = await studio().locator('[data-studio-progress]').getAttribute('aria-label');
      await page.evaluate(() => document.querySelector('.carvio-language-switch').click());
      await page.waitForFunction(old => document.querySelector('[data-studio-progress]')?.getAttribute('aria-label') !== old, label);
      assert.equal(await studio().locator('[data-studio-answer]').inputValue(), draftBefore);
      assert.equal(await studio().locator('[data-studio-progress]').getAttribute('aria-valuenow'), '1');
      await page.evaluate(() => document.querySelector('.carvio-language-switch').click());
      await page.waitForFunction(old => document.querySelector('[data-studio-progress]')?.getAttribute('aria-label') === old, label);
    });
    await step('summary has all six sections with real content only', async () => {
      await studio().locator('[data-prep-summary] > summary').click();
      for (const key of ['intro', 'strengths', 'examples', 'answers', 'gaps', 'questions']) await studio().locator(`[data-summary-section="${key}"]`).waitFor();
      const text = await studio().locator('[data-prep-summary-body]').textContent();
      assert.ok(text.includes('Rebuilt reports at my company')); assert.ok(text.includes(answer[language].slice(0, 30)));
      assert.ok(text.includes('Kubernetes'));
      assert.ok(!text.includes('Draft in progress'));
    });
    await step('copy puts the summary on the clipboard', async () => {
      await studio().locator('[data-summary-copy]').click();
      const clip = await page.evaluate(() => navigator.clipboard.readText());
      assert.ok(clip.includes('Senior Data Analyst') && clip.includes('Rebuilt reports'));
    });
    await step('print opens the print dialog', async () => {
      await studio().locator('[data-summary-print]').click();
      await page.waitForFunction(() => window.__prints >= 1);
    });
    if (shots) { await studio().locator('[data-prep-summary]').scrollIntoViewIfNeeded({ timeout: 2000 }).catch(() => {}); await page.screenshot({ path: `${shots}/p4-summary-${tag}.png` }); }
    await step('no horizontal overflow and no page errors', async () => {
      assert.ok(await dlg().evaluate(el => el.scrollWidth - el.clientWidth) <= 1);
      assert.deepEqual(errors, []);
    });
    await context.close();
  }
} finally { await browser.close(); }
console.log(results.join('\n'));
const failed = results.filter(r => r.startsWith('FAIL')); console.log(`\n${results.length - failed.length}/${results.length} passed`);
process.exit(failed.length ? 1 : 0);
