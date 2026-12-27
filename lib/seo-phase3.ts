import { employerKey } from './public-job-inventory.ts';
import { searchIsraelJobs, isIsraelLocation, isHeldIsraelJob, type IsraelJobsIndex } from './israel-jobs-index.ts';
import { PILOT_COPY, snapshotBoardKey, type PilotCopy, type SeoLanguage } from './israel-jobs-seo.ts';

export const PHASE3_ROLES = {
  'product-designer': 'Product Designer',
  'hr-business-partner': 'HRBP',
  'devops-engineer': 'DevOps Engineer',
  sales: 'Sales',
  'product-manager': 'Product Manager',
} as const;
export type Phase3Slug = keyof typeof PHASE3_ROLES;
export const PHASE3_FOLLOWUP_ROLES = { 'customer-success': 'Customer Success', 'data-analyst': 'Data Analyst' } as const;
export type Phase3FollowupSlug = keyof typeof PHASE3_FOLLOWUP_ROLES;
export type Phase3InventorySlug = Phase3Slug | Phase3FollowupSlug;
export const isPhase3Slug = (slug: string): slug is Phase3Slug => Object.hasOwn(PHASE3_ROLES, slug);
export const isPhase3FollowupSlug = (slug: string): slug is Phase3FollowupSlug => Object.hasOwn(PHASE3_FOLLOWUP_ROLES, slug);
const roleSet = new Set<string>(Object.values(PHASE3_ROLES));

export function phase3FollowupTip(slug: Phase3FollowupSlug, language: SeoLanguage) {
  if (slug === 'customer-success') return language === 'he'
    ? 'לתפקידי הטמעה, חפשו במודעה מי אחראי מהרגע שהלקוח חותם ועד לשימוש בפועל. לתיק לקוחות קיים, בדקו כמה חשבונות מנהלים ואילו החלטות נשארות אצל צוות המכירות.'
    : 'For implementation roles, see who owns the handoff from signed contract to first use. For an existing book of business, check the number of accounts and which decisions stay with Sales.';
  return language === 'he'
    ? 'בחיפוש ראשון בתחום, אל תסתמכו רק על המילה ג׳וניור. בדקו את דרישת שנות הניסיון, מי בודק את השאילתות, והאם המשרה כוללת ליווי בתחילת הדרך.'
    : 'For a first analytics role, do not rely on the word junior alone. Check the experience requirement, who reviews queries and whether the team offers support during onboarding.';
}

export function isPhase3RadarEntry(query: string, country: string, city: string, radar: unknown) {
  return radar === 'profession' && country === 'Israel' && !city && roleSet.has(query);
}

export function phase3SearchHref(slug: Phase3Slug, language: SeoLanguage, radar: boolean) {
  const params = new URLSearchParams({ lang: language, q: PHASE3_ROLES[slug], country: 'Israel', ...(radar ? { radar: 'profession' } : {}) });
  return `/find?${params}${radar ? '#job-radar-search' : ''}`;
}

