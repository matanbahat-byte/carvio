/**
 * Some queries are not role titles at all: "משרה ראשונה", "משרות ללא ניסיון", "משרות חלקיות",
 * "משרות היברידיות". They are attributes of a job, and the index matches titles, so they end on a
 * page that says "no matches" — for the exact segment (first job, student, part time) that has the
 * most to gain from the index.
 *
 * This maps those phrasings to title words the index actually holds. The caller keeps only the
 * suggestions that really return jobs, so nothing is invented: a suggestion the inventory cannot
 * back is never shown.
 */
const INTENTS: { match: RegExp; terms: string[] }[] = [
  {
    match: /משרה\s+ראשונה|משרות\s+ראשונות|ללא\s+ניסיון|בלי\s+ניסיון|junior|entry[\s-]?level|first\s+job/i,
    terms: ['junior', 'student', 'intern', 'graduate', 'משרת סטודנט', 'מפתח תוכנה'],
  },
  {
    match: /חלקיות|חלקית|part[\s-]?time/i,
    terms: ['part time', 'partial', 'student', 'משרת סטודנט'],
  },
  {
    match: /היברידיות|היברידי|hybrid/i,
    terms: ['hybrid', 'product manager', 'developer', 'operations'],
  },
  {
    match: /סטודנט|סטודנטית|student/i,
    terms: ['student', 'משרת סטודנט', 'intern'],
  },
];

/** Candidate title words for a query, most specific first, without repeats. */
export function suggestRolesForQuery(query: string): string[] {
  const value = (query || '').trim();
  if (!value) return [];
  const out: string[] = [];
  for (const { match, terms } of INTENTS) {
    if (!match.test(value)) continue;
    for (const term of terms) {
      const key = term.toLowerCase();
      if (key === value.toLowerCase()) continue;
      if (!out.some(item => item.toLowerCase() === key)) out.push(term);
    }
  }
  return out.slice(0, 6);
}
