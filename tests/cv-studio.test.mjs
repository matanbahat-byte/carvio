import test from 'node:test';
import assert from 'node:assert/strict';
import { parseCv, serializeCv } from '../lib/cv-parse.ts';
import { analyzeCv, buildInsights } from '../lib/cv-analysis.ts';
import { proposeChanges, applyChange } from '../lib/cv-rewrite.ts';
import { matchJob } from '../lib/cv-job-match.ts';
import { pdfItemsToText } from '../lib/cv-extract.ts';
import { buildDocx } from '../lib/cv-export.ts';
import { renderCvHtml } from '../lib/cv-templates.ts';
import { normalizeStudio, newFact, addFact } from '../lib/cv-studio-state.ts';
import { savedCareerMessageFields } from '../lib/career-message-context.ts';
const CV='Dana Levi\ndana@example.com\nSummary\nProduct manager.\nExperience\nPM, Acme, 2021-2024\n• Responsible for roadmap\n• Led a team of 5 and reduced churn by 12%\nSkills\nSQL, Jira';
const HE='דנה לוי\ndana@example.com\nניסיון\nמנהלת מוצר, אקמי, 2021-2024\n• אחראית על מפת דרכים\n• ניהלתי צוות של 5';
test('parse and serialize keep every line',()=>{const d=parseCv(CV);const t=serializeCv(d);for(const w of ['Dana Levi','Responsible for roadmap','churn by 12%','SQL, Jira'])assert.ok(t.includes(w));});
test('analysis explains score and tiers recommendations',()=>{const a=analyzeCv(parseCv(CV),{});assert.ok(a.overall>=0&&a.overall<=100);assert.ok(a.criteria.length>=5);for(const r of a.recommendations){assert.ok(r.problem&&r.why&&r.action);}assert.ok(buildInsights(a).actions.length<=3);});
test('hebrew CV parses',()=>{const d=parseCv(HE);assert.ok(serializeCv(d).includes('אחראית על מפת דרכים'));});
test('rewrite never invents numbers and only applies on approval',()=>{const d=parseCv(CV);const before=serializeCv(d);const ch=proposeChanges(d,'improve',{kind:'doc'},{});assert.equal(serializeCv(d),before);for(const c of ch){if(c.kind==='replace')assert.deepEqual(c.after.match(/\d+/g)||[],c.before.match(/\d+/g)||[]);}const first=ch.find(c=>c.kind==='replace');if(first){assert.notEqual(serializeCv(applyChange(d,first)),before);}});
test('job match uses jobDescription when requirements empty and never adds requirements',()=>{const r=matchJob(parseCv(CV),{id:'j',role:'PM',company:'X',requirements:'',jobDescription:'Requirements:\n- SQL analytics\n- Kubernetes experience'},[]);assert.ok(r.rows.length>=2&&r.usedDescription);assert.ok(r.rows.every(i=>['match','partial','gap'].includes(i.status)));assert.ok(r.rows.some(i=>i.status==='gap'));});
test('pdf items become lines',()=>{const t=pdfItemsToText([{str:'Experience',transform:[1,0,0,10,0,700]},{str:'Led team',transform:[1,0,0,10,0,680]}]);assert.equal(t,'Experience\nLed team');});
test('docx export is a zip with text',()=>{const b=buildDocx(parseCv(CV+'\nדנה'),'modern');assert.equal(String.fromCharCode(b[0],b[1]),'PK');});
test('templates render all content',()=>{for(const t of ['executive','modern','classic','technology','minimal']){const h=renderCvHtml(parseCv(CV),{template:t,density:'normal'});assert.ok(h.includes('Responsible for roadmap'),t);}});
test('studio state normalizes garbage and DNA facts dedupe',()=>{const s=normalizeStudio('x');assert.deepEqual(s.docs,[]);const f=addFact([],newFact('achievement','Cut churn 12%'));assert.equal(addFact(f,newFact('achievement','Cut churn 12%')).length,1);});
test('career DNA feeds message value after job evidence',()=>{const p={name:'D',careerDna:[{id:'1',kind:'achievement',text:'Cut churn 12%'}],professionalSummary:'PM'};assert.equal(savedCareerMessageFields(p).value,'Cut churn 12%');assert.equal(savedCareerMessageFields(p,{evidence:'job'}).value,'job');});

test('CV Studio keeps overlapping evidence but does not count numeric experience as a match', () => {
  const synthetic = parseCv('Alex Example\nExperience\nProcurement Analyst, Example Lab, 2021 - 2025\nManaged vendor renewals and procurement reporting using SQL.');
  const job = { id: 'p', role: 'Global Procurement Manager', company: 'Test', requirements: '8+ years of procurement experience\nSQL\n12 years of Kubernetes experience' };
  const out = matchJob(synthetic, job);
  assert.equal(out.rows[0].experienceYearsUnverified, true);
  assert.equal(out.rows[0].status, 'partial');
  assert.match(out.rows[0].evidence, /Procurement/i);
  assert.deepEqual(out.rows[1], { text: 'SQL', level: 'must', status: 'match', evidence: 'Managed vendor renewals and procurement reporting using SQL.', shared: ['sql'], source: 'cv' });
  assert.equal(out.rows[2].status, 'gap');
  assert.equal(out.rows[2].experienceYearsUnverified, true);
  assert.deepEqual(out.counts, { match: 1, partial: 1, gap: 1 });
  assert.match(out.seniority.en, /about 4 years overall.*do not verify.*relevant/i);
  assert.ok(out.suggestions.every(s => !s.requirement.includes('years')));
});

test('ten years in another function and bilingual wording do not verify duration', () => {
  const unrelated = parseCv('Alex Example\nExperience\nOffice Manager, Example Lab, 2015 - 2025\nHelped review procurement documents.\nניסיון מקצועי\nסיוע ברכש ובדיקת ספקים');
  const out = matchJob(unrelated, { id: 'p', role: 'Procurement Manager', company: 'Test', requirements: '8+ years of procurement experience\nלפחות 8 שנות ניסיון ברכש\nFounded 8 years ago' });
  assert.ok(out.rows.slice(0, 2).every(row => row.experienceYearsUnverified && row.status !== 'match'));
  assert.equal(out.rows[2].experienceYearsUnverified, undefined);
  assert.match(out.seniority.en, /10 years overall.*do not verify/i);
  assert.match(out.seniority.he, /10 שנים בסך הכול.*אי אפשר להסיק/);
});
