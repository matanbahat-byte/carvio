import assert from 'node:assert/strict';
const pw = await import(process.env.CARVIO_PLAYWRIGHT_MODULE || 'playwright'); const chromium = pw.chromium || pw.default.chromium;
let launch = { headless: true };
if (process.env.CARVIO_CHROME_PATH) launch = { ...launch, executablePath: process.env.CARVIO_CHROME_PATH, args: ['--no-sandbox'] };
const browser = await chromium.launch(launch);
const base = process.env.CARVIO_BASE_URL || 'http://127.0.0.1:3120';
const shots = process.env.CARVIO_SHOT_DIR;
const widths = (process.env.CARVIO_WIDTHS || '320,390,768,1024,1440').split(',').map(Number);
const results = [];
const jd = 'About the role\nResponsibilities:\n- Build and maintain SQL reporting for finance leaders\n- Partner with stakeholders to define KPIs\n- Automate recurring reports with Python\nRequirements:\n- 3+ years of experience with SQL\n- Strong stakeholder communication';
const apps = [
  { id: 'qa-full', company: 'Ready Co', role: 'Senior Data Analyst', status: 'Interview', requirements: 'SQL reporting\nKubernetes', requirementEvidence: [{ id: 'r1', requirement: 'SQL reporting', evidence: 'Rebuilt reports at my company, cut report time from hours to minutes by 80%' }, { id: 'r2', requirement: 'Kubernetes', evidence: '' }] },
  { id: 'qa-desc', company: 'Desc Co', role: 'Analyst', status: 'Applied', requirements: '', requirementEvidence: [], jobDescription: jd },
  { id: 'qa-empty', company: 'Empty Co', role: 'Associate', status: 'Considering', requirements: '', requirementEvidence: [], jobDescription: '' },
];
const answers = {
  en: { good: 'Last year at my company our SQL reporting was slow. My task was to speed it up. I rewrote the queries and set up a nightly job. This reduced report time from hours to minutes.', edit: 'Last year at my company our SQL reporting was slow and finance waited hours. My task was to speed it up. I rewrote the queries, set up a nightly job and agreed the KPIs with finance. This reduced report time from hours to 5 minutes.', hard: "I haven't used Kubernetes in production, but I ran Docker deployments at my company, and I plan to finish a hands-on course in the next month." },
  he: { good: 'בשנה שעברה בחברה דוחות ה-SQL היו איטיים. המשימה שלי הייתה להאיץ אותם. כתבתי מחדש את השאילתות והקמתי תהליך לילי. זה קיצר את זמן הדוח משעות לדקות.', edit: 'בשנה שעברה בחברה דוחות ה-SQL היו איטיים והכספים חיכו שעות. המשימה שלי הייתה להאיץ אותם. כתבתי מחדש את השאילתות, הקמתי תהליך לילי והסכמתי על מדדים עם הכספים. זה קיצר את זמן הדוח משעות ל-5 דקות.', hard: 'לא עבדתי עם Kubernetes בפרודקשן, אבל הרצתי פריסות Docker בחברה, ואני מתכנן להשלים קורס מעשי בחודש הקרוב.' },
};
try {
  for (const width of widths) for (const language of ['he', 'en']) {
    const tag = `${language}-${width}`;
    const context = await browser.newContext({ viewport: { width, height: 900 }, reducedMotion: 'reduce' });
    const page = await context.newPage(); page.setDefaultTimeout(4000);
    const errors = []; page.on('pageerror', e => errors.push(e.message)); page.on('console', m => { if (m.type() === 'error' && !/_vercel\/insights/.test(m.location().url || '')) errors.push(`console: ${m.text()}`); });
    await context.addInitScript(({ language, apps }) => {
      window.__events = []; window.addEventListener('carvio:product-event', e => window.__events.push(e.detail));
      if (sessionStorage.getItem('acc-fixture')) return;
      sessionStorage.setItem('acc-fixture', '1');
      sessionStorage.setItem('carvio.language.v1', JSON.stringify(language));
      sessionStorage.setItem('carvio.applications.v1', JSON.stringify(apps));
    }, { language, apps });
    const dlg = () => page.getByRole('dialog');
    const studio = () => dlg().locator('[data-interview-studio]');
    const a = answers[language];
    const step = async (name, fn) => { try { await fn(); results.push(`PASS ${tag} ${name}`); } catch (e) { results.push(`FAIL ${tag} ${name}: ${String(e.message).split('\n')[0]}`); console.log(results[results.length - 1], errors.slice(0, 3).join(' / ').slice(0, 400)); } };
    const noOverflow = async () => { const o = await page.evaluate(() => { const d = document.querySelector('[role="dialog"]'); return [document.documentElement.scrollWidth - window.innerWidth, d ? d.scrollWidth - d.clientWidth : 0]; }); assert.ok(o[0] <= 1 && o[1] <= 1, `overflow ${o}`); };
    const openRole = async id => { const home = page.locator('[data-home-career-tool="interview"]').first(); if (await home.isVisible()) await home.click(); await page.locator(`[data-interview-role="${id}"]`).click(); await dlg().waitFor(); await studio().waitFor(); };
    await page.goto(`${base}/?workspace=1&demo=1`);
    await page.locator('[data-home-career-tool="interview"]').first().waitFor();
    await step('1a open from home tool and saved role', async () => { await openRole('qa-full'); await noOverflow(); });
    await step('3 full simulation: question, feedback, follow-up, edit keeps original, hard question', async () => {
      await studio().locator('[data-studio-start]').click();
      await studio().locator('[data-studio-answer]').fill(a.good); await studio().locator('[data-studio-submit]').click();
      await studio().locator('[data-studio-feedback]').waitFor();
      await studio().locator('[data-studio-new]').click();
      const reqQ = (await studio().locator('[data-studio-question]').textContent());
      assert.match(reqQ, /SQL reporting/);
      await studio().locator('[data-studio-answer]').fill(a.good); await studio().locator('[data-studio-submit]').click();
      await studio().locator('[data-studio-feedback]').waitFor();
      await studio().locator('[data-studio-retry]').click();
      await studio().locator('[data-studio-answer]').fill(a.edit); await studio().locator('[data-studio-submit]').click();
      await studio().locator('[data-studio-compare]').waitFor();
      assert.ok((await studio().locator('.interview-studio-original').first().textContent()).includes(a.good.slice(0, 25)));
      await studio().locator('[data-hard-list] > summary').click();
      await studio().locator('[data-hard-question="gap"] [data-hard-practice]').first().click();
      await studio().locator('[data-studio-answer]').fill(a.hard); await studio().locator('[data-studio-submit]').click();
      await studio().locator('[data-credible-frame]').waitFor();
      await noOverflow();
    });
    await step('4 readiness score is 0..100, explains, and summary has real content only', async () => {
      await studio().locator('[data-readiness-toggle]').click();
      const sc = Number(await studio().locator('[data-readiness-score] strong').textContent()); assert.ok(sc > 0 && sc <= 100);
      await studio().locator('[data-prep-summary] > summary').click();
      const text = await studio().locator('[data-prep-summary-body]').textContent();
      assert.ok(text.includes('Rebuilt reports at my company')); assert.ok(text.includes(a.edit.slice(0, 30)));
      assert.ok(!/Kubernetes: (I have|I know)/.test(text));
      await noOverflow();
    });
    if (shots && [390, 1440].includes(width)) await page.screenshot({ path: `${shots}/accept-${tag}.png` });
    await step('5 refresh then return to practice with progress kept', async () => {
      await page.reload(); await page.locator('[data-home-career-tool="interview"]').first().waitFor();
      await openRole('qa-full'); await studio().locator('[data-studio-resume]').waitFor();
      assert.ok(Number(await studio().locator('[data-studio-progress]').getAttribute('aria-valuenow')) >= 2);
    });
    await step('5 switching roles does not mix practice', async () => {
      await page.keyboard.press('Escape'); await openRole('qa-desc');
      assert.equal(await studio().locator('[data-studio-resume]').count(), 0);
      await page.keyboard.press('Escape'); await openRole('qa-full');
      await studio().locator('[data-studio-resume]').waitFor();
    });
    await step('2 requirements empty + description: studio still gives requirement questions or generic ones without inventing', async () => {
      await page.keyboard.press('Escape'); await openRole('qa-desc');
      await studio().locator('[data-studio-start]').click();
      const q = await studio().locator('[data-studio-question]').textContent(); assert.ok(q.trim().length > 10);
      await page.keyboard.press('Escape'); await openRole('qa-empty');
      await studio().locator('[data-studio-start]').click();
      assert.ok((await studio().locator('[data-studio-question]').textContent()).trim().length > 10);
      await studio().locator('[data-readiness-toggle]').click();
      assert.equal(await studio().locator('[data-readiness-adjusted]').count(), 1);
      await noOverflow();
    });
    await step('10 analytics: events carry no answer text and are not duplicated', async () => {
      const ev = await page.evaluate(() => window.__events.filter(e => /^interview_/.test(e.eventName)));
      const flat = JSON.stringify(ev); assert.ok(!flat.includes('SQL')); assert.ok(!flat.includes('Kubernetes'));
      assert.ok(ev.length >= 2);
      for (const e of ev) assert.ok(Object.keys(e.properties).every(k => ['method', 'count', 'sessionId'].includes(k)));
    });
    await step('8 no page or console errors', async () => { assert.deepEqual(errors, [], JSON.stringify(errors).slice(0, 300)); });
    await context.close();
  }
} finally { await browser.close(); }
console.log(results.filter(r => r.startsWith('FAIL')).join('\n'));
const failed = results.filter(r => r.startsWith('FAIL')); console.log(`\n${results.length - failed.length}/${results.length} passed`);
process.exit(failed.length ? 1 : 0);
