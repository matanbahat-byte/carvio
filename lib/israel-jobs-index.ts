// Own index of open jobs in Israel, built from employer-published public boards (see israel-job-registry.ts).
// Pure functions only: the data is passed in, so tests and the builder script need no network or JSON import.
import { countEmployers, employerKey } from './public-job-inventory.ts';
import { linkedInRoleTerms, suggestedRoleAlternatives } from './job-search.ts';
import { anchorStems, intentRequiredTokens, matchTitleToIntent, resolveRoleIntent, stemToken, titleView, tokenizeRole, type RoleIntent } from './role-concepts.ts';

export type IndexedJob = { id: string; title: string; company: string; location: string; url: string; provider: 'greenhouse' | 'lever' | 'comeet' | 'ashby' | 'workday' | 'smart' | 'amazon' | 'eightfold' | 'elbit' | 'workable'; postedAt: string | null; firstSeenAt?: string | null; verifiedAt?: string | null };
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
export type IndexMatch = IndexedJob & { tier: 1 | 2; direct: boolean; exact?: boolean; reason?: string | null; strength?: number; fresh?: number };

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
const HEBREW_STUDENT_QUERIES = new Set(['סטודנט', 'סטודנטית', 'סטודנטים', 'סטודנטיות', 'משרת סטודנט', 'משרת סטודנטית', 'משרות סטודנט', 'משרות סטודנטית', 'עבודות סטודנט']);
// Hebrew puts the word for "jobs" in front of the role: "משרות סטודנט" is the ordinary way to
// say "student jobs" and means the same search as "סטודנט". The word carries no role, so it is
// dropped before the role is read. A query that is only a job word is left alone and stays empty.
const HEBREW_JOB_WORDS = new Set(['משרה', 'משרות', 'משרת', 'עבודה', 'עבודות', 'דרוש', 'דרושה', 'דרושים', 'מחפש', 'מחפשת']);
// Work-model words are not roles and the index carries no work-model field, so the only honest
// answer is the listings whose own title says it. Without this a Hebrew work-model search
// ("משרות היברידיות") returned nothing at all.
const WORK_MODEL_QUERIES: Record<string, string> = {
  'היברידי': 'hybrid', 'היברידית': 'hybrid', 'היברידיות': 'hybrid', 'היברידים': 'hybrid', 'היבריד': 'hybrid',
  'חלקי': 'part time', 'חלקית': 'part time', 'חלקיות': 'part time', 'משרה חלקית': 'part time',
  'מהבית': 'remote', 'מרחוק': 'remote', 'רימוט': 'remote', 'רימוטי': 'remote', 'רימוטית': 'remote',
};
/** Drops a leading Hebrew "jobs" word so "משרות סטודנט" searches what "סטודנט" searches. */
export function stripJobWords(role: string): string {
  const words = role.trim().split(/\s+/).filter(Boolean);
  if (words.length < 2) return role.trim();
  const kept = words.filter(word => !HEBREW_JOB_WORDS.has(norm(word)));
  return kept.length && kept.length < words.length ? kept.join(' ') : role.trim();
}
/** The role the engine searches for a query, after the Hebrew job word and work-model mapping. */
export function searchRoleFor(role: string): string {
  const workModel = workModelTerm(role);
  if (workModel) return workModel;
  return stripJobWords(role);
}
/** The work-model term a query names, when the query is about one instead of about a role. */
export function workModelTerm(role: string): string | null {
  const wholePhrase = norm(role.trim());
  if (WORK_MODEL_QUERIES[wholePhrase]) return WORK_MODEL_QUERIES[wholePhrase];
  const stripped = norm(stripJobWords(role));
  return WORK_MODEL_QUERIES[stripped] ?? null;
}
const LOGISTICS_ROLES = ['logistics manager', 'מנהל לוגיסטיקה', 'מנהלת לוגיסטיקה'];
const LOGISTICS_RELATED = ['head of supply chain', 'director of supply chain', 'supply chain manager', 'logistics specialist', 'logistics & shipping coordinator', 'logistics shipping coordinator'];
const CYBER_ROLES = ['cyber security', 'cybersecurity', 'סייבר', 'אבטחת סייבר'];
type RoleMatch = { tier: 1 | 2; direct: boolean; reason: string | null; strength: number } | null;

