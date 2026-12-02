import test from 'node:test';
import assert from 'node:assert/strict';
import { analyzeAnswer, buildFeedback, nextFollowUp, improvedStructure, openingQuestions, comparePoints } from '../lib/interview-studio.ts';
const q = { id: 'req1', type: 'behavioral', requirement: 'SQL reporting', text: 'x' };
const weak = 'We worked on reports with the team and it went fine for everyone involved over the year in many ways.';
const strong = 'Last year at my company our reporting was slow. My task was to speed up SQL reporting. I rewrote the queries and set up a nightly job. This reduced report time from hours to minutes.';
test('weak answer: missing example, ownership, result; follow-up targets the first gap', () => {
  const s = analyzeAnswer(weak, q, 'en');
  assert.equal(s.ownership, false); assert.equal(s.teamOnly, true); assert.equal(s.result, false); assert.equal(s.relevant, false);
  const fb = buildFeedback(s, q, 'en');
  assert.ok(fb.missing.length >= 2 && fb.improve.length >= 1);
  const fu = nextFollowUp({ answer: weak, signals: s, question: q, asked: [], requirements: ['SQL reporting', 'Python'], coveredRequirements: [], kind: 'General', language: 'en' });
  assert.equal(fu.id, 'fu-relevance'); assert.match(fu.text, /You said/);
});
test('follow-up does not repeat an asked gap', () => {
  const s = analyzeAnswer(weak, { ...q, requirement: 'work' }, 'en');
  const a = nextFollowUp({ answer: weak, signals: s, question: { ...q, requirement: 'work' }, asked: ['fu-example'], requirements: [], coveredRequirements: [], kind: 'General', language: 'en' });
  assert.notEqual(a?.id, 'fu-example');
});
test('strong answer is relevant, owned, has a result; moves to next requirement', () => {
  const s = analyzeAnswer(strong, q, 'en');
  assert.equal(s.relevant, true); assert.equal(s.ownership, true); assert.equal(s.result, true); assert.equal(s.example, true);
  assert.ok(buildFeedback(s, q, 'en').good.length >= 3);
  const fu = nextFollowUp({ answer: strong, signals: s, question: q, asked: ['fu-measure'], requirements: ['SQL reporting', 'Python'], coveredRequirements: ['SQL reporting'], kind: 'General', language: 'en' });
  assert.equal(fu.requirement, 'Python');
});
test('very short answer asks for more, no follow-up', () => {
  const s = analyzeAnswer('Yes', q, 'en');
  assert.equal(nextFollowUp({ answer: 'Yes', signals: s, question: q, asked: [], requirements: [], coveredRequirements: [], kind: 'General', language: 'en' }), null);
  assert.match(buildFeedback(s, q, 'en').missing[0], /too short/);
});
test('structure uses only candidate sentences; gaps become requests, nothing invented', () => {
  const { parts, draft, missingCount } = improvedStructure('I rewrote the queries. I set up a nightly job.', '', 'en');
  assert.equal(parts.find(p => p.key === 'action').text, 'I rewrote the queries. I set up a nightly job.');
  assert.equal(parts.find(p => p.key === 'result').text, '');
  assert.ok(missingCount >= 2); assert.match(draft, /\[to add:/);
  assert.ok(!/reduced|%/.test(draft));
});
test('Hebrew analysis', () => {
  const he = 'בשנה שעברה בחברה הדוחות היו איטיים. המשימה שלי הייתה לזרז את דוחות ה-SQL. כתבתי מחדש את השאילתות והקמתי תהליך לילי. זה קיצר את זמן הדוח משעות לדקות.';
  const hq = { ...q, requirement: 'דוחות SQL' };
  const s = analyzeAnswer(he, hq, 'he');
  assert.equal(s.relevant, true); assert.equal(s.ownership, true); assert.equal(s.result, true); assert.equal(s.star.task, true);
  const fb = buildFeedback(analyzeAnswer('עשינו הרבה דברים עם הצוות והכול הלך בסדר גמור לאורך כל השנה בצורה טובה מאוד.', hq, 'he'), hq, 'he');
  assert.ok(fb.missing.some(m => /אנחנו|תפקיד/.test(m)));
});
test('opening questions put saved requirements in, comparePoints reports gains', () => {
  const qs = openingQuestions(['SQL', 'Python'], 'Hiring manager', 'en');
  assert.equal(qs.filter(x => x.requirement).length, 2); assert.equal(qs[0].type, 'approach');
  const out = comparePoints(analyzeAnswer(weak, q, 'en'), analyzeAnswer(strong, q, 'en'), 'en');
  assert.ok(out.length >= 3);
});
