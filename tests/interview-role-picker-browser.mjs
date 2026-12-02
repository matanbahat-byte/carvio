import assert from 'node:assert/strict';
const pw = await import(process.env.CARVIO_PLAYWRIGHT_MODULE || 'playwright'); const chromium = pw.chromium || pw.default.chromium;
let launch = { headless: true };
if (process.env.CARVIO_CHROME_PATH) launch = { ...launch, executablePath: process.env.CARVIO_CHROME_PATH, args: ['--no-sandbox'] };
const browser = await chromium.launch(launch);
const base = process.env.CARVIO_BASE_URL || 'http://127.0.0.1:3120';
const shots = process.env.CARVIO_SHOT_DIR;
const results = [];
const mk = (i, status) => ({ id: `qa-${i}`, company: `Co ${i}`, role: `Role ${i}`, status, requirements: i === 1 ? 'SQL reporting\nPython' : '', requirementEvidence: i === 1 ? [{ id: 'r1', requirement: 'SQL reporting', evidence: '' }, { id: 'r2', requirement: 'Python', evidence: '' }] : [] });
const eight = [mk(1, 'Interview'), mk(2, 'Applied'), mk(3, 'Considering'), mk(4, 'Applied'), mk(5, 'Interview'), mk(6, 'Considering'), mk(7, 'Rejected'), mk(8, 'Applied')];
try {
  for (const width of [390, 1366]) for (const language of ['he', 'en']) for (const scenario of ['eight', 'empty']) {
    const tag = `${language}-${width}-${scenario}`;
    const context = await browser.newContext({ viewport: { width, height: 844 }, reducedMotion: 'reduce' });
    const page = await context.newPage(); page.setDefaultTimeout(10000);
    const errors = []; page.on('pageerror', e => errors.push(e.message));
    const apps = scenario === 'eight' ? eight : [];
    await context.addInitScript(({ language, apps }) => {
      if (sessionStorage.getItem('rp-fixture')) return;
      sessionStorage.setItem('rp-fixture', '1');
      sessionStorage.setItem('carvio.language.v1', JSON.stringify(language));
      sessionStorage.setItem('carvio.applications.v1', JSON.stringify(apps));
    }, { language, apps });
    const step = async (name, fn) => { try { await fn(); results.push(`PASS ${tag} ${name}`); } catch (e) { results.push(`FAIL ${tag} ${name}: ${String(e.message).split('\n')[0]}`); } };
    await page.goto(`${base}/?workspace=1&demo=1`);
    // Open the Tools tab interview section through the home entry (works with zero or many applications).
    await page.locator('[data-home-career-tool="interview"]').first().waitFor();
    await page.locator('[data-home-career-tool="interview"]').first().click();
    const picker = () => page.locator('[data-interview-role-picker]');
    await step('picker visible', async () => { await page.locator('#interview-prep').scrollIntoViewIfNeeded(); await picker().waitFor(); });
    if (scenario === 'eight') {
      await step('ONE selector lists all 8 saved roles, closed last and labeled', async () => {
        assert.equal(await page.locator('#interview-prep select').count(), 1);
        assert.equal(await picker().locator('select[data-interview-role-select]').count(), 1);
        assert.equal(await picker().locator('option[data-interview-role]').count(), 8);
        assert.equal(await picker().locator('option[data-interview-role]').last().getAttribute('data-closed'), 'true');
        assert.equal(await picker().locator('button[data-interview-role]').count(), 0);
      });
      await step('selecting a saved role opens its preparation', async () => {
        await picker().locator('select[data-interview-role-select]').selectOption('qa-1');
        const dlg = page.getByRole('dialog'); await dlg.waitFor();
        assert.match(await dlg.textContent(), /Role 1/);
        await page.keyboard.press('Escape');
        await dlg.waitFor({ state: 'hidden' }).catch(() => {});
      });
      if (shots) await page.screenshot({ path: `${shots}/picker-${tag}.png` });
    } else {
      await step('empty state explains and offers manual entry', async () => {
        assert.equal(await page.locator('#interview-prep select').count(), 0);
        await picker().locator('[data-manual-role]').waitFor();
        assert.equal(await picker().locator('[data-manual-toggle]').count(), 0);
      });
    }
    await step('manual entry needs a role, then creates a usable role without touching others', async () => {
      if (scenario === 'eight') await picker().locator('[data-manual-toggle]').click();
      assert.equal(await picker().locator('[data-manual-start]').isDisabled(), true);
      await picker().locator('[data-manual-role]').fill('Manual Role');
      await picker().locator('[data-manual-company]').fill('Manual Co');
      await picker().locator('[data-manual-text]').fill('SQL reporting\nStakeholder communication');
      if (shots) await page.screenshot({ path: `${shots}/picker-manual-${tag}.png` });
      await picker().locator('[data-manual-start]').click();
      const dlg = page.getByRole('dialog'); await dlg.waitFor();
      const text = await dlg.textContent();
      assert.match(text, /Manual Role/); assert.match(text, /SQL reporting/);
      await dlg.locator('[data-studio-start]').click();
      assert.match(await dlg.locator('[data-studio-question]').textContent(), /\S/);
    });
    await step('existing applications unchanged, new one added', async () => {
      const stored = await page.evaluate(() => JSON.parse(sessionStorage.getItem('carvio.applications.v1') || '[]'));
      assert.equal(stored.length, (scenario === 'eight' ? 8 : 0) + 1);
      for (const original of apps) assert.equal(stored.find(item => item.id === original.id)?.role, original.role);
      assert.ok(stored.some(item => item.role === 'Manual Role' && item.company === 'Manual Co'));
    });
    await step('no page errors', async () => assert.deepEqual(errors, []));
    await context.close();
  }
} finally { await browser.close(); }
console.log(results.join('\n'));
const failed = results.filter(r => r.startsWith('FAIL')).length;
console.log(`Passed ${results.length - failed}/${results.length}, Failed ${failed}`);
process.exit(failed ? 1 : 0);