// Titles are prepared once per index entry and indexed by token, so a search visits only
// the listings that can possibly match instead of the whole pool.
type Pool = { byStem: Map<string, IndexedJob[]>; prepared: number };
const poolCache = new WeakMap<readonly IndexedJob[], Pool>();
function poolFor(jobs: readonly IndexedJob[]): Pool {
  const cached = poolCache.get(jobs);
  if (cached) return cached;
  const byStem = new Map<string, IndexedJob[]>();
  for (const job of jobs) {
    const view = titleView(job.title, job);
    for (const token of new Set(view.tokens)) {
      const stem = token.length > 4 && /(ים|ות)$/.test(token) ? token.slice(0, -2) : token.length > 4 && /[^s]s$/.test(token) ? token.slice(0, -1) : token;
      const list = byStem.get(stem);
      if (list) list.push(job); else byStem.set(stem, [job]);
    }
  }
  const pool = { byStem, prepared: jobs.length };
  poolCache.set(jobs, pool);
  return pool;
}

/**
 * Concept matching first: it knows that Software Developer and Software Engineer are the
 * same job, that מהנדס חשמל is an Electrical Engineer, and that Product Manager is not a
 * Project Manager. Roles no concept covers keep the literal matcher below, so an
 * unfamiliar title still behaves exactly as before.
 */
function buildConceptMatcher(intent: RoleIntent, directOnly = false): (job: IndexedJob) => RoleMatch {
  return job => {
    const match = matchTitleToIntent(intent, job.title, titleView(job.title, job), { strict: directOnly });
    if (match.direct) return { tier: 1, direct: true, reason: null, strength: match.strength };
    if (directOnly) return null;
    if (match.related) {
      const tier = match.vetoTier ?? (match.reason === "adjacent" ? 1 : 2);
      return { tier, direct: false, reason: match.reason, strength: 1 };
    }
    return null;
  };
}

function buildRoleMatcher(role: string): (job: IndexedJob) => RoleMatch {
  const normalizedRole = norm(role);
  const logistics = LOGISTICS_ROLES.includes(normalizedRole);
  const cyber = CYBER_ROLES.includes(normalizedRole);
  const operations = ['operations manager', 'מנהל תפעול', 'מנהלת תפעול'].includes(normalizedRole);
  const studentTerms = HEBREW_STUDENT_QUERIES.has(normalizedRole) ? ['Student'] : [];
  const direct = [...new Set([...linkedInRoleTerms(role), role, ...studentTerms].map(norm).filter(Boolean))];
  const family = familyTerms(role).map(norm).filter(Boolean);
  const related = suggestedRoleAlternatives(role).map(norm).filter(Boolean);
  // A single shared word ("engineer") is not evidence of a related role: it flooded
  // QA searches with 1,524 engineering titles. Two distinctive words are required.
  const sets = [...direct, ...related].map(term => term.split(' ').filter(word => word.length > 2 && !STOP.has(word))).filter(words => words.length > 1);
  return job => {
    const normalizedTitle = norm(job.title);
    const padded = ` ${normalizedTitle} `;
    const hasTitle = (term: string) => padded.includes(` ${term} `);
    if (logistics) {
      if (LOGISTICS_ROLES.some(hasTitle)) return { tier: 1, direct: true, reason: null, strength: 2 };
      if (LOGISTICS_RELATED.some(hasTitle)) return { tier: 1, direct: false, reason: 'adjacent', strength: 1 };
      return null;
    }
    if (cyber) {
      if (CYBER_ROLES.some(hasTitle)) return { tier: 1, direct: true, reason: null, strength: 2 };
      if (hasTitle('system administrator') && hasTitle('security') && (hasTitle('cloud') || hasTitle('it'))) return { tier: 1, direct: false, reason: 'adjacent', strength: 1 };
      return null;
    }
    // Specialized roles (e.g. Sales Operations Manager) are related, not exact.
    if (operations) {
      if (/^(?:(?:senior|junior) )?operations manager(?: |$)/.test(normalizedTitle) || /^(?:מנהל|מנהלת) תפעול(?: |$)/.test(normalizedTitle)) return { tier: 1, direct: true, reason: null, strength: 3 };
      if (['operations manager', 'מנהל תפעול', 'מנהלת תפעול'].some(hasTitle)) return { tier: 1, direct: false, reason: 'word', strength: 1 };
      return null;
    }
    if (family.some(hasTitle) || direct.some(hasTitle)) return { tier: 1, direct: true, reason: null, strength: 2 };
    if (related.some(hasTitle)) return { tier: 1, direct: false, reason: 'adjacent', strength: 1 };
    return sets.some(words => words.every(hasTitle)) ? { tier: 2, direct: false, reason: 'word', strength: 1 } : null;
  };
}

