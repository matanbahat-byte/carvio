/**
 * Suggestions for the job-title field on the search page, which had none at all.
 *
 * Two rules, both learned from the audit: a suggestion must be a term the index actually holds
 * (otherwise it is a dead end dressed up as help), and the Hebrew interface must suggest the
 * Hebrew words a person would type even though the query that returns results is English.
 *
 * The list is deliberately small. A datalist is filtered natively by the browser as the person
 * types, so it needs plausible starting points, not the whole vocabulary.
 */
export type RoleSuggestion = { term: string; he: string };

export const ROLE_SUGGESTIONS: RoleSuggestion[] = [
  { term: "Software Engineer", he: "מהנדס תוכנה" },
  { term: "Backend Developer", he: "מפתח Backend" },
  { term: "Frontend Developer", he: "מפתח Frontend" },
  { term: "QA", he: "בדיקות תוכנה" },
  { term: "DevOps", he: "DevOps" },
  { term: "Data Analyst", he: "אנליסט נתונים" },
  { term: "Data Scientist", he: "מדען נתונים" },
  { term: "Product Manager", he: "מנהל מוצר" },
  { term: "Project Manager", he: "מנהל פרויקטים" },
  { term: "Customer Success", he: "Customer Success" },
  { term: "Marketing", he: "שיווק" },
  { term: "Sales", he: "מכירות" },
  { term: "Finance", he: "כספים" },
  { term: "HR", he: "משאבי אנוש" },
  { term: "Operations", he: "תפעול" },
  { term: "Student", he: "משרת סטודנט" },
];

/** Values for a datalist: both the searchable term and the Hebrew label, deduped and capped. */
export function roleOptionValues(extra: string[] = [], limit = 80): string[] {
  const out: string[] = [];
  const seen = new Set<string>();
  const push = (value: string) => {
    const trimmed = (value || "").trim();
    const key = trimmed.toLowerCase();
    if (!trimmed || seen.has(key) || out.length >= limit) return;
    seen.add(key);
    out.push(trimmed);
  };
  for (const item of ROLE_SUGGESTIONS) { push(item.term); push(item.he); }
  for (const value of extra) push(value);
  return out;
}

/** The most common job titles in the index, so the field suggests what the inventory really holds. */
export function topIndexTitles(titles: string[], limit = 40): string[] {
  const counts = new Map<string, number>();
  for (const title of titles) {
    const key = (title || "").trim();
    if (!key || key.length > 60) continue;
    counts.set(key, (counts.get(key) || 0) + 1);
  }
  return [...counts.entries()]
    .filter(([, count]) => count > 1)
    .sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0]))
    .slice(0, limit)
    .map(([title]) => title);
}
