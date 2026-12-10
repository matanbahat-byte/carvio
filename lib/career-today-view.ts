// View-model helpers for the Career Today page (components/career-today.tsx).
// Pure functions so the wording and counts can be unit-tested without a browser.

export type FreshSummary = {
  totalNew: number;   // all jobs first seen since the visitor's last visit
  shown: number;      // how many the page lists (capped)
  moreCount: number;  // totalNew - shown, 0 when everything is listed
  openTotal: number;  // open jobs at followed companies
};

export function summarizeFresh(jobs: { isNew: boolean }[], maxShown = 5): FreshSummary {
  const totalNew = jobs.filter((j) => j.isNew).length;
  const shown = Math.min(totalNew, maxShown);
  return { totalNew, shown, moreCount: totalNew - shown, openTotal: jobs.length };
}

// One context line under the "New at followed companies" heading, e.g.
// "3 new since your last visit (Dec 8) · 41 open at followed companies".
export function freshContextLine(s: FreshSummary, lastVisitIso: string | null, he: boolean): string {
  const visit = formatVisitDate(lastVisitIso, he);
  const newPart = he
    ? `${s.totalNew} משרות חדשות${visit ? ` מאז הביקור האחרון (${visit})` : " מאז הביקור האחרון"}`
    : `${s.totalNew} new since your last visit${visit ? ` (${visit})` : ""}`;
  const openPart = he ? `${s.openTotal} פתוחות בחברות שבמעקב` : `${s.openTotal} open at followed companies`;
  return `${newPart} · ${openPart}`;
}

export function moreLinkText(moreCount: number, he: boolean): string {
  return he ? `ועוד ${moreCount} חדשות בחברות שבמעקב` : `${moreCount} more new at followed companies`;
}

// Only mark the visit when every new job was actually listed. Otherwise a refresh
// (or the Following page) would treat never-shown listings as already seen.
export function shouldMarkVisit(s: FreshSummary): boolean {
  return s.moreCount === 0;
}

function formatVisitDate(iso: string | null, he: boolean): string | null {
  if (!iso) return null;
  const t = Date.parse(iso);
  if (!Number.isFinite(t)) return null;
  try {
    return new Intl.DateTimeFormat(he ? "he-IL" : "en-US", { month: "short", day: "numeric", timeZone: "Asia/Jerusalem" }).format(new Date(t));
  } catch {
    return null;
  }
}