type Matcher = { match: (job: IndexedJob) => RoleMatch; anchors: string[] | null };
function buildMatcher(role: string, exact = false): Matcher {
  // Comma-separated alternatives are only split when the caller opted in; a comma in a
  // single literal role stays literal, as before.
  if (!role.includes(',') && !role.includes('，')) {
    const intent = resolveRoleIntent(role);
    // Profession and SEO pages ask for exact: they list the jobs whose title is that role,
    // so a synonym still counts but an adjacent role does not.
    if (intent.covered) return { match: buildConceptMatcher(intent, exact), anchors: anchorStems(intent) };
  }
  return { match: buildRoleMatcher(role), anchors: null };
}

/** Only titles holding one of the anchor tokens can match; anything else is skipped unread. */
function candidateJobs(jobs: readonly IndexedJob[], matchers: Matcher[]) {
  if (!matchers.length || matchers.some(matcher => matcher.anchors === null)) return jobs;
  const anchors = new Set(matchers.flatMap(matcher => matcher.anchors ?? []));
  if (!anchors.size) return jobs;
  const pool = poolFor(jobs);
  const seen = new Set<IndexedJob>();
  const candidates: IndexedJob[] = [];
  for (const anchor of anchors) {
    for (const job of pool.byStem.get(anchor) ?? []) {
      if (seen.has(job)) continue;
      seen.add(job);
      candidates.push(job);
    }
  }
  return candidates;
}

/**
 * The line between an exact answer and a related one, kept separate from the recall contract.
 * A concept query ("Backend Developer") answers with the whole family it belongs to, and the total
 * has to keep doing that; this only names which of those titles carry the words the person typed.
 * Hebrew titles are written with different words than the query ("בדיקות תוכנה" is "בודק תוכנה" on
 * the job), so there a literal word check would call every Hebrew match related and the concept's
 * own direct match stays the exact line.
 */
function exactTitleCheck(role: string): ((job: IndexMatch) => boolean) | null {
  const query = role.trim();
  if (!query) return null;
  const required = intentRequiredTokens(resolveRoleIntent(query));
  if (!required.length || /[\u0590-\u05FF]/.test(query)) return job => job.direct;
  return job => {
    if (!job.direct) return false;
    const words = new Set(tokenizeRole(job.title).map(stemToken));
    return required.every(token => words.has(token));
  };
}

