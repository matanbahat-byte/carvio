// Server-side selection foundation. No requests, scheduler or sender.
import { normalizePublicBoardJobs, type PublicBoard, type PublicJob } from './free-job-sources.ts';
import { linkedInRoleTerms, providerCountry, suggestedRoleAlternatives } from './job-search.ts';

export type RadarPreferences = { role: string; country: string; city: string; seniority: string; workModel?: string; employmentType?: string };
export type RadarSubscription = { enabled: boolean; consentVersion: string; preferences: RadarPreferences };
// Must be loaded from trusted server storage, never accepted from browser input.
export type ApprovedRadarBoard = { board: PublicBoard; permissionReference: string };
export type RadarSnapshot = { board: PublicBoard; fetchedAt: string; payload: unknown };
export type SentRadarJob = { id: string; url: string };
// Owner steering 2026-12-28: when nothing direct matches, send similar roles or nearby areas and mark
// them as close matches, the way the 2026-12-23 Be'er Sheva send did. Never pad to reach a count.
export type SelectedRadarJob = PublicJob & { matchQuality?: 'close' };
// Owner-approved 2026-12-04 (Matan): five public Lever boards, employer-linked postings only. No other sources.
export const APPROVED_RADAR_BOARDS: readonly ApprovedRadarBoard[] = [
  { board: { provider: 'lever', token: 'walkme', company: 'WalkMe' }, permissionReference: 'Owner-approved 2026-12-04: employer-published public Lever board https://jobs.lever.co/walkme; links point to the employer posting' },
  { board: { provider: 'lever', token: 'lendbuzz', company: 'Lendbuzz' }, permissionReference: 'Owner-approved 2026-12-04: employer-published public Lever board https://jobs.lever.co/lendbuzz; links point to the employer posting' },
  { board: { provider: 'lever', token: 'Zadara', company: 'Zadara' }, permissionReference: 'Owner-approved 2026-12-04: employer-published public Lever board https://jobs.lever.co/Zadara; links point to the employer posting' },
  { board: { provider: 'lever', token: 'weloglobal', company: 'Welo Global' }, permissionReference: 'Owner-approved 2026-12-04: employer-published public Lever board https://jobs.lever.co/weloglobal; links point to the employer posting' },
  { board: { provider: 'lever', token: 'airslate', company: 'airSlate' }, permissionReference: 'Owner-approved 2026-12-04: employer-published public Lever board https://jobs.lever.co/airslate; links point to the employer posting' },
  { board: { provider: 'greenhouse', token: 'appsflyer', company: 'AppsFlyer' }, permissionReference: 'Owner-approved 2026-12-09 via owner merge of the Job Radar widening PR (owner instruction 2026-12-09: "each new user gets as similar jobs as possible. 3 jobs"): employer-published public Greenhouse board https://boards.greenhouse.io/appsflyer; links point to the employer posting' },
  { board: { provider: 'greenhouse', token: 'riskified', company: 'Riskified' }, permissionReference: 'Owner-approved 2026-12-09 via owner merge of the Job Radar widening PR (owner instruction 2026-12-09: "each new user gets as similar jobs as possible. 3 jobs"): employer-published public Greenhouse board https://boards.greenhouse.io/riskified; links point to the employer posting' },
  { board: { provider: 'greenhouse', token: 'similarweb', company: 'Similarweb' }, permissionReference: 'Owner-approved 2026-12-09 via owner merge of the Job Radar widening PR (owner instruction 2026-12-09: "each new user gets as similar jobs as possible. 3 jobs"): employer-published public Greenhouse board https://boards.greenhouse.io/similarweb; links point to the employer posting' },
  { board: { provider: 'greenhouse', token: 'taboola', company: 'Taboola' }, permissionReference: 'Owner-approved 2026-12-09 via owner merge of the Job Radar widening PR (owner instruction 2026-12-09: "each new user gets as similar jobs as possible. 3 jobs"): employer-published public Greenhouse board https://boards.greenhouse.io/taboola; links point to the employer posting' },
  { board: { provider: 'greenhouse', token: 'pagayais', company: 'Pagaya' }, permissionReference: 'Owner-approved 2026-12-09 via owner merge of the HRBP boards PR (owner request 2026-12-09: find Israel HRBP openings): employer-published public Greenhouse board https://job-boards.greenhouse.io/pagayais; links point to the employer posting' },
  { board: { provider: 'greenhouse', token: 'jfrog', company: 'JFrog' }, permissionReference: 'Owner-approved 2026-12-09 via owner merge of the HRBP boards PR (owner request 2026-12-09: find Israel HRBP openings): employer-published public Greenhouse board https://boards.greenhouse.io/jfrog; links point to the employer posting' },
  { board: { provider: 'greenhouse', token: 'venncity', company: 'Venn' }, permissionReference: 'Owner-approved 2026-12-09 via owner merge of the People Partner PR (owner instruction 2026-12-09: widen HRBP search with People Partner): employer-published public Greenhouse board https://job-boards.greenhouse.io/venncity; links point to the employer posting' },
  { board: { provider: 'greenhouse', token: 'wolt', company: 'Wolt' }, permissionReference: 'Owner-approved 2026-12-09 via owner merge of the legal-hiring boards PR (owner instruction 2026-12-09: open more sources so every registered user gets jobs): employer-published public Greenhouse board https://job-boards.greenhouse.io/wolt; links point to the employer posting' },
  { board: { provider: 'greenhouse', token: 'wizinc', company: 'Wiz' }, permissionReference: 'Owner-approved 2026-12-09 via owner merge of the legal-hiring boards PR (owner instruction 2026-12-09: open more sources so every registered user gets jobs): employer-published public Greenhouse board https://job-boards.greenhouse.io/wizinc; links point to the employer posting' },
  { board: { provider: 'lever', token: 'd-fendsolutions', company: 'D-Fend Solutions' }, permissionReference: 'Owner-approved 2026-12-09 via owner merge of the legal-hiring boards PR (owner instruction 2026-12-09: open more sources so every registered user gets jobs): employer-published public Lever board https://jobs.lever.co/d-fendsolutions; links point to the employer posting' },
  { board: { provider: 'greenhouse', token: 'catonetworks', company: 'Cato Networks' }, permissionReference: 'Owner-approved 2026-12-09 via owner merge of the legal-hiring boards PR (owner instruction 2026-12-09: open more sources so every registered user gets jobs): employer-published public Greenhouse board https://job-boards.greenhouse.io/catonetworks; links point to the employer posting' },
  { board: { provider: 'greenhouse', token: 'via', company: 'Via' }, permissionReference: 'Owner-approved 2026-12-09 via owner merge of the legal-hiring boards PR (owner instruction 2026-12-09: open more sources so every registered user gets jobs): employer-published public Greenhouse board https://job-boards.greenhouse.io/via; links point to the employer posting' },
  { board: { provider: 'greenhouse', token: 'forter', company: 'Forter' }, permissionReference: 'Owner-approved 2026-12-09 via owner merge of the legal-hiring boards PR (owner instruction 2026-12-09: open more sources so every registered user gets jobs): employer-published public Greenhouse board https://job-boards.greenhouse.io/forter; links point to the employer posting' },
  { board: { provider: 'greenhouse', token: 'transmitsecurity', company: 'Transmit Security' }, permissionReference: 'Owner-approved 2026-12-09 via owner merge of the legal-hiring boards PR (owner instruction 2026-12-09: open more sources so every registered user gets jobs): employer-published public Greenhouse board https://job-boards.greenhouse.io/transmitsecurity; links point to the employer posting' },
  { board: { provider: 'greenhouse', token: 'payoneer', company: 'Payoneer' }, permissionReference: 'Public employer-published recruiting board approved for Job Radar expansion' },
  { board: { provider: 'greenhouse', token: 'eleoshealth', company: 'Eleos Health' }, permissionReference: 'Public employer-published recruiting board approved for Job Radar expansion' },
  { board: { provider: 'lever', token: 'CYE', company: 'CYE' }, permissionReference: 'Public employer-published recruiting board approved for Job Radar expansion' },
  { board: { provider: 'greenhouse', token: 'mixtiles', company: 'Mixtiles' }, permissionReference: 'Public employer-published recruiting board approved for Job Radar expansion' },
  { board: { provider: 'greenhouse', token: 'nice', company: 'NICE' }, permissionReference: 'Public employer-published recruiting board approved for Job Radar expansion' },
  { board: { provider: 'greenhouse', token: 'datarails', company: 'Datarails' }, permissionReference: 'Public employer-published recruiting board approved for Job Radar expansion' },
  { board: { provider: 'greenhouse', token: 'placerlabs', company: 'Placer.ai' }, permissionReference: 'Public employer-published recruiting board approved for Job Radar expansion' },
  { board: { provider: 'greenhouse', token: 'scaleops', company: 'ScaleOps' }, permissionReference: 'Public employer-published recruiting board approved for Job Radar expansion' },
  { board: { provider: 'lever', token: 'controlup', company: 'ControlUp' }, permissionReference: 'Public employer-published recruiting board approved for Job Radar expansion' },
];

