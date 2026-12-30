/**
 * Hebrew job seekers search by field, the index holds role titles.
 *
 * "פיתוח תוכנה" (software development) finds nothing while "מפתח תוכנה" (software
 * developer) finds 281 jobs, and "פיננסים" finds nothing while "finance" finds 23.
 * That gap sends the largest Israeli search segment to a page that says "no matches".
 *
 * This is a search-time fallback only: it never changes the index, never invents a
 * result, and the page says which query actually matched, so the person can see why
 * these jobs are on the screen.
 */
const FIELD_SYNONYMS: { match: RegExp; alternatives: string[] }[] = [
  { match: /פיתוח\s+תוכנה|פיתוח\s+תוכנות|תכנות/, alternatives: ['מפתח תוכנה', 'software developer', 'software engineer'] },
  { match: /^הייטק$|היי.?טק/, alternatives: ['software', 'מפתח תוכנה'] },
  { match: /פיננסים|פיננסי|כספים/, alternatives: ['finance', 'חשבונאות', 'accountant', 'financial analyst'] },
  { match: /רו[״"']?ח|חשבונאות|חשבונאי/, alternatives: ['accountant', 'finance', 'חשבונאי'] },
  { match: /משאבי\s+אנוש|משאבי אנוש/, alternatives: ['HR', 'human resources', 'recruiter'] },
  { match: /שיווק/, alternatives: ['marketing', 'מכירות'] },
  { match: /מכירות/, alternatives: ['sales', 'מכירות'] },
  { match: /תפעול|לוגיסטיקה/, alternatives: ['operations', 'תפעול', 'logistics'] },
  { match: /ניהול\s+מוצר/, alternatives: ['product manager', 'מנהל מוצר'] },
  { match: /פיתוח\s+עסקי|מכירות\s+ארגוניות/, alternatives: ['business development', 'sales'] },
];

/**
 * Queries worth trying when the exact text found nothing. Empty when we have no better idea.
 * The role-intent engine already resolves most of these inside the index; these fallbacks
 * stay for field-level wording ("פיתוח תוכנה") that names a field, not a title.
 */
export function roleSearchFallbacks(role: string): string[] {
  const value = role.trim();
  if (!value) return [];
  const out: string[] = [];
  for (const { match, alternatives } of FIELD_SYNONYMS) {
    if (!match.test(value)) continue;
    for (const alternative of alternatives) {
      if (alternative.trim().toLowerCase() !== value.toLowerCase() && !out.includes(alternative)) out.push(alternative);
    }
  }
  return out.slice(0, 4);
}