export function searchIsraelJobs(index: IsraelJobsIndex, criteria: IndexCriteria): { total: number; companies: number; directTotal: number; exactTotal: number; jobs: IndexMatch[] } {
  const role = searchRoleFor(criteria.role);
  const workModel = workModelTerm(criteria.role);
  const roles = criteria.commaSeparatedRoles ? [...new Set(role.split(/[,，]/u).map(part => part.trim()).filter(part => norm(part)))] : role ? [role] : [];
  if (!roles.length && (role || !criteria.since)) return { total: 0, companies: 0, directTotal: 0, exactTotal: 0, jobs: [] };
  const matchRoles = workModel
    ? [{ match: (job: IndexedJob): RoleMatch => (norm(`${job.title} ${job.location}`).includes(workModel) ? { tier: 1, direct: true, reason: null, strength: 2 } : null), anchors: null }]
    : roles.map(role => buildMatcher(role, criteria.exact === true));
  const exactCheck = exactTitleCheck(role);
  const cutoff = criteria.since ? (criteria.now ?? Date.parse(index.generatedAt)) - SINCE_MS[criteria.since] : 0;
  const city = criteria.city?.trim() || '';
  const cityTerms = city ? (CITY_GROUPS.find(group => group.some(alias => norm(alias) === norm(city))) || [city]).map(norm).filter(Boolean) : [];
  const found: IndexMatch[] = [];
  for (const job of candidateJobs(index.jobs, matchRoles)) {
    if (city && !cityTerms.some(term => ` ${norm(job.location)} `.includes(` ${term} `))) continue;
    if (cutoff && jobFreshAt(job) < cutoff) continue;
    let match: RoleMatch = matchRoles.length ? null : { tier: 1, direct: true, reason: null, strength: 3 };
    for (const { match: matchRole } of matchRoles) {
      const candidate = matchRole(job);
      if (candidate && (!match || candidate.tier < match.tier || (candidate.tier === match.tier && (candidate.direct && !match.direct || candidate.direct === match.direct && candidate.strength > match.strength)))) match = candidate;
      if (match?.tier === 1 && match.direct && match.strength >= 3) break;
    }
    if (match && !(criteria.exact && match.tier === 2)) {
      const entry: IndexMatch = { ...job, tier: match.tier, direct: match.direct, reason: match.reason, strength: match.strength, fresh: jobFreshAt(job) };
      entry.exact = exactCheck ? exactCheck(entry) : true;
      found.push(entry);
    }
  }
  // Professional fit first, freshness as the tie-breaker inside the same fit.
  // Parsing every date inside the comparator dominated the slow tail; the value is
  // computed once per listing instead.
  const strengthOf = (job: IndexMatch) => job.strength ?? 1;
  found.sort((a, b) => a.tier - b.tier || Number(!a.direct) - Number(!b.direct) || strengthOf(b) - strengthOf(a) || (b.fresh ?? 0) - (a.fresh ?? 0) || a.id.localeCompare(b.id));
  // The same employer with the same title is one line in a result list: a
  // board and an aggregator both list it, and a person reading ten results reads the
  // repetition as a bug. Directory and profession pages list postings, not searches, so they
  // keep every posting they always had.
  const listing = criteria.exact === true
    ? found
    : found.filter((() => {
        const seen = new Set<string>();
        return (job: IndexMatch) => {
          const key = `${employerKey(job.company)}|${norm(job.title)}`;
          if (seen.has(key)) return false;
          seen.add(key);
          return true;
        };
      })());
  // A title that carries more of the words the person typed is the better answer: "Payroll
  // Accountant" before a generic "Accountant" when the search said payroll. Only the part of
  // the list a reader can reach is re-ordered, so the extra work stops at the first pages.
  const wanted = new Set<string>();
  for (const role of roles) for (const token of resolveRoleIntent(role).tokens) if (token.length > 2) wanted.add(token);
  // A fixed head keeps page N and page N+1 in the same order; an offset-dependent head
  // would re-order the list between pages and repeat rows.
  const headSize = Math.min(listing.length, 400);
  const head = listing.slice(0, headSize);
  if (wanted.size > 1 && head.length > 1) {
    const specificity = new Map<IndexMatch, number>();
    for (const job of head) {
      let hits = 0;
      for (const token of norm(job.title).split(' ')) if (wanted.has(token)) hits += 1;
      specificity.set(job, hits);
    }
    head.sort((a, b) => a.tier - b.tier || Number(!a.direct) - Number(!b.direct) || strengthOf(b) - strengthOf(a) || (specificity.get(b) ?? 0) - (specificity.get(a) ?? 0) || (b.fresh ?? 0) - (a.fresh ?? 0) || a.id.localeCompare(b.id));
  }
  const ranked = [...spreadCompanies(head), ...listing.slice(headSize)];
  const limit = Math.min(criteria.exact ? 5000 : 50, Math.max(1, criteria.limit ?? 12));
  const lastPageOffset = Math.floor(Math.max(0, listing.length - 1) / limit) * limit;
  const offset = Math.min(lastPageOffset, Math.max(0, criteria.offset ?? 0));
  return { total: listing.length, companies: countEmployers(listing), directTotal: listing.filter(j => j.direct).length, exactTotal: listing.filter(j => j.exact).length, jobs: ranked.slice(offset, offset + limit) };
}

/**
 * One employer with thirty open requisitions should not own the first screen: inside the
 * same fit, a third and later listing from the same company moves below the first pass.
 */
function spreadCompanies(jobs: IndexMatch[], perCompany = 2) {
  const seen = new Map<string, number>();
  const first: IndexMatch[] = [];
  const overflow: IndexMatch[] = [];
  for (const job of jobs) {
    const key = `${employerKey(job.company)}|${job.tier}|${job.direct}`;
    const count = seen.get(key) ?? 0;
    seen.set(key, count + 1);
    (count < perCompany ? first : overflow).push(job);
  }
  return overflow.length ? [...first, ...overflow] : jobs;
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