// Owner-approved 2026-12-09 (Matan): "each new user gets as similar jobs as possible, 3 jobs".
// Direct matches stay strict: fresh postings, role terms and seniority. When a subscriber has
// fewer than FILL_TARGET direct matches, fill with the closest jobs instead of skipping them:
// same role terms on the same approved boards, seniority ignored, older postings allowed.
// Fill never displaces a direct match and never exceeds the direct cap.
export const RADAR_DIRECT_WINDOW_DAYS = 14;
export const RADAR_FILL_WINDOW_DAYS = 45;
export const RADAR_DEEP_FILL_WINDOW_DAYS = 120;
export const RADAR_FILL_TARGET = 3;
// Last-resort tier (owner steering 2026-12-31): a due subscriber still gets an email that day even when the
// Radar boards hold nothing for their role, because a silent skip costs more than an inexact suggestion.
// The extra jobs come from the published site index, and only from providers the owner has approved for
// email. Owner-approved 2026-12-31 ("Job Radar: when there is no match, complete jobs from Greenhouse and
// Lever, so every subscriber gets an email"): greenhouse and lever. The other index providers stay out
// until they are named, and the email renderer cannot link them yet either.
export const RADAR_EMAIL_FALLBACK_PROVIDERS: readonly string[] = ['greenhouse','lever'];
export const RADAR_LAST_RESORT_TARGET = 2;
let emailFallbackJobs: readonly PublicJob[] = [];
export function configureRadarEmailFallback(jobs: readonly PublicJob[] | null | undefined): void {
  emailFallbackJobs = Array.isArray(jobs) ? jobs : [];
}
export const RADAR_MAX_JOBS = 5;
const RADAR_RELEASE_CANDIDATE_LIMIT = 8;

