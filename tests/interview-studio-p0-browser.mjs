import assert from 'node:assert/strict';
const { chromium } = await import(process.env.CARVIO_PLAYWRIGHT_MODULE || 'playwright');
let launch = { headless: true };
if (process.env.CARVIO_CHROMIUM_PACKAGE) {
  const { default: c } = await import(process.env.CARVIO_CHROMIUM_PACKAGE);
  launch = { ...launch, args: c.args, executablePath: await c.executablePath() };
}
const browser = await chromium.launch(launch);
const base = process.env.CARVIO_BASE_URL || 'http://127.0.0.1:3120';
const shots = process.env.CARVIO_SHOT_DIR;
const results = [];
const apps = [
  { id: 'qa-full', company: 'Full Co', role: 'Full Role', status: 'Interview', requirements: 'SQL\nPython',
    requirementEvidence: [{ id: 'r1', requirement: 'SQL', evidence: 'Saved real reporting example' }, { id: 'r2', requirement: 'Python', evidence: '' }] },
  { id: 'qa-partial', company: 'Partial Co', role: 'Partial Role', status: 'Applied', requirements: '', requirementEvidence: [],
    jobDescription: 'Requirements:\n- 3 years of Kubernetes experience\n- Strong stakeholder communication\n' },
];
try {
  for (const width of [390, 1366]) for (const language of ['he', 'en']) {
    const he = language === 'he';
    const tag = `${language}-${width}`;
    const context = await browser.newContext({ viewport: { width, height: 844 }, reducedMotion: 'reduce' });
    const page = await context.newPage();
    page.setDefaultTimeout(10000);
    const errors = []; page.on('pageerror', e => errors.push(e.message));
    await context.addInitScript(({ language, apps }) => {
      if (sessionStorage.getItem('p0-fixture')) return;
      sessionStorage.setItem('p0-fixture', '1');
      sessionStorage.setItem('carvio.language.v1', JSON.stringify(language));
      sessionStorage.setItem('carvio.applications.v1', JSON.stringify(apps));
    }, { language, apps });
    const dlg = () => page.getByRole('dialog');
    const quick = () => dlg().locator('.interview-quick-panel');
    const brief = () => dlg().locator('.interview-brief-cards');
    const step = async (name, fn) => { try { await fn(); results.push(`PASS ${tag} ${name}`); } catch (e) { results.push(`FAIL ${tag} ${name}: ${String(e.message).split('\n')[0]}`); } };
    await page.goto(`${base}/?workspace=1&demo=1`);
    await page.locator('[data-home-career-tool="interview"]').first().waitFor();

    await step('home entry shows role choices on Tools (no dead end)', async () => {
      await page.locator('[data-home-career-tool="interview"]').first().click();
      await page.locator('#interview-prep [data-interview-role]').first().waitFor();
      assert.equal(await page.locator('#interview-prep [data-interview-role]').count(), 2);
      if (shots) await page.screenshot({ path: `${shots}/tools-entry-${tag}.png` });
    });
    await step('role button opens brief with saved role and requirements loaded', async () => {
      await page.locator('[data-interview-role="qa-full"]').click();
      await dlg().waitFor();
      const text = await brief().textContent();
      assert.match(text, /Full Role · Full Co/); assert.match(text, /SQL/); assert.match(text, /Saved real reporting example/);
      if (shots) await page.screenshot({ path: `${shots}/brief-${tag}.png` });
    });
    await step('interview type change updates the untouched brief automatically', async () => {
      const before = await brief().textContent();
      await quick().getByRole('combobox').nth(0).selectOption('Executive');
      await page.waitForFunction(() => /90/.test(document.querySelector('[role=dialog] .interview-brief-cards')?.textContent || ''));
      assert.notEqual(await brief().textContent(), before);
    });
    await step('interview language change flips direction and content', async () => {
      await quick().getByRole('combobox').nth(1).selectOption('en');
      await page.waitForFunction(() => document.querySelector('[role=dialog] .interview-brief-cards')?.getAttribute('dir') === 'ltr');
      await quick().getByRole('combobox').nth(1).selectOption('he');
      await page.waitForFunction(() => document.querySelector('[role=dialog] .interview-brief-cards')?.getAttribute('dir') === 'rtl');
      await quick().getByRole('combobox').nth(1).selectOption(language);
    });
    await step('rapid type/language switching stays responsive', async () => {
      const kinds = ['General', 'Recruiter', 'Hiring manager', 'Executive', 'Professional'];
      const t = Date.now();
      for (let i = 0; i < 20; i++) { await quick().getByRole('combobox').nth(0).selectOption(kinds[i % 5]); await quick().getByRole('combobox').nth(1).selectOption(i % 2 ? 'he' : 'en'); }
      assert.ok(Date.now() - t < 15000, `took ${Date.now() - t}ms`);
      await quick().getByRole('combobox').nth(1).selectOption(language);
    });
    await step('manual edit survives type change', async () => {
      await quick().locator('.interview-brief-edit summary').click();
      const box = quick().locator('.interview-brief-edit textarea');
      await box.fill('MY EDITED BRIEF');
      await quick().getByRole('combobox').nth(0).selectOption('Recruiter');
      assert.equal(await box.inputValue(), 'MY EDITED BRIEF');
    });
    await step('save keeps user on Tools and persists per job after reload', async () => {
      await dlg().getByRole('button', { name: he ? 'שמירת ההכנה' : 'Save preparation', exact: true }).click();
      await page.locator('#interview-prep [data-interview-role]').first().waitFor();
      assert.equal(await dlg().count(), 0, 'no workspace dialog after save from Tools');
      await page.reload();
      await page.locator('[data-home-career-tool="interview"]').first().click();
      await page.locator('[data-interview-role="qa-full"]').click();
      await dlg().waitFor();
      await quick().locator('.interview-brief-edit summary').click();
      assert.equal(await quick().locator('.interview-brief-edit textarea').inputValue(), 'MY EDITED BRIEF');
      await page.keyboard.press('Escape');
      await dlg().waitFor({ state: 'detached' });
    });
    await step('partial job: requirements extracted from description, no leakage from other job', async () => {
      await page.locator('[data-interview-role="qa-partial"]').click();
      await dlg().waitFor();
      const text = await brief().textContent();
      assert.match(text, /Partial Role · Partial Co/); assert.match(text, /Kubernetes/);
      assert.doesNotMatch(text, /MY EDITED BRIEF|Saved real reporting example/);
      if (shots) await page.screenshot({ path: `${shots}/partial-${tag}.png` });
      await page.keyboard.press('Escape');
      await dlg().waitFor({ state: 'detached' });
    });
    await step('no duplicate applications after save/reload/switching', async () => {
      const saved = await page.evaluate(() => JSON.parse(sessionStorage.getItem('carvio.applications.v1')));
      assert.equal(saved.length, 2);
      assert.equal(saved.find(a => a.id === 'qa-full').interviewPreparation.quickBrief, 'MY EDITED BRIEF');
      assert.ok(!saved.find(a => a.id === 'qa-partial').interviewPreparation?.quickBrief?.includes('MY EDITED'));
    });
    await step('Tools tab entry card opens the same flow', async () => {
      await page.goto(`${base}/?workspace=1&demo=1`);
      await page.locator('[data-home-career-tool="interview"]').first().waitFor();
      await page.locator('[data-home-career-tool="interview"]').first().click();
      await page.locator('#interview-prep select').selectOption('qa-full');
      await dlg().waitFor();
      await page.keyboard.press('Escape');
      await dlg().waitFor({ state: 'detached' });
    });
    await step('application card entry opens preparation workspace', async () => {
      await page.keyboard.press('Control+k');
      await page.locator('.command-palette input').fill('Full Role');
      await page.locator('.command-results').getByRole('button', { name: /Full Role/ }).click();
      await dlg().locator('details.workspace-more-context > summary').click();
      await dlg().getByRole('button', { name: he ? /^(פתיחת מרכז ההכנה|המשך הכנה)$/ : /^(Open preparation workspace|Continue preparation)$/ }).click();
      await page.waitForFunction(() => document.querySelector('[role=dialog] .interview-quick-panel'));
      await page.keyboard.press('Escape');
      await page.waitForFunction(() => !document.querySelector('[role=dialog] .interview-quick-panel') && document.querySelector('[role=dialog]'));
      assert.equal(await dlg().count(), 1, 'workspace reopens when opened from the application');
    });
    await step('no page errors', async () => { assert.deepEqual(errors, []); });
    await context.close();
  }
} finally { await browser.close(); }
console.log(results.join('\n'));
const failed = results.filter(r => r.startsWith('FAIL')).length;
console.log(`\nPassed ${results.length - failed} / ${results.length}, Failed ${failed}`);
process.exit(failed ? 1 : 0);