const editorial: Record<'hr-business-partner' | 'devops-engineer' | 'sales', Record<SeoLanguage, PilotCopy>> = {
  'hr-business-partner': {
    he: { title: 'משרות HRBP בישראל | שותפות עסקית במשאבי אנוש | CARVIO', description: 'מצאו משרות HRBP ו־People Partner בישראל. השוו את תחום האחריות, היחידות שתלוו ומיקום המשרה לפני פתיחת המודעה המקורית.', heading: 'משרות HRBP ו־People Partner בישראל', intro: 'במשרות שותפות עסקית במשאבי אנוש, בדקו אילו יחידות עסקיות תלוו ובאיזה היקף. במודעה חפשו אחריות על ליווי מנהלים, תכנון כוח אדם ושינוי ארגוני, ולא רק ניסיון בגיוס.', question: 'מה ההבדל בין HRBP, HR Generalist וגיוס?', answer: 'HRBP בדרך כלל עובדת עם מנהלי יחידות על סוגיות כוח אדם ושינוי. HR Generalist מטפל לעיתים במגוון תהליכים תפעוליים, וגיוס מתמקד באיוש. המעסיקים לא תמיד משתמשים באותן הגדרות, לכן בדקו את האחריות בפועל.' },
    en: { title: 'HR Business Partner and People Partner Jobs in Israel | CARVIO', description: 'Browse HRBP and People Partner jobs in Israel. Compare business units, work locations and the scope of each role on the employer’s site.', heading: 'HR Business Partner and People Partner jobs in Israel', intro: 'Check which business units you would support and whether the remit is local or regional. Look for manager coaching, workforce planning and change work rather than assuming the role is mainly recruiting.', question: 'How does HRBP differ from recruiting or HR generalist work?', answer: 'An HRBP typically works with business leaders on people and organization decisions. A generalist may cover more operational processes, and recruiting focuses on hiring. Titles vary, so read the actual responsibilities.' },
  },
  'devops-engineer': {
    he: { title: 'משרות DevOps Engineer בישראל | תשתיות וענן | CARVIO', description: 'עיינו במשרות DevOps בישראל לפי מעסיק ומיקום. בדקו אחריות על CI/CD, תשתיות ענן, ניטור וכוננות במודעה המקורית.', heading: 'משרות DevOps בישראל', intro: 'בדקו אם מוקד המשרה הוא תשתיות ענן, צינורות CI/CD או תמיכה בסביבות ייצור. חפשו מי אחראי לכוננות, איזה ענן נמצא בשימוש והאם מצפים לניהול Kubernetes או לפיתוח כלי פלטפורמה.', question: 'האם כל משרת DevOps כוללת כוננות?', answer: 'לא. במודעות שמציינות אחריות על פרודקשן, חפשו רוטציה, שעות וזמני תגובה. אם זה לא נכתב, כדאי לשאול לפני שלב טכני מתקדם.' },
    en: { title: 'DevOps Engineer Jobs in Israel | Cloud and Infrastructure | CARVIO', description: 'Browse DevOps Engineer jobs in Israel by employer and location. Check the listing for cloud platforms, CI/CD, monitoring and on-call duties.', heading: 'DevOps Engineer jobs in Israel', intro: 'Start by separating cloud infrastructure, delivery pipelines and production operations. Look for the on-call setup, the cloud provider and whether you will run Kubernetes or build tools for other engineering teams.', question: 'Does every DevOps job require on-call work?', answer: 'No. If the listing mentions production ownership, check who is on call, when and how incidents are escalated. Ask the employer if the listing leaves this open.' },
  },
  sales: {
    he: { title: 'משרות מכירות בישראל | SDR, ניהול לקוחות ומכירות B2B | CARVIO', description: 'חפשו תפקידי מכירות בישראל במאגר CARVIO. השוו בין יצירת הזדמנויות, סגירת עסקאות וניהול לקוחות ופתחו את מודעת המעסיק.', heading: 'משרות מכירות בישראל', intro: 'בתפקידי מכירות כדאי להבחין בין פנייה ללקוחות חדשים (SDR), סגירת עסקאות וניהול לקוחות קיימים. בדקו למי מוכרים, מה טווח העסקאות, ואם נדרשות שעות עבודה מול שווקים בחו״ל.', question: 'איך מבדילים בין SDR לתפקיד שסוגר עסקאות?', answer: 'חפשו מי אחראי ליצירת פגישות ולעומת זאת מי אחראי למשא ומתן ולחתימה. היעדים, תהליך ההכשרה ומודל התגמול יכולים להיות שונים גם באותה חברה.' },
    en: { title: 'Sales Jobs in Israel | SDR, B2B Sales and Accounts | CARVIO', description: 'Browse sales jobs in Israel. Compare prospecting, closing and account roles, then check responsibilities on the employer’s own listing.', heading: 'Sales jobs in Israel', intro: 'Separate outbound prospecting, closing deals and work with existing accounts. Check the customer segment, typical deal size and whether the role expects hours that overlap with another market.', question: 'How can I distinguish SDR from a closing role?', answer: 'See whether the listing assigns you meeting generation or ownership of negotiation and contracts. Targets, onboarding and pay structures can differ even at the same employer.' },
  },
};
export function phase3Copy(slug: Phase3Slug, language: SeoLanguage) {
  if (slug === 'product-designer' || slug === 'product-manager') return PILOT_COPY[slug]![language];
  return editorial[slug][language];
}