const normalized = (s: string) => s.normalize('NFKC').toLowerCase().replace(/[־–—-]/g, ' ').replace(/[^\p{L}\p{N}&]+/gu, ' ').trim();
const contains = (text: string, term: string) => (` ${normalized(text)} `).includes(` ${normalized(term)} `);
const boardKey = (b: PublicBoard) => `${b.provider}:${b.token.toLowerCase()}:${b.region || 'global'}`;
// Strip tracking params only: employer-hosted boards carry the posting id in the query
// (e.g. ?gh_jid=...), so removing the whole query would collapse distinct postings into one.
export const radarJobUrlKey = (s: string) => {
  const u = new URL(s);
  for (const key of [...u.searchParams.keys()]) if (/^(utm_|fbclid$|gclid$|mc_cid$|mc_eid$|_hs|ref$|source$|src$)/i.test(key)) u.searchParams.delete(key);
  u.hash = '';
  return u.href.replace(/\/$/, '');
};
const cities = [
  ['תל אביב', 'tel aviv', 'tel aviv yafo', 'tel aviv yaffo'],
  ['ירושלים', 'jerusalem'],
  ['חיפה', 'haifa'],
  ['באר שבע', 'beer sheva', "be'er sheva", 'beersheba', 'be er sheva'],
  ['רמת גן', 'ramat gan'],
  ['הרצליה', 'herzliya', 'hertzelia'],
  ['פתח תקווה', 'petah tikva', 'petach tikva'],
  ['רעננה', 'raanana', 'ra anana'],
  ['נתניה', 'netanya'],
  ['כפר סבא', 'kfar saba'],
  ['ראשון לציון', 'rishon lezion', 'rishon leziyon'],
  ['רחובות', 'rehovot'],
  ['אשדוד', 'ashdod'],
  ['מודיעין', 'modiin', 'modiin maccabim reut'],
  ['הוד השרון', 'hod hasharon'],
  ['רמת השרון', 'ramat hasharon'],
  ['גבעתיים', 'givatayim'],
  ['חולון', 'holon'],
  ['בת ים', 'bat yam'],
  ['ראש העין', 'rosh haayin'],
  ['נס ציונה', 'nes ziona'],
  ['קריית אונו', 'kiryat ono'],
  ['אור יהודה', 'or yehuda'],
  ['יוקנעם', 'yokneam'],
  ['קיסריה', 'caesarea'],
  ['ברלין', 'berlin'],
  ['אמסטרדם', 'amsterdam'],
];
// Owner instruction 2026-12-09 (Matan): "Tel Aviv should not block Ramat Gan; allow relatively
// nearby towns." A subscriber's city admits the neighboring cities of the same metro area.
const METRO_AREAS: string[][] = [
  ['tel aviv', 'tel aviv yafo', 'tel aviv yaffo', 'תל אביב', 'ramat gan', 'רמת גן', 'givatayim', 'גבעתיים', 'bnei brak', 'בני ברק', 'givat shmuel', 'גבעת שמואל', 'kiryat ono', 'קריית אונו', 'or yehuda', 'אור יהודה', 'holon', 'חולון', 'bat yam', 'בת ים', 'azor', 'אזור', 'herzliya', 'hertzelia', 'הרצליה', 'ramat hasharon', 'רמת השרון', 'hod hasharon', 'הוד השרון', 'petah tikva', 'petach tikva', 'פתח תקווה', 'raanana', 'ra anana', 'רעננה', 'kfar saba', 'כפר סבא'],
  ['haifa', 'חיפה', 'kiryat yam', 'קריית ים', 'kiryat bialik', 'קריית ביאליק', 'kiryat motzkin', 'קריית מוצקין', 'nesher', 'נשר', 'tirat carmel', 'טירת כרמל'],
  ['jerusalem', 'ירושלים', 'mevaseret zion', 'מבשרת ציון'],
  ['beer sheva', "be'er sheva", 'beersheba', 'be er sheva', 'באר שבע', 'omer', 'עומר', 'lehavim', 'להבים'],
];
// Owner-approved 2026-12-09 (Matan, PR: 3 similar jobs per user): employer boards list most Israeli
// openings as a bare city ("Tel Aviv", "Herzliya") with no country string. This fixed allowlist of
// city names that exist only in Israel counts as Israel evidence, so those postings are not dropped.
// A foreign country marker anywhere in the location voids the city evidence ("Tel Aviv, Germany").
const ISRAEL_CITY_EVIDENCE = ['tel aviv', 'tel aviv yafo', 'tel aviv yaffo', 'herzliya', 'hertzelia', 'ramat gan', 'petah tikva', 'petach tikva', 'raanana', 'ra anana', 'netanya', 'kfar saba', 'hod hasharon', 'rehovot', 'yokneam', 'beer sheva', 'be er sheva', 'haifa', 'jerusalem', 'modiin', 'rosh haayin', 'givatayim', 'holon', 'bat yam', 'ramat hasharon', 'caesarea', 'kiryat ono', 'or yehuda', 'nes ziona', 'rishon lezion', 'rishon leziyon', 'ashdod', 'beersheba', 'karmiel', 'nazareth', 'eilat', 'tiberias'];
const FOREIGN_COUNTRY_MARKERS = ['germany', 'united states', 'usa', 'u.s', 'uk', 'united kingdom', 'england', 'france', 'spain', 'portugal', 'netherlands', 'poland', 'ukraine', 'india', 'china', 'japan', 'brazil', 'australia', 'canada', 'singapore', 'korea', 'italy', 'austria', 'switzerland', 'ireland', 'lithuania', 'estonia', 'czech', 'romania', 'bulgaria', 'greece', 'turkey', 'cyprus', 'united arab emirates', 'dubai', 'hong kong', 'japan', 'mexico', 'argentina', 'chile', 'colombia'];
function locationMatches(job: PublicJob, p: RadarPreferences) {
  // Require explicit country evidence, or an allowlisted Israel-only city when the country is Israel.
  const country = providerCountry(p.country);
  const countryAliases = [country, p.country, ...(country === 'Israel' ? ['ישראל'] : country === 'Germany' ? ['גרמניה'] : country === 'Netherlands' ? ['הולנד'] : [])];
  const hasCountry = countryAliases.some(c => contains(job.location, c));
  const israelCity = country === 'Israel'
    && !FOREIGN_COUNTRY_MARKERS.some(m => contains(job.location, m))
    && ISRAEL_CITY_EVIDENCE.some(c => contains(job.location, c));
  if (!hasCountry && !israelCity) return false;
  if (!p.city.trim()) return true;
  const aliases = cities.find(group => group.some(c => normalized(c) === normalized(p.city))) || [p.city];
  if (aliases.some(c => contains(job.location, c))) return true;
  const metro = METRO_AREAS.find(area => area.some(c => normalized(c) === normalized(p.city)));
  return metro ? metro.some(c => contains(job.location, c)) : false;
}
function level(s: string): string | null {
  if (/\b(executive|chief|vp|vice president)\b|סמנכל|סמנכ״ל/.test(normalized(s))) return 'executive';
  if (/\b(director|head of)\b|דירקטור/.test(normalized(s))) return 'director';
  if (/\b(senior|sr|mid senior)\b|בכיר/.test(normalized(s))) return 'senior';
  if (/\b(junior|entry|associate|intern)\b|מתחיל|זוטר/.test(normalized(s))) return 'entry';
  if (/\bmanager\b|מנהל|מנהלת/.test(normalized(s))) return 'manager';
  return null;
}
// Generic words that do not decide whether a job is similar to the requested role.
const ROLE_TOKEN_STOPWORDS = new Set(['manager', 'senior', 'junior', 'lead', 'leader', 'head', 'chief', 'principal', 'staff', 'director', 'associate', 'vp', 'of', 'the', 'and', 'for', 'in', 'a', 'an', 'team', 'group', 'מנהל', 'מנהלת']);
// One significant-token set per role term; a title is similar when every significant token of
// ANY single term appears in it. Per-term sets keep Hebrew and English alternatives independent.
const ROLE_ALIASES: Record<string, string[]> = {
  'bi developer': ['business intelligence developer', 'bi engineer', 'bi data engineer'],
  'data engineer': ['big data engineer', 'data infrastructure engineer', 'analytics engineer'],
  'data science': ['data scientist', 'applied data scientist', 'applied scientist'],
  'backend engineer': ['backend developer', 'back end engineer', 'server side engineer'],
  'user acquisition': ['user acquisition manager', 'senior performance marketing manager', 'paid acquisition manager'],
  'hrbp': ['hr business partner', 'people business partner', 'people partner'],
  'supply chain manager': ['supply chain planner', 'head of supply chain', 'strategic sourcing manager', 'senior technology procurement', 'global procurement manager'],
  // Hebrew role terms written by subscribers must reach the English titles employer boards publish.
  // Each mapping stays inside the same role family; it widens the direct terms, never the family.
  'יועץ משפטי': ['legal counsel', 'counsel', 'corporate counsel', 'legal advisor'],
  'מנהל משפטי': ['legal manager', 'head of legal', 'legal counsel'],
  'מנהל רכש': ['procurement manager', 'purchasing manager', 'sourcing manager', 'buyer'],
  'מנהלת רכש': ['procurement manager', 'purchasing manager', 'sourcing manager', 'buyer'],
  'מנהל תפעול': ['operations manager', 'ops manager', 'operations lead'],
  'מנהל פרויקט': ['project manager', 'program manager'],
  'מנהלת פרויקט': ['project manager', 'program manager'],
  'רכז פרויקטים': ['project coordinator', 'program coordinator', 'project administrator'],
  'רכזת פרויקטים': ['project coordinator', 'program coordinator', 'project administrator'],
  'מנהל מוצר': ['product manager'],
  'מנהלת מוצר': ['product manager'],
  'מפתח תוכנה': ['software developer', 'software engineer'],
  'מפתחת תוכנה': ['software developer', 'software engineer'],
  'מנתח נתונים': ['data analyst'],
  'מנהל שיווק': ['marketing manager'],
  'מנהלת חשבונות': ['bookkeeper', 'accountant'],
  'מנהל מכירות': ['sales manager'],
  'נציג שירות': ['customer service representative', 'support representative'],
  'מנהל לקוחות': ['customer success manager', 'account manager'],
  'מהנדס תוכנה': ['software engineer'],
  'מנהל רשתות': ['network manager', 'network engineer'],
};
// Role families for the related tier. Direct terms always rank ahead of these, and a term from a
// different family is never added: a legal subscriber is never sent engineering jobs.
const RELATED_ROLE_FAMILIES: Record<string, string[]> = {
  'backend engineer': ['software engineer', 'full stack engineer', 'platform engineer'],
  'data science': ['machine learning engineer', 'data analyst', 'applied researcher'],
  'data engineer': ['analytics engineer', 'platform data engineer'],
  'user acquisition': ['growth marketing', 'performance marketing'],
  'hrbp': ['talent acquisition partner', 'recruiter', 'people operations'],
  'supply chain manager': ['logistics manager', 'operations manager'],
  'מנהל רכש': ['supply chain manager', 'logistics manager'],
  'מנהל תפעול': ['operations lead', 'logistics manager'],
  'רכז פרויקטים': ['project manager', 'program manager'],
  'רכזת פרויקטים': ['project manager', 'program manager'],
  'יועץ משפטי': ['legal operations', 'compliance counsel'],
};
// Second fallback, used only when the role family itself yields nothing: adjacent roles that a
// reasonable person would still call relevant. Anything further is never sent.
const CLOSE_ROLE_FAMILIES: Record<string, string[]> = {
  'user acquisition': ['growth', 'marketing', 'digital marketing', 'performance marketing', 'acquisition'],
  'supply chain manager': ['procurement', 'logistics', 'operations', 'buyer', 'planner'],
  'מנהל רכש': ['procurement', 'purchasing', 'sourcing', 'supply chain', 'logistics'],
  'מנהלת רכש': ['procurement', 'purchasing', 'sourcing', 'supply chain', 'logistics'],
  'מנהל תפעול': ['operations', 'logistics', 'supply chain', 'fulfillment'],
  'רכז פרויקטים': ['project', 'pmo', 'coordinator', 'administrative'],
  'רכזת פרויקטים': ['project', 'pmo', 'coordinator', 'administrative'],
  'מנהל פרויקט': ['project', 'program', 'pmo'],
  'מנהלת פרויקט': ['project', 'program', 'pmo'],
  'hrbp': ['recruiter', 'talent', 'people', 'hr'],
  'יועץ משפטי': ['legal', 'compliance', 'contracts'],
  'backend engineer': ['software', 'full stack', 'platform', 'devops'],
  'data science': ['data', 'analytics', 'machine learning'],
  'data engineer': ['data', 'analytics', 'etl'],
  'bi developer': ['data', 'analytics', 'business intelligence'],
  'project coordinator': ['project', 'pmo', 'coordinator', 'administrative'],
  'project manager': ['project', 'program', 'pmo'],
  'procurement manager': ['procurement', 'purchasing', 'sourcing', 'supply chain', 'logistics'],
  'purchasing manager': ['procurement', 'purchasing', 'sourcing', 'supply chain'],
  'operations manager': ['operations', 'logistics', 'supply chain', 'fulfillment'],
  'legal counsel': ['legal', 'compliance', 'contracts'],
  'product manager': ['product', 'product owner'],
  'software engineer': ['software', 'backend', 'full stack', 'platform'],
  // Phrases that reached production preferences but had no family at all, so a subscriber whose
  // direct matches were empty fell straight to silence even with dozens of same-family postings.
  'junior software engineer': ['software engineer', 'developer', 'junior', 'student', 'graduate'],
  'junior developer': ['software engineer', 'developer', 'junior', 'student', 'graduate'],
  'qa manager': ['qa', 'quality assurance', 'quality', 'test'],
  'מנהל qa': ['qa', 'quality assurance', 'quality', 'test'],
  'בודק תוכנה': ['qa', 'quality assurance', 'quality', 'test'],
  'מנהל מעבדה': ['lab', 'laboratory', 'quality', 'operations', 'technician'],
  'lab manager': ['lab', 'laboratory', 'quality', 'operations'],
  'אינסטלטור': ['maintenance', 'technician', 'plumbing', 'facilities'],
  'plumber': ['maintenance', 'technician', 'plumbing', 'facilities'],
};
function matchesRequirements(record: Record<string, unknown>, p: RadarPreferences) {
  const categories = record.categories as Record<string, unknown> | undefined;
  const employment = normalized(String(record.employmentType ?? categories?.commitment ?? ''));
  if (/^(full time|משרה מלאה)$/.test(normalized(p.employmentType || '')) && /part time|intern/.test(employment)) return false;
  const requested = normalized(p.workModel || '');
  if (!requested) return true;
  const explicit = normalized(String(record.workplaceType ?? categories?.workplaceType ?? ''));
  const description = String(record.content ?? record.descriptionPlain ?? '')
    .replace(/&lt;[^&]*?&gt;|<[^>]*>/gi, ' ').replace(/&amp;nbsp;|&nbsp;/g, ' ');
  const descriptionHybrid = /\b(?:in a hybrid model|hybrid work(?:ing)? model|workplace type:\s*hybrid|location:\s*[^.\n]{0,50}hybrid)\b|היברידי/i.test(description);
  const descriptionRemote = /\b(?:fully remote|remote (?:position|role|work)|work from home|workplace type:\s*remote)\b|עבודה מרחוק/i.test(description);
  const descriptionOnsite = /\b(?:workplace type:\s*on-?site|on-?site (?:position|role)|in[- ]office)\b|מהמשרד/i.test(description);
  // A posting that states nothing about the work model is not evidence against the subscriber's
  // preference. Greenhouse payloads carry no workplaceType, so the old rule dropped nearly every
  // Greenhouse job for a hybrid subscriber (measured 2026-12-28). Explicit conflicts still exclude.
  if (/hybrid|היבריד/.test(requested)) {
    if (explicit) return explicit === 'hybrid';
    if (descriptionHybrid) return true;
    if (descriptionRemote || descriptionOnsite) return false;
    return true;
  }
  if (/remote|מרחוק/.test(requested)) {
    if (explicit) return explicit === 'remote';
    if (descriptionRemote) return true;
    if (descriptionHybrid || descriptionOnsite) return false;
    return true;
  }
  if (/on.?site|מהמשרד/.test(requested)) {
    if (explicit) return /^(on site|onsite)$/.test(explicit);
    if (descriptionOnsite) return true;
    if (descriptionRemote) return false;
    return true;
  }
  return false;
}
function createMatcher(p: RadarPreferences) {
  const roles = p.role.split(/[,;]/).map(s => s.trim()).filter(Boolean);
  const primary = roles.flatMap(role => [...linkedInRoleTerms(role), ...(ROLE_ALIASES[normalized(role)] || [])]);
  const related = roles.length === 1 ? roles.flatMap(suggestedRoleAlternatives) : [];
  // Same-family terms widen only the lowest tier, so a direct match always outranks them.
  const familyTerms = roles.flatMap(role => RELATED_ROLE_FAMILIES[normalized(role)] || []);
  const roleTokens = [...primary, ...related, ...familyTerms].map(term => normalized(term).split(' ').filter(token => token.length > 2 && !ROLE_TOKEN_STOPWORDS.has(token))).filter(tokens => tokens.length > 0);
  const desired = level(p.seniority);
  // A seniority word the matcher does not recognise (for example "ניהול", management, which names a
  // domain rather than a level) must not exclude every posting: it used to zero the whole send.
  const seniorityConstraint = p.seniority.trim() && desired ? desired : null;
  return (title: string, days: number, record: Record<string, unknown>): 1 | 2 | 3 | null => {
    const actual = level(title);
    const experience = String(record.content ?? record.descriptionPlain ?? '').replace(/&lt;[^&]*?&gt;|<[^>]*>/gi, ' ');
    const seniorAcquisition = desired === 'senior' && actual === 'manager' && roles.some(r => normalized(r) === 'user acquisition')
      && /\b(?:[5-9]|[1-9][0-9])\s*\+?\s*years?[^.\n]{0,85}(?:user acquisition|performance marketing)/i.test(experience);
    if (seniorityConstraint && (!desired || (actual !== desired && !seniorAcquisition))) return null;
    const expected = desired || level(p.role);
    const exact = primary.some(term => contains(title, term));
    if (exact && p.workModel?.trim()) return 1;
    if (expected ? actual === expected : !actual) {
      // Existing translated title variants are still exact enough to rank with direct matches.
      if (days <= RADAR_DIRECT_WINDOW_DAYS && [...primary, ...related].some(term => contains(title, term))) return 1;
    }
    if (exact) return 2;
    if (related.some(term => contains(title, term))) return 3;
    if (familyTerms.some(term => contains(title, term))) return 3;
    return roleTokens.some(tokens => tokens.every(token => contains(title, token))) ? 3 : null;
  };
}

