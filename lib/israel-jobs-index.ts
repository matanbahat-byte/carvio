// Own index of open jobs in Israel, built from employer-published public boards (see israel-job-registry.ts).
// Pure functions only: the data is passed in, so tests and the builder script need no network or JSON import.
import { linkedInRoleTerms, suggestedRoleAlternatives } from './job-search.ts';

export type IndexedJob = { id: string; title: string; company: string; location: string; url: string; provider: 'greenhouse' | 'lever' | 'comeet' | 'ashby'; postedAt: string | null };
export type IsraelJobsIndex = { generatedAt: string; boardCount: number; companyCount: number; jobs: IndexedJob[] };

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

export type IndexCriteria = { role: string; city?: string; limit?: number };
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
function roleTier(title: string, role: string): 1 | 2 | null {
  const terms = [...linkedInRoleTerms(role), ...suggestedRoleAlternatives(role), role];
  const family = familyTerms(role);
  if (family.some(t => has(title, t))) return 1;
  if (terms.some(t => has(title, t))) return 1;
  // Similar: every significant word of some term appears in the title, in any order.
  const sets = terms.map(t => norm(t).split(' ').filter(w => w.length > 2 && !STOP.has(w))).filter(w => w.length > 0);
  return sets.some(words => words.every(w => has(title, w))) ? 2 : null;
}
function cityOk(location: string, city: string) {
  if (!city.trim()) return true;
  const group = CITY_GROUPS.find(g => g.some(c => norm(c) === norm(city))) || [city];
  return group.some(c => has(location, c));
}

export function searchIsraelJobs(index: IsraelJobsIndex, criteria: IndexCriteria): { total: number; companies: number; jobs: IndexMatch[] } {
  const role = criteria.role.trim();
  if (!role) return { total: 0, companies: 0, jobs: [] };
  const found: IndexMatch[] = [];
  for (const job of index.jobs) {
    if (!cityOk(job.location, criteria.city || '')) continue;
    const tier = roleTier(job.title, role);
    if (tier) found.push({ ...job, tier });
  }
  found.sort((a, b) => a.tier - b.tier || (Date.parse(b.postedAt || '') || 0) - (Date.parse(a.postedAt || '') || 0) || a.id.localeCompare(b.id));
  return { total: found.length, companies: new Set(found.map(j => j.company)).size, jobs: found.slice(0, Math.min(50, Math.max(1, criteria.limit ?? 12))) };
}
