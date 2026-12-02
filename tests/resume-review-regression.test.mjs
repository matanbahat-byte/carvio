import test from 'node:test';
import assert from 'node:assert/strict';
import { reviewResumeText, cleanResumeDraft } from '../lib/resume-review.ts';

test('English headings and dates alone do not imply achievements', () => {
  const feedback = reviewResumeText('Experience\n2020–2024\nEducation\nSkills\nSQL', 'en').join('\n');
  assert.match(feedback, /headings were recognized/);
  assert.match(feedback, /no metric in a recognized context/);
  assert.doesNotMatch(feedback, /contains a possible metric/);
});
test('Hebrew feedback identifies a real metric and quotes the evidence', () => {
  const feedback = reviewResumeText('ניסיון מקצועי\n• גייסתי 12 עובדים\nהשכלה\nכישורים', 'he').join('\n');
  assert.match(feedback, /זוהו כותרות ניסיון/);
  assert.match(feedback, /גייסתי 12 עובדים.*מדד אפשרי/);
});
test('qualitative achievements need not be quantified', () => {
  const feedback = reviewResumeText('Experience\n• Improved onboarding', 'en').join('\n');
  assert.match(feedback, /Qualitative achievements are valid/);
  assert.match(feedback, /never invent numbers/);
});
test('cleaning preserves bilingual content and paragraph boundaries', () => {
  assert.equal(cleanResumeDraft('  ניסיון\r\n\r\n\r\nExperience  '), 'ניסיון\n\nExperience');
});
