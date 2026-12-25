// Own index of open jobs in Israel, built from employer-published public boards (see israel-job-registry.ts).
// Pure functions only: the data is passed in, so tests and the builder script need no network or JSON import.
import { countEmployers } from './public-job-inventory.ts';
import { linkedInRoleTerms, suggestedRoleAlternatives } from './job-search.ts';

export type IndexedJob = { id: string; title: string; company: string; location: string; url: string; provider: 'greenhouse' | 'lever' | 'comeet' | 'ashby' | 'workday' | 'smart' | 'amazon' | 'eightfold' | 'workable'; postedAt: string | null; firstSeenAt?: string | null };
export type IsraelJobsIndex = { generatedAt: string; boardCount: number; companyCount: number; jobs: IndexedJob[]; previousGeneratedAt?: string | null; newSincePrevious?: number; closedSincePrevious?: number };

// Board-level display hold until reuse is documented. Match exact provider and board tokens.
export function isHeldIsraelJob(id: string): boolean {
  return id.startsWith('ashby:brandlight:') || id.startsWith('greenhouse:khealthcareers:');
}

const norm = (s: string) => s.normalize('NFKC').toLowerCase().replace(/[־–—-]/g, ' ').replace(/[^\p{L}\p{N}&]+/gu, ' ').trim();
const has = (text: string, term: string) => !!norm(term) && (` ${norm(text)} `).includes(` ${norm(term)} `);