const week = 7 * 86400000;
export const phase3CityLabels = {
  'Tel Aviv': 'תל אביב', Herzliya: 'הרצליה', 'Ramat Gan': 'רמת גן', Haifa: 'חיפה', Jerusalem: 'ירושלים', 'Petah Tikva': 'פתח תקווה', Raanana: 'רעננה', Rehovot: 'רחובות', Netanya: 'נתניה', 'Beer Sheva': 'באר שבע',
} as const;
const cityEntries: { key: keyof typeof phase3CityLabels; pattern: RegExp }[] = [
  { key: 'Tel Aviv', pattern: /\btel[ -]aviv\b|תל אביב/i }, { key: 'Herzliya', pattern: /\bher[t]?z[eil]+ya\b|הרצליה/i }, { key: 'Ramat Gan', pattern: /\bramat[ -]gan\b|רמת גן/i },
  { key: 'Haifa', pattern: /\bhaifa\b|חיפה/i }, { key: 'Jerusalem', pattern: /\bjerusalem\b|ירושלים/i }, { key: 'Petah Tikva', pattern: /\bpet[ae]c?h[ -]tikva\b|פתח תקווה/i },
  { key: 'Raanana', pattern: /\bra[' -]?anana\b|רעננה/i }, { key: 'Rehovot', pattern: /\brehovot\b|רחובות/i }, { key: 'Netanya', pattern: /\bnetanya\b|נתניה/i }, { key: 'Beer Sheva', pattern: /\bbe[ '’-]?er[ -]?sheva\b|באר שבע/i },
];
const buckets = <K extends string>(values: K[]) => [...values.reduce((map, value) => map.set(value, (map.get(value) || 0) + 1), new Map<K, number>())].sort(([a, av], [b, bv]) => bv - av || a.localeCompare(b));
const cleanTitle = (title: string) => title.normalize('NFKC').toLowerCase().replace(/[^\p{L}\p{N}]+/gu, ' ').trim();
export function phase3Inventory(index: IsraelJobsIndex, slug: Phase3InventorySlug) {
  const role = isPhase3Slug(slug) ? PHASE3_ROLES[slug] : PHASE3_FOLLOWUP_ROLES[slug];
  const starts = Date.parse(index.generatedAt), cutoff = starts - week;
  const unavailable = new Set('unavailableBoards' in index && Array.isArray(index.unavailableBoards) ? index.unavailableBoards as string[] : []);
  const seen = new Set<string>(), urls = new Set<string>();
  const jobs = searchIsraelJobs(index, { role, exact: true, limit: index.jobs.length }).jobs.filter(job => {
    if (!job.direct || !isIsraelLocation(job.location) || isHeldIsraelJob(job.id) || unavailable.has(snapshotBoardKey(job.id)) || seen.has(job.id) || urls.has(job.url)) return false;
    if (slug === 'hr-business-partner' && !/\b(?:hrbp|hr business partner|people (?:business )?partner)\b|(?:שותף|שותפת|שותפה) עסקי/u.test(cleanTitle(job.title))) return false;
    seen.add(job.id); urls.add(job.url); return true;
  });
  const within = (iso: string | null | undefined) => { const stamp = Date.parse(iso || ''); return stamp >= cutoff && stamp <= starts; };
  const cityKeys = jobs.flatMap(job => { const matches = cityEntries.filter(({ pattern }) => pattern.test(job.location)); return matches.length === 1 ? [matches[0].key] : []; });
  const levels = jobs.flatMap(job => {
    const t = cleanTitle(job.title);
    if (/\b(?:junior|graduate|entry level|intern|internship)\b/u.test(t)) return ['junior'] as const;
    if (/\b(?:senior|sr|staff|principal|lead|director|head of)\b/u.test(t)) return ['senior'] as const;
    return [];
  });
  const models = jobs.flatMap(job => {
    const t = job.location.toLowerCase();
    const hybrid = /\bhybrid\b|היברידי/.test(t), remote = /\bremote\b|מרחוק/.test(t), onsite = /\bon[ -]?site\b|במשרד/.test(t);
    return Number(hybrid) + Number(remote) + Number(onsite) === 1 ? [hybrid ? 'hybrid' : remote ? 'remote' : 'onsite'] : [];
  });
  const employerNames = new Map<string, string>();
  const employers = jobs.map(job => { const key = employerKey(job.company); if (!employerNames.has(key)) employerNames.set(key, job.company); return key; });
  const companies = buckets(employers).map(([key, count]) => [employerNames.get(key)!, count] as [string, number]);
  return { jobs, total: jobs.length, companies, postedWeek: jobs.filter(j => within(j.postedAt)).length, discoveredWeek: jobs.filter(j => !j.postedAt && within(j.firstSeenAt)).length, cities: buckets(cityKeys), unknownCity: jobs.length - cityKeys.length, levels: buckets(levels), knownLevels: levels.length, models: buckets(models), knownModels: models.length };
}
