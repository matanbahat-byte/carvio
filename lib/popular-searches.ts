/**
 * Clickable starting points on the search page, for the visitor who has no query yet.
 *
 * Demand data cannot drive this yet: of 41 searches in the last 30 days only 13 carry a role key,
 * which is far too thin to call anything "popular". So these are the roles the index actually
 * holds in quantity, checked against the live inventory (each returns well over 90 jobs), and the
 * label is the term that returns them — a chip that leads to "no matches" would be worse than no
 * chip at all.
 *
 * Seven is deliberate: eight wrapped to a second row on a 1280px desktop and left a single chip
 * alone there, which reads as a mistake. A shorter list that sits on one row looks intentional.
 */
export type QuickSearch = { term: string; he: string; en: string };

export const QUICK_SEARCHES: QuickSearch[] = [
  { term: "Software Engineer", he: "מהנדס תוכנה", en: "Software Engineer" },
  { term: "QA", he: "בדיקות תוכנה", en: "QA" },
  { term: "Product Manager", he: "מנהל מוצר", en: "Product Manager" },
  { term: "Data Analyst", he: "אנליסט נתונים", en: "Data Analyst" },
  { term: "Project Manager", he: "מנהל פרויקטים", en: "Project Manager" },
  { term: "Customer Success", he: "Customer Success", en: "Customer Success" },
  { term: "Marketing", he: "שיווק", en: "Marketing" },
];
