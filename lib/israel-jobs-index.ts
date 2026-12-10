// Own index of open jobs in Israel, built from employer-published public boards (see israel-job-registry.ts).
// Pure functions only: the data is passed in, so tests and the builder script need no network or JSON import.
import { linkedInRoleTerms, suggestedRoleAlternatives } from './job-search.ts';

export type IndexedJob = { id: string; title: string; company: string; location: string; url: string; provider: 'greenhouse' | 'lever' | 'comeet' | 'ashby' | 'workday'; postedAt: string | null; firstSeenAt?: string | null };
export type IsraelJobsIndex = { generatedAt: string; boardCount: number; companyCount: number; jobs: IndexedJob[]; previousGeneratedAt?: string | null; newSincePrevious?: number; closedSincePrevious?: number };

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

const CITY_GROUPS = [['tel aviv', 'tel aviv yafo', 'tel aviv yaffo', 'תל אביב', 'תל אביב יפו'], ['jerusalem', 'ירושלים'], ['haifa', 'חיפה'], ['herzliya', 'hertzliya', 'hertzelia', 'הרצליה'], ['ramat gan', 'רמת גן'], ['petah tikva', 'petach tikva', 'פתח תקווה'], ['netanya', 'נתניה'], ['beer sheva', 'beersheba', 'be er sheva', 'באר שבע'], ['raanana', 'ra anana', 'רעננה'], ['rishon lezion', 'rishon leziyon', 'ראשון לציון'], ['rehovot', 'רחובות'], ['kfar saba', 'כפר סבא']];
const STOP = new Set(['manager', 'senior', 'junior', 'lead', 'head', 'director', 'of', 'the', 'and', 'for', 'in', 'a', 'an', 'team', 'מנהל', 'מנהלת']);

export type IndexSince = '24h' | '7d';
export type IndexCriteria = { role: string; city?: string; limit?: number; since?: IndexSince; now?: number; exact?: boolean };
const SINCE_MS: Record<IndexSince, number> = { '24h': 24 * 3600e3, '7d': 7 * 24 * 3600e3 };
// Freshness date: the employer's own posting date when the board has one, otherwise the first time our index saw the job.
export const jobFreshAt = (job: IndexedJob): number => Date.parse(job.postedAt || job.firstSeenAt || '') || 0;
export type IndexMatch = IndexedJob & { tier: 1 | 2 };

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
// Compile role and city once per request, rather than expanding and normalizing
// the same terms for each listing. Keep the space-padded token boundary rules.
const padded = (value: string) => ` ${norm(value)} `;
const uniqueNonEmpty = (terms: string[]) => [...new Set(terms.filter(Boolean))];
function compileRole(role: string) {
  const terms = uniqueNonEmpty([...linkedInRoleTerms(role), ...suggestedRoleAlternatives(role), role].map(norm));
  const direct = uniqueNonEmpty([...familyTerms(role).map(norm), ...terms]).map(term => ` ${term} `);
  const similar = terms.map(term => term.split(' ').filter(word => word.length > 2 && !STOP.has(word)).map(word => ` ${word} `)).filter(words => words.length);
  return (title: string): 1 | 2 | null => {
    const text = padded(title);
    if (direct.some(term => text.includes(term))) return 1;
    return similar.some(words => words.every(word => text.includes(word))) ? 2 : null;
  };
}
function compileCity(city: string) {
  const normalized = norm(city);
  const group = CITY_GROUPS.find(aliases => aliases.some(alias => norm(alias) === normalized)) || [city];
  const terms = uniqueNonEmpty(group.map(norm)).map(term => ` ${term} `);
  return (location: string) => {
    const text = padded(location);
    return terms.some(term => text.includes(term));
  };
}

export function searchIsraelJobs(index: IsraelJobsIndex, criteria: IndexCriteria): { total: number; companies: number; jobs: IndexMatch[] } {
  const role = criteria.role.trim();
  if (!role && !criteria.since) return { total: 0, companies: 0, jobs: [] };
  const cutoff = criteria.since ? (criteria.now ?? Date.parse(index.generatedAt)) - SINCE_MS[criteria.since] : 0;
  const matchRole = role ? compileRole(role) : null;
  const city = criteria.city?.trim() ? compileCity(criteria.city) : null;
  const found: IndexMatch[] = [];
  for (const job of index.jobs) {
    if (city && !city(job.location)) continue;
    if (cutoff && jobFreshAt(job) < cutoff) continue;
    const tier = matchRole ? matchRole(job.title) : 1;
    if (tier && !(criteria.exact && tier === 2)) found.push({ ...job, tier });
  }
  found.sort((a, b) => a.tier - b.tier || jobFreshAt(b) - jobFreshAt(a) || a.id.localeCompare(b.id));
  return { total: found.length, companies: new Set(found.map(j => j.company)).size, jobs: found.slice(0, Math.min(criteria.exact ? 5000 : 50, Math.max(1, criteria.limit ?? 12))) };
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
