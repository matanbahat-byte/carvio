// Own index of open jobs in Israel, built from employer-published public boards (see israel-job-registry.ts).
// Pure functions only: the data is passed in, so tests and the builder script need no network or JSON import.
import { countEmployers } from './public-job-inventory.ts';
import { linkedInRoleTerms, suggestedRoleAlternatives } from './job-search.ts';

export type IndexedJob = { id: string; title: string; company: string; location: string; url: string; provider: 'greenhouse' | 'lever' | 'comeet' | 'ashby' | 'workday' | 'smart' | 'amazon' | 'eightfold' | 'workable'; postedAt: string | null; firstSeenAt?: string | null; verifiedAt?: string | null };
export type IsraelJobsIndex = { generatedAt: string; boardCount: number; companyCount: number; jobs: IndexedJob[]; previousGeneratedAt?: string | null; newSincePrevious?: number; closedSincePrevious?: number };

// Board-level display hold until reuse is documented. Match exact provider and board tokens.
export function isHeldIsraelJob(id: string): boolean {
  return id.startsWith('ashby:brandlight:') || id.startsWith('greenhouse:khealthcareers:');
}

const norm = (s: string) => s.normalize('NFKC').toLowerCase().replace(/[־–—-]/g, ' ').replace(/[^\p{L}\p{N}&]+/gu, ' ').trim();
const has = (text: string, term: string) => !!norm(term) && (` ${norm(text)} `).includes(` ${norm(term)} `);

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
export type IndexCriteria = { role: string; city?: string; limit?: number; since?: IndexSince; now?: number; exact?: boolean; commaSeparatedRoles?: boolean; offset?: number };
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
function familyTerms(role: string): string[] {
  const out: string[] = [];
  for (const f of LEGAL_FAMILIES) if (f.match.some(m => has(role, m) || norm(role) === norm(m))) out.push(...f.terms);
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
  const normalizedRole = norm(role);
  const logistics = LOGISTICS_ROLES.includes(normalizedRole);
  const cyber = CYBER_ROLES.includes(normalizedRole);
  const operations = ['operations manager', 'מנהל תפעול', 'מנהלת תפעול'].includes(normalizedRole);
  const studentTerms = HEBREW_STUDENT_QUERIES.has(normalizedRole) ? ['Student'] : [];
  const direct = [...new Set([...linkedInRoleTerms(role), role, ...studentTerms].map(norm).filter(Boolean))];
  const family = familyTerms(role).map(norm).filter(Boolean);
  const related = suggestedRoleAlternatives(role).map(norm).filter(Boolean);
  const sets = [...direct, ...related].map(term => term.split(' ').filter(word => word.length > 2 && !STOP.has(word))).filter(words => words.length > 0);
  return title => {
    const normalizedTitle = norm(title);
    const padded = ` ${normalizedTitle} `;
    const hasTitle = (term: string) => padded.includes(` ${term} `);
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
    // Specialized roles (e.g. Sales Operations Manager) are related, not exact.
    if (operations) {
      if (/^(?:(?:senior|junior) )?operations manager(?: |$)/.test(normalizedTitle) || /^(?:מנהל|מנהלת) תפעול(?: |$)/.test(normalizedTitle)) return { tier: 1, direct: true };
      if (['operations manager', 'מנהל תפעול', 'מנהלת תפעול'].some(hasTitle)) return { tier: 1, direct: false };
      return null;
    }
    if (family.some(hasTitle) || direct.some(hasTitle)) return { tier: 1, direct: true };
    if (related.some(hasTitle)) return { tier: 1, direct: false };
    return sets.some(words => words.every(hasTitle)) ? { tier: 2, direct: false } : null;
  };
}
export function searchIsraelJobs(index: IsraelJobsIndex, criteria: IndexCriteria): { total: number; companies: number; directTotal: number; jobs: IndexMatch[] } {
  const role = criteria.role.trim();
  const roles = criteria.commaSeparatedRoles ? [...new Set(role.split(/[,，]/u).map(part => part.trim()).filter(part => norm(part)))] : role ? [role] : [];
  if (!roles.length && (role || !criteria.since)) return { total: 0, companies: 0, directTotal: 0, jobs: [] };
  const matchRoles = roles.map(buildRoleMatcher);
  const cutoff = criteria.since ? (criteria.now ?? Date.parse(index.generatedAt)) - SINCE_MS[criteria.since] : 0;
  const city = criteria.city?.trim() || '';
  const cityTerms = city ? (CITY_GROUPS.find(group => group.some(alias => norm(alias) === norm(city))) || [city]).map(norm).filter(Boolean) : [];
  const found: IndexMatch[] = [];
  for (const job of index.jobs) {
    if (city && !cityTerms.some(term => ` ${norm(job.location)} `.includes(` ${term} `))) continue;
    if (cutoff && jobFreshAt(job) < cutoff) continue;
    let match: RoleMatch = matchRoles.length ? null : { tier: 1, direct: true };
    for (const matchRole of matchRoles) {
      const candidate = matchRole(job.title);
      if (candidate && (!match || candidate.tier < match.tier || (candidate.tier === match.tier && candidate.direct))) match = candidate;
      if (match?.tier === 1 && match.direct) break;
    }
    if (match && !(criteria.exact && match.tier === 2)) found.push({ ...job, tier: match.tier, direct: match.direct });
  }
  found.sort((a, b) => a.tier - b.tier || Number(!a.direct) - Number(!b.direct) || jobFreshAt(b) - jobFreshAt(a) || a.id.localeCompare(b.id));
  const limit = Math.min(criteria.exact ? 5000 : 50, Math.max(1, criteria.limit ?? 12));
  const lastPageOffset = Math.floor(Math.max(0, found.length - 1) / limit) * limit;
  const offset = Math.min(lastPageOffset, Math.max(0, criteria.offset ?? 0));
  return { total: found.length, companies: countEmployers(found), directTotal: found.filter(j => j.direct).length, jobs: found.slice(offset, offset + limit) };
}

// The public preview and directory use the same ranking, filters and full totals.
export function searchPublicIsraelJobs(index: IsraelJobsIndex, criteria: Omit<IndexCriteria, 'exact' | 'commaSeparatedRoles'>) {
  return searchIsraelJobs(index, { ...criteria, commaSeparatedRoles: true });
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
