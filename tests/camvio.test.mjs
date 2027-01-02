import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { camvioFlags, isCamvioPath, inventoryIsCurrent, CAMVIO_INVENTORY_MAX_AGE_MS } from '../lib/camvio.ts';
import { camvioLevel, camvioLevelLabel, countsAsVerifiedEarly, degreeMatch, degreeFamily, DEGREE_FAMILIES, requiresAdvancedCredential, campusSignal, campusSignalDetail } from '../lib/camvio-fit.ts';
import { searchCamvio, searchCamvioNow, camvioCounts } from '../lib/camvio-search.ts';
import { CAMVIO_UNIVERSITIES, camvioUniversity } from '../lib/camvio-universities.ts';

const inventory = JSON.parse(fs.readFileSync('data/nyc-openings.json', 'utf8'));
const jobs = inventory.jobs;

test('CAMVIO is off unless the master flag is explicitly on', () => {
  assert.deepEqual(camvioFlags({}), { enabled: false, inventory: false, alerts: false, analytics: false });
  assert.deepEqual(
    camvioFlags({ CAMVIO_ENABLED: 'false', CAMVIO_INVENTORY_ENABLED: 'true', CAMVIO_ALERTS_ENABLED: 'true' }),
    { enabled: false, inventory: false, alerts: false, analytics: false },
  );
  assert.deepEqual(camvioFlags({ CAMVIO_ENABLED: 'true' }), { enabled: true, inventory: false, alerts: false, analytics: false });
  assert.deepEqual(
    camvioFlags({ CAMVIO_ENABLED: 'true', CAMVIO_INVENTORY_ENABLED: 'true', CAMVIO_ALERTS_ENABLED: 'true', CAMVIO_ANALYTICS_ENABLED: 'true' }),
    { enabled: true, inventory: true, alerts: true, analytics: true },
  );
});

test('Only /camvio paths are claimed by the CAMVIO language switch', () => {
  assert.equal(isCamvioPath('/camvio'), true);
  assert.equal(isCamvioPath('/camvio/jobs'), true);
  assert.equal(isCamvioPath('/camvio/nyu'), true);
  assert.equal(isCamvioPath('/camviojobs'), false);
  assert.equal(isCamvioPath('/'), false);
  assert.equal(isCamvioPath('/find'), false);
  assert.equal(isCamvioPath('/israel-jobs'), false);
});