export function selectRadarJobs(input: {
  subscription: RadarSubscription;
  snapshots: readonly RadarSnapshot[];
  sent: readonly SentRadarJob[] | null; // null means history unavailable: do not risk resends
  now: Date;
  approvedBoards?: readonly ApprovedRadarBoard[];
  fallbackProviders?: readonly string[];
  forReleaseVerification?: boolean;
}): { jobs: SelectedRadarJob[]; blockers: string[] } {
  const { subscription, now } = input;
  const blockers: string[] = [];
  if (!subscription.enabled || !['job-radar-v1','job-radar-v2'].includes(subscription.consentVersion)) return { jobs: [], blockers: ['consent_required'] };
  if (input.sent === null) return { jobs: [], blockers: ['sent_history_unavailable'] };
  if (!Number.isFinite(now.getTime())) return { jobs: [], blockers: ['invalid_clock'] };
  const approved = (input.approvedBoards || APPROVED_RADAR_BOARDS).filter(x => x.permissionReference.trim());
  if (!approved.length) return { jobs: [], blockers: ['no_authorized_source'] };
  const p = subscription.preferences;
  if (!p.role.trim() || !p.country.trim()) return { jobs: [], blockers: ['incomplete_preferences'] };
  const ids = new Set(input.sent.map(x => x.id));
  const urls = new Set(input.sent.map(x => radarJobUrlKey(x.url)));
  const candidates: { job: PublicJob; tier: 1 | 2 | 3 }[] = [];
  const match = createMatcher(p);
  for (const source of approved) {
    const snapshot = input.snapshots.filter(s => boardKey(s.board) === boardKey(source.board))
      .sort((a,b) => Date.parse(b.fetchedAt) - Date.parse(a.fetchedAt))[0];
    const age = snapshot ? now.getTime() - Date.parse(snapshot.fetchedAt) : NaN;
    if (!snapshot || !Number.isFinite(age) || age < 0 || age > 15 * 60_000) { blockers.push(`fresh_snapshot_required:${boardKey(source.board)}`); continue; }
    const raw = source.board.provider === 'greenhouse' ? (snapshot.payload as {jobs?: unknown})?.jobs : snapshot.payload;
    if (!Array.isArray(raw)) { blockers.push(`invalid_source_payload:${boardKey(source.board)}`); continue; }
    // Board API snapshot lists current openings. No search links are accepted.
    const byId = new Map(raw.filter(row => row && typeof row === 'object').map(row => [String(row.id), row] as const));
    for (const job of normalizePublicBoardJobs(source.board, snapshot.payload)) {
      const record = byId.get(job.id.split(':').at(-1)!);
      if (!record || record.internal_job_id === null || record.closed === true || record.is_active === false) continue;
      if (record.application_deadline != null && !(Date.parse(record.application_deadline) > now.getTime())) continue;
      if (!matchesRequirements(record, p)) continue;
      const posted = job.postedAt ? Date.parse(job.postedAt) : NaN;
      const days = (now.getTime() - posted) / 86_400_000;
      if (!Number.isFinite(days) || days < 0 || (!p.workModel?.trim() && days > RADAR_DEEP_FILL_WINDOW_DAYS)) continue;
      if (ids.has(job.id) || urls.has(radarJobUrlKey(job.url))) continue;
      if (!locationMatches(job, p)) continue;
      const tier = match(job.title, days, record);
      if (tier !== null) candidates.push({ job, tier });
    }
  }
  // Direct matches first, then closest fill; newest first inside each tier, stable tie-breaker.
  candidates.sort((a,b) => a.tier - b.tier || Date.parse(b.job.postedAt!) - Date.parse(a.job.postedAt!) || a.job.id.localeCompare(b.job.id));
  const jobs: PublicJob[] = [];
  for (const { job, tier } of candidates) {
    const key = radarJobUrlKey(job.url);
    if (ids.has(job.id) || urls.has(key)) continue;
    // Keep the default preview cap. Live verification receives a bounded ranked backup pool.
    if (jobs.length >= (input.forReleaseVerification ? RADAR_RELEASE_CANDIDATE_LIMIT : tier === 1 ? RADAR_MAX_JOBS : RADAR_FILL_TARGET)) continue;
    ids.add(job.id); urls.add(key); jobs.push(job);
  }
  if (!jobs.length) {
    // Nothing direct or same-family. Fall back to adjacent roles, ignoring the city radius but never
    // the country, and label every result as a close match so the email cannot pass it off as exact.
    const closeRoles = p.role.split(/[,;]/).map(part => part.trim()).filter(Boolean);
    const closeTerms = closeRoles.flatMap(role => CLOSE_ROLE_FAMILIES[normalized(role)] || []);
    if (closeTerms.length) {
      const closeCandidates: SelectedRadarJob[] = [];
      for (const source of approved) {
        const snapshot = input.snapshots.filter(s => boardKey(s.board) === boardKey(source.board))
          .sort((a,b) => Date.parse(b.fetchedAt) - Date.parse(a.fetchedAt))[0];
        const age = snapshot ? now.getTime() - Date.parse(snapshot.fetchedAt) : NaN;
        if (!snapshot || !Number.isFinite(age) || age < 0 || age > 15 * 60_000) continue;
        const raw = source.board.provider === 'greenhouse' ? (snapshot.payload as {jobs?: unknown})?.jobs : snapshot.payload;
        if (!Array.isArray(raw)) continue;
        const byId = new Map(raw.filter(row => row && typeof row === 'object').map(row => [String(row.id), row] as const));
        for (const job of normalizePublicBoardJobs(source.board, snapshot.payload)) {
          const record = byId.get(job.id.split(':').at(-1)!);
          if (!record || record.internal_job_id === null || record.closed === true || record.is_active === false) continue;
          if (record.application_deadline != null && !(Date.parse(record.application_deadline) > now.getTime())) continue;
          // Every hard guardrail still applies: work model, freshness window, closed and expired postings.
          // Only the role family and the city radius are relaxed, and seniority is not enforced here.
          if (!matchesRequirements(record, p)) continue;
          const posted = job.postedAt ? Date.parse(job.postedAt) : NaN;
          const days = (now.getTime() - posted) / 86_400_000;
          if (!Number.isFinite(days) || days < 0 || days > RADAR_DEEP_FILL_WINDOW_DAYS) continue;
          if (ids.has(job.id) || urls.has(radarJobUrlKey(job.url))) continue;
          // Country still gates the close pass; the city radius does not.
          if (!locationMatches(job, { ...p, city: '' })) continue;
          if (!closeTerms.some(term => contains(job.title, term) || contains(String(record.department ?? ''), term))) continue;
          closeCandidates.push({ ...job, matchQuality: 'close' });
        }
      }
      closeCandidates.sort((a,b) => Date.parse(b.postedAt!) - Date.parse(a.postedAt!) || a.id.localeCompare(b.id));
      for (const job of closeCandidates) {
        const key = radarJobUrlKey(job.url);
        if (ids.has(job.id) || urls.has(key)) continue;
        if (jobs.length >= RADAR_FILL_TARGET) break;
        ids.add(job.id); urls.add(key); jobs.push(job);
      }
    }
  }
  if (!jobs.length) {
    // Last resort over the published index. Country, freshness, dedupe and the provider allowlist all
    // apply, and every card is labelled a close match so the email never presents it as exact.
    const allowed = new Set(input.fallbackProviders ?? RADAR_EMAIL_FALLBACK_PROVIDERS);
    if (allowed.size) {
      const fallback: SelectedRadarJob[] = [];
      for (const job of emailFallbackJobs) {
        if (!allowed.has(job.provider)) continue;
        if (ids.has(job.id) || urls.has(radarJobUrlKey(job.url))) continue;
        if (!locationMatches(job, p)) continue;
        const posted = job.postedAt ? Date.parse(job.postedAt) : NaN;
        const days = (now.getTime() - posted) / 86_400_000;
        if (!Number.isFinite(days) || days < 0 || days > RADAR_DEEP_FILL_WINDOW_DAYS) continue;
        fallback.push({ ...job, matchQuality: 'close' });
      }
      // Rank by the same bilingual role families the close pass uses, then by recency. A title that carries
      // no family term still gets through, because the owner's rule is that a due subscriber always gets an
      // email; the ranking only decides which eligible jobs come first.
      const fallbackTerms = p.role.split(/[,;]/).map(part => part.trim()).filter(Boolean)
        .flatMap(role => CLOSE_ROLE_FAMILIES[normalized(role)] || []);
      const relevance = (job: PublicJob) => {
        const title = job.title.toLowerCase();
        return fallbackTerms.filter(term => title.includes(term)).length;
      };
      fallback.sort((a,b) => relevance(b) - relevance(a) || Date.parse(b.postedAt!) - Date.parse(a.postedAt!) || a.id.localeCompare(b.id));
      for (const job of fallback) {
        const key = radarJobUrlKey(job.url);
        if (ids.has(job.id) || urls.has(key)) continue;
        if (jobs.length >= RADAR_LAST_RESORT_TARGET) break;
        ids.add(job.id); urls.add(key); jobs.push(job);
      }
    }
  }
  return { jobs, blockers: [...new Set(blockers)] };
}
