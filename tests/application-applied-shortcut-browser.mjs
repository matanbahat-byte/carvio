import assert from 'node:assert/strict';
import { mkdir } from 'node:fs/promises';

const { chromium } = await import(process.env.CARVIO_PLAYWRIGHT_MODULE || 'playwright');
const base = process.env.CARVIO_BASE_URL || 'http://127.0.0.1:3120';
const screenshotDir = process.env.CARVIO_SCREENSHOT_DIR || 'artifacts/application-applied-shortcut';
const browser = await chromium.launch({ headless: true, executablePath: process.env.CARVIO_CHROME });
await mkdir(screenshotDir, { recursive: true });

try {
  for (const { lang, width, mobile } of [
    { lang: 'he', width: 390, mobile: true },
    { lang: 'en', width: 320, mobile: true },
    { lang: 'en', width: 1280, mobile: false },
  ]) {
    const he = lang === 'he';
    const height = 844;
    const context = await browser.newContext({ viewport: { width, height }, isMobile: mobile, hasTouch: mobile, reducedMotion: 'reduce' });
    await context.route(url => url.origin !== new URL(base).origin, route => route.abort());
    const page = await context.newPage();
    page.setDefaultTimeout(10000);
    const role = 'QA Data Analyst';
    await context.addInitScript(({ lang, role }) => {
      if (sessionStorage.getItem('qa-application-shortcut')) return;
      sessionStorage.setItem('qa-application-shortcut', '1');
      sessionStorage.setItem('carvio.language.v1', JSON.stringify(lang));
      sessionStorage.setItem('carvio.applications.v1', JSON.stringify([{
        id: 'qa-application-shortcut', company: 'QA Example Company', role, status: 'Considering',
        jobUrl: 'https://example.invalid/qa-role', nextStep: lang === 'he' ? 'בדיקת התפקיד והתאמת קורות החיים' : 'Review the role and tailor your CV', requirements: '',
      }]));
    }, { lang, role });
    await page.goto(`${base}/?lang=${lang}&workspace=1&demo=1`, { waitUntil: 'load', timeout: 40000 });
    await page.locator('.carvio-shell').waitFor();
    const applicationsNav = page.getByRole('navigation').getByRole('button', { name: he ? /^מועמדויות(?:\s+\d+)?$/ : /^Applications(?:\s+\d+)?$/ });
    await applicationsNav.filter({ visible: true }).first().evaluate(button => button.click());
    const open = page.locator(mobile ? '.mobile-workspace-trigger' : '.applications-v2-open-button').filter({ visible: true });
    await open.evaluate(button => button.click());
    const dialog = page.getByRole('dialog');
    const shortcut = dialog.getByRole('button', { name: he ? 'כבר הגשתם? סמנו במעקב' : 'Already applied? Mark it', exact: true });
    const existing = dialog.getByRole('button', { name: he ? 'הגשתי' : 'I applied', exact: true });
    const readApp = () => page.evaluate(() => JSON.parse(sessionStorage.getItem('carvio.applications.v1') || '[]').find(item => item.id === 'qa-application-shortcut'));
    await shortcut.waitFor();
    assert.equal((await readApp()).status, 'Considering');
    const box = await shortcut.boundingBox();
    assert.ok(box.y >= 0 && box.y + box.height <= height && box.height >= 44 && box.x >= 0 && box.x + box.width <= width, JSON.stringify(box));
    assert.equal(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1), true);
    const existingBefore = await existing.boundingBox();
    if (mobile) assert.ok(existingBefore.y >= height);
    await page.screenshot({ path: `${screenshotDir}/${lang}-${width}-shortcut.png` });

    if (mobile) await shortcut.tap();
    else { await shortcut.focus(); await page.keyboard.press('Enter'); }
    await page.waitForFunction(() => document.activeElement?.classList.contains('workspace-applied-action'));
    const target = await existing.boundingBox();
    assert.ok(target.y >= 0 && target.y + target.height <= height, JSON.stringify(target));
    assert.equal((await readApp()).status, 'Considering');
    await page.screenshot({ path: `${screenshotDir}/${lang}-${width}-focused.png` });

    if (mobile) await existing.tap();
    else await page.keyboard.press('Enter');
    await dialog.waitFor({ state: 'hidden' });
    const updated = await readApp();
    assert.equal(updated.status, 'Applied');
    assert.ok(updated.appliedDate);
    assert.equal(Math.round((Date.parse(updated.nextStepDue) - Date.parse(updated.appliedDate)) / 86400000), 7);
    await page.getByText(he ? 'ההגשה תועדה ונקבעה תזכורת מעקב לעוד שבוע.' : 'Application recorded with a follow-up reminder in one week.', { exact: true }).waitFor();
    await page.screenshot({ path: `${screenshotDir}/${lang}-${width}-tracked.png` });
    await open.evaluate(button => button.click());
    await dialog.waitFor();
    assert.equal(await shortcut.count(), 0);
    assert.equal(await existing.count(), 0);
    console.log(`PASS ${lang} ${width}px: ${box.height}px shortcut at y=${Math.round(box.y)}, original y=${Math.round(existingBefore.y)}→${Math.round(target.y)}, focus; only the explicit confirmation changes status and schedules the existing 7-day follow-up`);
    await context.close();
  }
} finally {
  await browser.close();
}