test('The root language script forces English and LTR on CAMVIO paths only', () => {
  const layout = fs.readFileSync('app/layout.tsx', 'utf8');
  assert.match(layout, /camvio\(\?:/);
  assert.match(layout, /d\.lang="en";d\.dir="ltr";d\.setAttribute\("data-lang","en"\)/);
  // The Hebrew auto-detect branch must still exist for the Israeli product.
  assert.match(layout, /navigator\.language/);
});

test('Stale inventory is paused, not shown', () => {
  const now = Date.parse('2027-01-01T20:00:00Z');
  assert.equal(inventoryIsCurrent('2027-01-01T19:00:00Z', now), true);
  assert.equal(inventoryIsCurrent('2026-12-01T19:00:00Z', now), false);
  assert.equal(inventoryIsCurrent('2027-01-02T19:00:00Z', now), false);
  assert.equal(inventoryIsCurrent('not a date', now), false);
  assert.equal(CAMVIO_INVENTORY_MAX_AGE_MS, 14 * 24 * 60 * 60 * 1000);
});

test('Eligibility classes follow the listing, and class E never counts as verified', () => {
  assert.equal(camvioLevel({ basis: 'Student / training' }), 'A');
  assert.equal(camvioLevel({ basis: 'Entry / graduate' }), 'B');
  assert.equal(camvioLevel({ basis: 'Graduate welcome' }), 'B');
  assert.equal(camvioLevel({ basis: 'Experience minimum: 0y' }), 'B');
  assert.equal(camvioLevel({ basis: 'Experience minimum: 1y' }), 'C');
  assert.equal(camvioLevel({ basis: 'Experience minimum: 2y' }), 'D');
  assert.equal(camvioLevel({}), 'E');
  // Two years stated is not an entry-level role: it is neither counted nor shown.
  assert.equal(countsAsVerifiedEarly({ basis: 'Experience minimum: 2y' }), false);
  assert.equal(countsAsVerifiedEarly({ basis: 'Experience minimum: 1y' }), true);
  assert.equal(countsAsVerifiedEarly({}), false);
});

test('Degree mapping is deterministic and refuses roles that need a licence', () => {
  assert.equal(degreeMatch({ title: 'Junior Software Engineer', track: 'Software & IT' }, 'computer-science').score, 3);
  assert.equal(degreeMatch({ title: 'Marketing Coordinator', track: 'Marketing & communications' }, 'computer-science').score, 0);
  assert.equal(degreeMatch({ title: 'Financial Analyst', track: 'Finance & accounting' }, 'finance').score, 3);
  assert.equal(degreeMatch({ title: 'Registered Nurse', track: 'Healthcare & social services' }, 'healthcare').score, 0);
  assert.equal(requiresAdvancedCredential('Registered Nurse - Emergency'), true);
  assert.equal(degreeMatch({ title: 'Software Engineer', track: 'Software & IT' }, 'no-such-degree').score, 0);
  for (const family of DEGREE_FAMILIES) {
    assert.ok(family.roles.length >= 3, family.key);
    assert.ok(family.title instanceof RegExp);
  }
});

test('Search filters on area, level, degree and expiry without inventing results', () => {
  const now = Date.parse(inventory.checked);
  const nj = searchCamvio(jobs, { area: 'NJ', level: 'A', size: 50 }, now);
  assert.ok(nj.total > 0);
  assert.ok(nj.results.every(r => r.job.location.includes(', NJ') && r.level === 'A'));

  const cs = searchCamvio(jobs, { degree: 'computer-science', size: 50 }, now);
  assert.ok(cs.total > 0);
  assert.ok(cs.results.every(r => r.degreeScore > 0));

  const expired = searchCamvio([{ ...jobs[0], until: '2020-01-01' }], {}, now);
  assert.equal(expired.total, 0);

  const none = searchCamvio(jobs, { q: 'zzzznotarealrolezzzz' }, now);
  assert.equal(none.total, 0);
  assert.equal(none.results.length, 0);
});

test('The default student view never shows a role whose eligibility is unstated', () => {
  const now = Date.parse(inventory.checked);
  const studentView = searchCamvio(jobs, { degree: 'computer-science', area: 'NJ', size: 50, studentsOnly: true }, now);
  assert.ok(studentView.total > 0);
  assert.ok(studentView.results.every(r => r.level !== 'E'));
  const withUnstated = searchCamvio(jobs, { degree: 'computer-science', area: 'NJ', level: 'E', size: 50 }, now);
  assert.ok(withUnstated.results.every(r => r.level === 'E'));
  assert.ok(withUnstated.total > 0);
});

test('Unstated-eligibility roles appear only when the reader asks for them', () => {
  const now = Date.parse(inventory.checked);
  const strict = searchCamvio(jobs, { degree: 'computer-science', area: 'NJ', size: 50, studentsOnly: true }, now);
  const wide = searchCamvio(jobs, { degree: 'computer-science', area: 'NJ', size: 50, studentsOnly: true, includeUnstated: true }, now);
  assert.ok(wide.total > strict.total, 'the opt-in must widen the result set');
  assert.ok(wide.results.some(r => r.level === 'E'));
  assert.ok(strict.results.every(r => r.level !== 'E'));
  // Opting into unstated roles never brings back a role that states two years.
  assert.ok(wide.results.every(r => r.level !== 'D'));
  // The page's default view is the student view, so it never contains a two-year role.
  const pageDefault = searchCamvio(jobs, { degree: 'computer-science', area: 'NJ', size: 50, studentsOnly: true }, now);
  assert.ok(pageDefault.results.every(r => r.level !== 'D' && r.level !== 'E'));
});

test('The search page reads the clock through the engine, not during render', () => {
  const page = fs.readFileSync('app/camvio/jobs/page.tsx', 'utf8');
  assert.doesNotMatch(page, /Date\.now\(\)/);
  assert.match(page, /searchCamvioNow/);
  const engine = fs.readFileSync('lib/camvio-search.ts', 'utf8');
  assert.match(engine, /export function searchCamvioNow/);
  const result = searchCamvioNow(jobs, { area: 'NJ', level: 'A', size: 5 });
  assert.ok(result.total > 0);
});

test('Live inventory matches the counts CAMVIO shows', () => {
  const counts = camvioCounts(jobs);
  assert.equal(counts.openings, jobs.length);
  assert.equal(counts.employers, new Set(jobs.map(j => j.company)).size);
  // The headline count is the entry-level view: A-C only, so a role that states two
  // years of experience is not part of it even though the inventory flagged it early.
  assert.equal(counts.studentFit, jobs.filter(j => countsAsVerifiedEarly(j)).length);
  assert.ok(counts.studentFit < jobs.filter(j => j.early).length);
  // A sanity floor, not a target: the daily refresh legitimately moves the number
  // (6,998 on 2027-01-02), so the test guards against a truncated file, not against churn.
  assert.ok(counts.openings >= 5000);
  assert.ok(counts.employers >= 400);
  assert.ok(counts.studentFit >= 700);
  // A role listed in two places is counted once per place, so the parts can
  // exceed the whole.
  assert.ok(counts.nyc + counts.nj >= jobs.length);
});

test('Five pilot campuses exist and every covered field maps to a known degree family', () => {
  assert.equal(CAMVIO_UNIVERSITIES.length, 5);
  assert.deepEqual(CAMVIO_UNIVERSITIES.map(u => u.slug).sort(), ['baruch', 'columbia', 'fordham', 'nyu', 'rutgers']);
  for (const campus of CAMVIO_UNIVERSITIES) {
    assert.ok(campus.name.length > 3);
    assert.ok(['NYC', 'NJ'].includes(campus.area));
    for (const key of campus.majors) assert.ok(degreeFamily(key), `${campus.slug} -> ${key}`);
  }
  assert.equal(camvioUniversity('nyu')?.name, 'New York University');
  assert.equal(camvioUniversity('mit'), undefined);
});

test('CAMVIO surfaces contain no Hebrew text', () => {
  const files = [
    'app/camvio/layout.tsx',
    'app/camvio/page.tsx',
    'app/camvio/jobs/page.tsx',
    'app/camvio/[university]/page.tsx',
    'components/camvio-results.tsx',
    'lib/camvio.ts',
    'lib/camvio-search.ts',
    'lib/camvio-universities.ts',
  ];
  for (const file of files) {
    const text = fs.readFileSync(file, 'utf8');
    assert.equal(/[\u0590-\u05FF]/.test(text), false, `${file} contains Hebrew`);
  }
});

test('CAMVIO replaces the bilingual root metadata with English social tags', () => {
  const layout = fs.readFileSync('app/camvio/layout.tsx', 'utf8');
  assert.match(layout, /export const metadata/);
  assert.match(layout, /openGraph:/);
  assert.match(layout, /twitter:/);
  assert.match(layout, /robots: \{ index: false, follow: false \}/);
  // The root layout's title and description are bilingual CARVIO copy; a page that
  // inherits them would show Hebrew in its own social previews.
  const root = fs.readFileSync('app/layout.tsx', 'utf8');
  assert.match(root, /CARVIO/);
  assert.equal(/[\u0590-\u05FF]/.test(layout), false);
});

test('CAMVIO landing shows real inventory numbers and no invented claims', () => {
  const page = fs.readFileSync('app/camvio/page.tsx', 'utf8');
  assert.match(page, /from '@\/data\/nyc-openings\.json'/);
  assert.match(page, /camvioCounts/);
  assert.match(page, /inventoryIsCurrent/);
  assert.match(page, /CAMVIO_PRODUCT\.disclosure/);
  assert.match(fs.readFileSync('lib/camvio.ts', 'utf8'), /not affiliated with or endorsed by this university/);
  assert.doesNotMatch(page, /testimonial|rated #1|trusted by \d/i);
});

test('student signal records which evidence decided it', () => {
  assert.deepEqual(campusSignalDetail('Software Engineering Intern'), { basis: 'Student / training', source: 'title' });
  assert.deepEqual(campusSignalDetail('Data Analyst', 'Entry-Level'), { basis: 'Entry / graduate', source: 'ats' });
  assert.deepEqual(campusSignalDetail('Analyst', '', 'New college graduates are welcome to apply'), { basis: 'Graduate welcome', source: 'description' });
  assert.equal(campusSignalDetail('Analyst').basis, '');
  assert.equal(campusSignalDetail('Analyst').source, '');
  // a bare job title is never promoted to student inventory
  assert.equal(countsAsVerifiedEarly({ title: 'Analyst', early: true, signal: '' }), false);
  // campusSignal stays the basis-only view the search uses
  assert.equal(campusSignal('Software Engineering Intern'), 'Student / training');
});

test('CAMVIO is English only: no Hebrew in any CAMVIO file, and cards carry a clean label', () => {
  const files = [
    ...fs.readdirSync('app/camvio', { recursive: true }).filter((f) => String(f).endsWith('.tsx')).map((f) => `app/camvio/${f}`),
    ...fs.readdirSync('components').filter((f) => f.startsWith('camvio')).map((f) => `components/${f}`),
    ...fs.readdirSync('lib').filter((f) => f.startsWith('camvio')).map((f) => `lib/${f}`),
  ];
  const hebrew = /[\u0590-\u05FF]/;
  for (const file of files) assert.equal(hebrew.test(fs.readFileSync(file, 'utf8')), false, file);
  // The card shows a label a student can read, never the internal rule that classified it.
  assert.equal(camvioLevelLabel('B'), 'New grad');
  assert.equal(camvioLevelLabel('C'), 'Entry level (1 year)');
  assert.equal(camvioLevelLabel('D'), 'Up to 2 years');
  const card = fs.readFileSync('components/camvio-results.tsx', 'utf8');
  assert.doesNotMatch(card, /job\.basis/);
  assert.match(card, /postedOn\(job\.date\)/);
});
