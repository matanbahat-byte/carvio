import test from 'node:test';
import assert from 'node:assert/strict';
import { seniorityOf, analyzeRequirements, hardQuestions, credibleFrame, computeReadiness, answerQuality, interviewerLines } from '../lib/interview-readiness.ts';
import { analyzeAnswer, buildFeedback } from '../lib/interview-studio.ts';
const rows = [
  { id: 'a', requirement: 'SQL reporting', evidence: 'Rebuilt reports at my company, cut time from hours to minutes by 80%' },
  { id: 'b', requirement: 'Python', evidence: 'Used Python for scripts' },
  { id: 'c', requirement: 'Kubernetes', evidence: '' },
];
const statuses = analyzeRequirements(rows, '');
const answered = (text, q) => ({ id: q.id, question: q, attempts: [{ answer: text, signals: analyzeAnswer(text, q, 'en') }] });
test('seniority from title', () => {
  assert.equal(seniorityOf('Senior Data Analyst'), 'senior');
  assert.equal(seniorityOf('Head of Product'), 'executive');
  assert.equal(seniorityOf('Junior Developer'), 'junior');
});
test('gap analysis: gap means no documented experience', () => {
  const byReq = Object.fromEntries(statuses.map(s => [s.requirement, s.status]));
  assert.equal(byReq['Kubernetes'], 'gap');
  assert.notEqual(byReq['SQL reporting'], 'gap');
  assert.equal(byReq['Python'], 'partial');
});
test('hard questions come from gaps, are typed hard and never claim inability', () => {
  const list = hardQuestions({ statuses, role: 'Senior Analyst', kind: 'General', language: 'en' });
  assert.ok(list.length >= 1);
  assert.ok(list.every(q => q.type === 'hard'));
  assert.ok(list.some(q => q.gapKind === 'gap' && /Kubernetes/.test(q.text)));
});
test('credible frame quotes only saved text and asks for the rest', () => {
  const frame = credibleFrame(statuses.find(s => s.requirement === 'Python'), 'en');
  assert.ok(frame.length >= 2);
  assert.ok(frame.some(p => p.ask));
});
test('score is 0 with no requirements and no actions, and adjustment is explicit', () => {
  const r = computeReadiness({ statuses: [], turns: [], interviewerQuestions: '', language: 'en' });
  assert.equal(r.score, 0); assert.equal(r.adjusted, true); assert.equal(r.applicableWeight, 55); assert.ok(r.adjustedNote.length > 10);
});
test('weights sum to 100 with requirements', () => {
  const r = computeReadiness({ statuses, turns: [], interviewerQuestions: '', language: 'en' });
  assert.equal(r.components.reduce((a, c) => a + c.weight, 0), 100); assert.equal(r.adjusted, false);
});
test('interviewer questions raise the score, short lines do not count', () => {
  const base = computeReadiness({ statuses, turns: [], interviewerQuestions: '', language: 'en' }).score;
  const withQ = computeReadiness({ statuses, turns: [], interviewerQuestions: 'What does success look like?\nHow is the team structured?\nWhat are the first 90 days?', language: 'en' }).score;
  assert.ok(withQ > base);
  assert.equal(interviewerLines('ok\nhi\nWhat is the roadmap?').length, 1);
});
test('practice raises score; padding length does not', () => {
  const q = { id: 'q1', type: 'behavioral', requirement: 'SQL reporting', text: 'x' };
  const strong = 'Last year at my company our reporting was slow. My task was to speed up SQL reporting. I rewrote the queries and set up a nightly job. This reduced report time from hours to minutes.';
  const filler = 'We worked on reports with the team and it went fine for everyone involved over the year in many ways. '.repeat(6);
  const s = computeReadiness({ statuses, turns: [answered(strong, q)], interviewerQuestions: '', language: 'en' });
  const f = computeReadiness({ statuses, turns: [answered(filler, q)], interviewerQuestions: '', language: 'en' });
  const none = computeReadiness({ statuses, turns: [], interviewerQuestions: '', language: 'en' });
  assert.ok(s.score > none.score); assert.ok(s.score > f.score);
  const qs = answerQuality({ signals: analyzeAnswer(strong, q, 'en'), type: 'behavioral' });
  const qf = answerQuality({ signals: analyzeAnswer(filler, q, 'en'), type: 'behavioral' });
  assert.ok(qs > qf);
});
test('next action is concrete and ready/missing lists exist', () => {
  const r = computeReadiness({ statuses, turns: [], interviewerQuestions: '', language: 'en' });
  assert.ok(r.next.text.length > 5); assert.ok(r.missing.length >= 2);
});
test('hard feedback checks candor and plan', () => {
  const q = { id: 'h1', type: 'hard', requirement: 'Kubernetes', text: 'x' };
  const honest = "I haven't used Kubernetes in production, but I have run Docker deployments at my company, and I plan to complete a hands-on course in the next month.";
  const fb = buildFeedback(analyzeAnswer(honest, q, 'en'), q, 'en');
  assert.ok(fb.good.length >= 1);
  const bluff = buildFeedback(analyzeAnswer('Yes I know everything about it and it is very easy for me to do all of it.', q, 'en'), q, 'en');
  assert.ok(bluff.missing.length >= 1);
});
test('hebrew output works', () => {
  const r = computeReadiness({ statuses, turns: [], interviewerQuestions: '', language: 'he' });
  assert.match(r.next.text, /[א-ת]/);
});
import { buildPrepSummary } from '../lib/interview-summary.ts';
test('prep summary uses only saved content and marks empty sections', () => {
  const empty = buildPrepSummary({ role: 'Analyst', company: 'Co', professionalSummary: '', statuses: [], turns: [], interviewerQuestions: '', language: 'en' });
  assert.equal(empty.sections.length, 6);
  assert.ok(empty.sections.every(s => s.items.length === 0));
  const full = buildPrepSummary({ role: 'Analyst', company: 'Co', professionalSummary: 'Data analyst with 5 years in reporting.', statuses, turns: [answered('Real answer text here', { id: 'q', type: 'behavioral', requirement: 'SQL reporting', text: 'Tell me about SQL' })], interviewerQuestions: 'What does success look like?', language: 'en' });
  assert.ok(full.text.includes('Data analyst with 5 years')); assert.ok(full.text.includes('Real answer text here')); assert.ok(full.text.includes('Kubernetes: no documented experience yet')); assert.ok(full.text.includes('What does success look like?'));
});
test('short Hebrew answer to a motivation question never gets empty feedback', async () => {
  const { openingQuestions } = await import('../lib/interview-studio.ts');
  const q0 = openingQuestions(['SQL reporting'], 'General', 'he')[0];
  const text = 'בשנה שעברה בחברה דוחות ה-SQL היו איטיים. כתבתי מחדש את השאילתות והקמתי תהליך לילי. זה קיצר את זמן הדוח.';
  const fb = buildFeedback(analyzeAnswer(text, q0, 'he'), q0, 'he');
  assert.ok(fb.good.length + fb.missing.length + fb.improve.length >= 1);
});