// Normalize known job-title nouns, not arbitrary suffixes: e.g. "operations",
// "analytics", and "Sales" are meaningful words, not mechanical singulars.
const PLURAL_ROLE_WORDS = new Map<string, string>([
  ...['analyst', 'engineer', 'developer', 'designer', 'manager', 'director', 'scientist', 'researcher', 'student', 'recruiter', 'consultant', 'specialist', 'coordinator', 'architect', 'tester', 'accountant', 'bookkeeper', 'counsel', 'attorney', 'lawyer', 'partner', 'writer', 'technician'].map(word => [`${word}s`, word] as const),
  ['אנליסטים', 'אנליסט'], ['אנליסטי', 'אנליסט'], ['אנליסטיות', 'אנליסטית'],
  ['מפתחים', 'מפתח'], ['מפתחי', 'מפתח'], ['מפתחות', 'מפתחת'],
  ['מהנדסים', 'מהנדס'], ['מהנדסי', 'מהנדס'], ['מהנדסות', 'מהנדסת'],
  ['מנהלים', 'מנהל'], ['מנהלי', 'מנהל'], ['מנהלות', 'מנהלת'],
  ['חוקרים', 'חוקר'], ['חוקרי', 'חוקר'], ['חוקרות', 'חוקרת'],
  ['מדענים', 'מדען'], ['מדעני', 'מדען'], ['מדעניות', 'מדענית'],
  ['סטודנטים', 'סטודנט'], ['סטודנטיות', 'סטודנטית'],
  ['בודקים', 'בודק'], ['בודקי', 'בודק'], ['בודקות', 'בודקת'],
  ['מעצבים', 'מעצב'], ['מעצבי', 'מעצב'], ['מעצבות', 'מעצבת'],
]);
const normalizedRoleWords = (clean: string) => clean.split(' ').map(word => PLURAL_ROLE_WORDS.get(word) ?? word).join(' ');
// These punctuation marks carry job-title meaning. Keep each technical term
// whole and do not confuse an ordinary token or a domain name with it.
const roleTokens = (value: string) => value.normalize('NFKC').toLowerCase()
  .replace(/[\u0591-\u05bd\u05bf-\u05c7]/g, '')
  .match(/(?<![\p{L}\p{N}])(?:c\+\+|c#|\.net|node\.js)(?![\p{L}\p{N}+#])|[\p{L}\p{N}]+|&/gu)?.join(' ') ?? '';
const rolePhrase = (value: string) => normalizedRoleWords(roleTokens(value));

// Bounded, bidirectional equivalents for the public index only. Adjacent
// roles remain distinct; these aliases are not applied to provider URLs or Radar.
const EXACT_ROLE_GROUPS = [
  ['data analyst', 'אנליסט נתונים', 'אנליסטית נתונים'],
  ['product manager', 'מנהל מוצר', 'מנהלת מוצר'],
  ['data scientist', 'מדען נתונים', 'מדענית נתונים'],
  ['software developer', 'מפתח תוכנה', 'מפתחת תוכנה'],
  ['software engineer', 'מהנדס תוכנה', 'מהנדסת תוכנה'],
  ['hr business partner', 'hrbp', 'human resources business partner', 'people business partner', 'people partner', 'business partner hr', 'שותף עסקי', 'שותפה עסקית'],
];
const HRBP_GROUP = EXACT_ROLE_GROUPS[5];
const TECHNICAL_ROLE_TOKENS = new Set(['c', 'c++', 'c#', '.net', 'node.js']);
const DATA_SCIENTIST_ADJACENT = ['applied scientist', 'research scientist', 'machine learning scientist', 'ml scientist'];
const HRBP_ADJACENT = ['hr generalist', 'hr manager', 'hr operations', 'people operations', 'talent acquisition', 'recruiter'];

const ISRAEL_CITIES = ['tel aviv', 'tel aviv yafo', 'tel aviv yaffo', 'herzliya', 'hertzelia', 'hertzliya', 'ramat gan', 'petah tikva', 'petach tikva', 'raanana', 'ra anana', 'netanya', 'kfar saba', 'hod hasharon', 'rehovot', 'yokneam', 'yokneam illit', 'beer sheva', 'be er sheva', 'beersheba', 'haifa', 'jerusalem', 'modiin', 'rosh haayin', 'rosh ha ayin', 'givatayim', 'holon', 'bat yam', 'ramat hasharon', 'caesarea', 'kiryat ono', 'or yehuda', 'nes ziona', 'rishon lezion', 'rishon leziyon', 'ashdod', 'karmiel', 'nazareth', 'eilat', 'tiberias', 'airport city', 'bnei brak', 'lod', 'kiryat gat', 'omer', 'migdal haemek', 'ashkelon', 'hadera', 'tirat carmel'];
const FOREIGN = ['germany', 'united states', 'usa', 'uk', 'united kingdom', 'england', 'france', 'spain', 'portugal', 'netherlands', 'poland', 'ukraine', 'india', 'china', 'japan', 'brazil', 'australia', 'canada', 'singapore', 'korea', 'italy', 'austria', 'switzerland', 'ireland', 'lithuania', 'estonia', 'czech', 'romania', 'bulgaria', 'greece', 'turkey', 'cyprus', 'united arab emirates', 'dubai', 'hong kong', 'mexico', 'argentina', 'chile', 'colombia', 'new york', 'london', 'california'];

// A location counts as Israel only on explicit evidence: "Israel" itself or an Israel-only city
// with no foreign marker ("Tel Aviv, Germany" fails). Remote-only labels do not count.
export function isIsraelLocation(location: string): boolean {
  if (!location.trim()) return false;
  if (has(location, 'israel') || has(location, 'ישראל')) return true;
  if (FOREIGN.some(m => has(location, m))) return false;
  return ISRAEL_CITIES.some(c => has(location, c)) || /תל אביב|ירושלים|חיפה|הרצליה|רמת גן|פתח תקווה|נתניה|באר שבע|רעננה|כפר סבא|רחובות/.test(location);
}

const CITY_GROUPS = [['tel aviv', 'tel aviv yafo', 'tel aviv yaffo', 'tlv', 'תל אביב', 'תל אביב יפו'], ['jerusalem', 'ירושלים'], ['haifa', 'חיפה'], ['herzliya', 'hertzliya', 'hertzelia', 'הרצליה'], ['ramat gan', 'רמת גן'], ['petah tikva', 'petach tikva', 'פתח תקווה'], ['netanya', 'נתניה'], ['beer sheva', 'beersheba', 'be er sheva', 'באר שבע'], ['raanana', 'ra anana', 'רעננה'], ['rishon lezion', 'rishon leziyon', 'ראשון לציון'], ['rehovot', 'רחובות'], ['kfar saba', 'כפר סבא']];
const STOP = new Set(['manager', 'senior', 'junior', 'lead', 'head', 'director', 'of', 'the', 'and', 'for', 'in', 'a', 'an', 'team', 'מנהל', 'מנהלת']);

export type IndexSince = '24h' | '7d';
export type IndexCriteria = { role: string; city?: string; limit?: number; since?: IndexSince; now?: number; exact?: boolean };
const SINCE_MS: Record<IndexSince, number> = { '24h': 24 * 3600e3, '7d': 7 * 24 * 3600e3 };
// Freshness date: the employer's own posting date when the board has one, otherwise the first time our index saw the job.
export const jobFreshAt = (job: IndexedJob): number => Date.parse(job.postedAt || job.firstSeenAt || '') || 0;
export type IndexMatch = IndexedJob & { tier: 1 | 2; direct: boolean };

// Hebrew and English legal-family role names, local to this index (Job Radar's own search is untouched).
const LEGAL_FAMILIES: { match: string[]; terms: string[] }[] = [
  { match: ['יועץ משפטי', 'יועצת משפטית', 'יועמש', 'עורך דין', 'עורכת דין', 'עו ד', 'legal counsel', 'in house counsel', 'general counsel', 'corporate counsel', 'attorney', 'lawyer', 'legal advisor', 'legal adviser'], terms: ['legal counsel', 'counsel', 'attorney', 'lawyer', 'legal', 'general counsel', 'paralegal'] },
  { match: ['ציות', 'אכיפה פנימית', 'compliance', 'regulatory', 'רגולציה', 'רגולטורי'], terms: ['compliance', 'regulatory', 'regulation', 'aml', 'kyc'] },
  { match: ['פרטיות', 'privacy', 'data protection', 'dpo', 'הגנת הפרטיות'], terms: ['privacy', 'data protection', 'dpo'] },
  { match: ['vision researcher', 'computer vision', 'cognition researcher', 'cognitive researcher', 'cognitive scientist', 'חוקר ראייה', 'חוקרת ראייה', 'ראייה ממוחשבת', 'חוקר קוגניציה', 'חוקרת קוגניציה', 'perception researcher', 'ai researcher', 'research scientist', 'applied scientist'], terms: ['computer vision', 'vision', 'perception', 'cognitive', 'cognition', 'research scientist', 'applied scientist', 'ai researcher', 'deep learning', 'machine learning researcher', 'algorithm researcher', 'algorithms researcher', 'slam'] },
  { match: ['data science', 'data scientist', 'מדען נתונים', 'מדעני נתונים', 'מדענית נתונים', 'מדע הנתונים'], terms: ['data scientist', 'data science', 'applied scientist', 'research scientist', 'machine learning scientist', 'ml scientist'] },
  { match: ['hrbp', 'hr business partner', 'people partner', 'שותף עסקי', 'שותפה עסקית', 'משאבי אנוש', 'hr generalist', 'hr manager'], terms: ['hrbp', 'hr business partner', 'people partner', 'people business partner', 'business partner hr', 'hr generalist', 'hr manager', 'people operations', 'talent acquisition & people'] },
  { match: ['חוזים', 'contracts', 'contract manager', 'contract specialist', 'contracts manager'], terms: ['contracts', 'contract manager', 'commercial counsel', 'legal'] },
];
function familyTerms(normalizedRole: string): string[] {
  const out: string[] = [];
  for (const f of LEGAL_FAMILIES) if (f.match.some(m => (` ${normalizedRole} `).includes(` ${rolePhrase(m)} `))) out.push(...f.terms);
  return out;
}
// Only standalone student queries expand to the Student title token in this public index.
// Keep domain-specific searches (e.g. software student) and external provider URLs unchanged.
const HEBREW_STUDENT_QUERIES = new Set(['סטודנט', 'סטודנטית', 'משרת סטודנט', 'משרת סטודנטית']);
const LOGISTICS_ROLES = ['logistics manager', 'מנהל לוגיסטיקה', 'מנהלת לוגיסטיקה'];
const LOGISTICS_RELATED = ['head of supply chain', 'director of supply chain', 'supply chain manager', 'logistics specialist', 'logistics & shipping coordinator', 'logistics shipping coordinator'];
const CYBER_ROLES = ['cyber security', 'cybersecurity', 'סייבר', 'אבטחת סייבר'];
type RoleMatch = { tier: 1 | 2; direct: boolean } | null;
function buildRoleMatcher(role: string): (title: string) => RoleMatch {
  const cleanRole = roleTokens(role);
  const normalizedRole = normalizedRoleWords(cleanRole);
  const equivalents = EXACT_ROLE_GROUPS.find(group => group.includes(normalizedRole));
  const lookupRole = equivalents?.[0] ?? normalizedRole;
  const logistics = LOGISTICS_ROLES.includes(normalizedRole);
  const cyber = CYBER_ROLES.includes(normalizedRole);
  const softwareQa = normalizedRole === 'software qa engineer';
  const operations = ['operations manager', 'מנהל תפעול', 'מנהלת תפעול'].includes(normalizedRole);
  const studentTerms = HEBREW_STUDENT_QUERIES.has(normalizedRole) ? ['Student'] : [];
  const directTerms = [...new Set([...linkedInRoleTerms(lookupRole), ...(equivalents ? [] : linkedInRoleTerms(role)), lookupRole, ...(equivalents ?? []), ...studentTerms].map(rolePhrase))];
  const relatedTerms = [...suggestedRoleAlternatives(lookupRole), ...(equivalents === HRBP_GROUP ? HRBP_ADJACENT : []), ...(equivalents?.[0] === 'data scientist' ? DATA_SCIENTIST_ADJACENT : [])].map(rolePhrase);
  const family = equivalents ? [] : familyTerms(lookupRole).map(rolePhrase);
  // Similar: every significant word of some term appears in the title, in any order.
  const sets = [...directTerms, ...relatedTerms].map(t => t.split(' ').filter(w => TECHNICAL_ROLE_TOKENS.has(w) || (w.length > 2 && !STOP.has(w)))).filter(w => w.length > 0);
  return (title: string) => {
    const normalizedTitle = rolePhrase(title);
    const padded = ` ${normalizedTitle} `;
    const hasTitle = (term: string) => !!term && padded.includes(` ${term} `);
    // Nearby work remains related, and never overrides the requested city.
    if (softwareQa) {
      if (!hasTitle('qa engineer') || ['hardware', 'firmware', 'semiconductor', 'asic', 'fpga'].some(hasTitle)) return null;
      return { tier: 1, direct: ['software', 'full stack', 'web', 'mobile', 'test frameworks'].some(hasTitle) };
    }
    if (logistics) {
      if (LOGISTICS_ROLES.some(hasTitle)) return { tier: 1, direct: true };
      if (LOGISTICS_RELATED.some(hasTitle)) return { tier: 1, direct: false };
      return null;
    }
    if (cyber) {
      if (CYBER_ROLES.some(hasTitle)) return { tier: 1, direct: true };
      if (hasTitle('system administrator') && hasTitle('security') && (hasTitle('cloud') || hasTitle('it'))) return { tier: 1, direct: false };
      return null;
    }
    // Specialized People, Sales and Marketing Operations Managers stay related.
    if (operations) {
      if (/^(?:(?:senior|junior) )?operations manager(?: |$)/.test(normalizedTitle) || /^(?:מנהל|מנהלת) תפעול(?: |$)/.test(normalizedTitle)) return { tier: 1, direct: true };
      if (hasTitle('operations manager') || hasTitle('מנהל תפעול') || hasTitle('מנהלת תפעול')) return { tier: 1, direct: false };
      return null;
    }
    if (family.some(hasTitle) || directTerms.some(hasTitle)) return { tier: 1, direct: true };
    if (relatedTerms.some(hasTitle)) return { tier: 1, direct: false };
    return sets.some(words => words.every(hasTitle)) ? { tier: 2, direct: false } : null;
  };
}
function cityOk(location: string, city: string) {
  if (!city.trim()) return true;
  const group = CITY_GROUPS.find(g => g.some(c => norm(c) === norm(city))) || [city];
  return group.some(c => has(location, c));
}

export function searchIsraelJobs(index: IsraelJobsIndex, criteria: IndexCriteria): { total: number; companies: number; directTotal: number; jobs: IndexMatch[] } {
  const role = criteria.role.trim();
  if (!role && !criteria.since) return { total: 0, companies: 0, directTotal: 0, jobs: [] };
  const matchRole = role ? buildRoleMatcher(role) : null;
  const cutoff = criteria.since ? (criteria.now ?? Date.parse(index.generatedAt)) - SINCE_MS[criteria.since] : 0;
  const found: IndexMatch[] = [];
  for (const job of index.jobs) {
    if (!cityOk(job.location, criteria.city || '')) continue;
    if (cutoff && jobFreshAt(job) < cutoff) continue;
    const match = matchRole ? matchRole(job.title) : { tier: 1 as const, direct: true };
    if (match && !(criteria.exact && match.tier === 2)) found.push({ ...job, tier: match.tier, direct: match.direct });
  }
  found.sort((a, b) => a.tier - b.tier || Number(!a.direct) - Number(!b.direct) || jobFreshAt(b) - jobFreshAt(a) || a.id.localeCompare(b.id));
  return { total: found.length, companies: countEmployers(found), directTotal: found.filter(j => j.direct).length, jobs: found.slice(0, Math.min(criteria.exact ? 5000 : 50, Math.max(1, criteria.limit ?? 12))) };
}

// Jobs at followed companies. `lastVisit` marks jobs that appeared after the user last looked (posting date, else first-seen).
export function jobsForCompanies(index: IsraelJobsIndex, companies: string[], lastVisit?: string | null, limit = 60): { jobs: (IndexedJob & { isNew: boolean })[]; byCompany: Record<string, number> } {
  const wanted = new Set(companies.map(c => norm(c)).filter(Boolean));
  const since = Date.parse(lastVisit || '') || 0;
  const byCompany: Record<string, number> = {};
  const jobs: (IndexedJob & { isNew: boolean })[] = [];
  for (const job of index.jobs) {
    if (!wanted.has(norm(job.company))) continue;
    byCompany[job.company] = (byCompany[job.company] || 0) + 1;
    jobs.push({ ...job, isNew: since > 0 && jobFreshAt(job) > since });
  }
  jobs.sort((a, b) => Number(b.isNew) - Number(a.isNew) || jobFreshAt(b) - jobFreshAt(a) || a.id.localeCompare(b.id));
  return { jobs: jobs.slice(0, limit), byCompany };
}
