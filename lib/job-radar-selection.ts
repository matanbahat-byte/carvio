// Server-side selection foundation. No requests, scheduler or sender.
import { normalizePublicBoardJobs, type PublicBoard, type PublicJob } from './free-job-sources.ts';
import { linkedInRoleTerms, providerCountry, suggestedRoleAlternatives } from './job-search.ts';

export type RadarPreferences = { role: string; country: string; city: string; seniority: string; skills?: string };
export type RadarSubscription = { enabled: boolean; consentVersion: string; preferences: RadarPreferences };
// Must be loaded from trusted server storage, never accepted from browser input.
export type ApprovedRadarBoard = { board: PublicBoard; permissionReference: string };
export type RadarSnapshot = { board: PublicBoard; fetchedAt: string; payload: unknown };
export type SentRadarJob = { id: string; url: string };
// Employer-published feeds approved for Job Radar.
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
  { board: { provider: 'greenhouse', token: 'datarails', company: 'Datarails' }, permissionReference: 'Employer-published Greenhouse board, listed in the CARVIO Israel index' },
  { board: { provider: 'greenhouse', token: 'guidde', company: 'Guidde' }, permissionReference: 'Employer-published Greenhouse board, listed in the CARVIO Israel index' },
  { board: { provider: 'greenhouse', token: 'mixtiles', company: 'Mixtiles' }, permissionReference: 'Employer-published Greenhouse board, listed in the CARVIO Israel index' },
  { board: { provider: 'greenhouse', token: 'nice', company: 'NICE' }, permissionReference: 'Employer-published Greenhouse board, listed in the CARVIO Israel index' },
  { board: { provider: 'lever', token: 'metaview', company: 'Metaview' }, permissionReference: 'Employer-published Lever board, listed in the CARVIO Israel index' },
  { board: { provider: 'greenhouse', token: 'payoneer', company: 'Payoneer' }, permissionReference: 'Employer-published Greenhouse board, listed in the CARVIO Israel index' },
  { board: { provider: 'greenhouse', token: 'eleoshealth', company: 'Eleos Health' }, permissionReference: 'Employer-published Greenhouse board, listed in the CARVIO Israel index' },
  { board: { provider: 'greenhouse', token: 'TripActions', company: 'Navan' }, permissionReference: 'Employer-published Greenhouse board, listed in the CARVIO Israel index' },
  { board: { provider: 'lever', token: 'CYE', company: 'CYE' }, permissionReference: 'Employer-published Lever board, listed in the CARVIO Israel index' },
  { board: { provider: 'lever', token: 'parallelwireless', company: 'Parallel Wireless' }, permissionReference: 'Employer-published Lever board, listed in the CARVIO Israel index' },
];

// Direct matches have a shorter freshness window. All candidates must still be on an active feed.
export const RADAR_DIRECT_WINDOW_DAYS = 14;
export const RADAR_FILL_WINDOW_DAYS = 45;
export const RADAR_DEEP_FILL_WINDOW_DAYS = 120;
export const RADAR_FILL_TARGET = 3;
export const RADAR_MAX_JOBS = 5;

const normalized = (s: string) => s.normalize('NFKC').toLowerCase().replace(/[־–—-]/g, ' ').replace(/[^\p{L}\p{N}&]+/gu, ' ').trim();
const contains = (text: string, term: string) => !!term.trim() && (` ${normalized(text)} `).includes(` ${normalized(term)} `);
const boardKey = (b: PublicBoard) => `${b.provider}:${b.token.toLowerCase()}:${b.region || 'global'}`;
// Strip tracking params only: employer-hosted boards carry the posting id in the query
// (e.g. ?gh_jid=...), so removing the whole query would collapse distinct postings into one.
const urlKey = (s: string) => {
  const u = new URL(s);
  for (const key of [...u.searchParams.keys()]) if (/^(utm_|fbclid$|gclid$|mc_cid$|mc_eid$|_hs|ref$|source$|src$)/i.test(key)) u.searchParams.delete(key);
  u.hash = '';
  return u.href.replace(/\/$/, '');
};
const cities = [['תל אביב', 'tel aviv', 'tel aviv yafo'], ['ירושלים', 'jerusalem'], ['חיפה', 'haifa'], ['ברלין', 'berlin'], ['אמסטרדם', 'amsterdam']];
// Owner instruction 2026-12-09 (Matan): "Tel Aviv should not block Ramat Gan; allow relatively
// nearby towns." A subscriber's city admits the neighboring cities of the same metro area.
const METRO_AREAS: string[][] = [
  ['tel aviv', 'tel aviv yafo', 'tel aviv yaffo', 'תל אביב', 'ramat gan', 'רמת גן', 'givatayim', 'גבעתיים', 'bnei brak', 'בני ברק', 'givat shmuel', 'גבעת שמואל', 'kiryat ono', 'קריית אונו', 'or yehuda', 'אור יהודה', 'holon', 'חולון', 'bat yam', 'בת ים', 'azor', 'אזור', 'herzliya', 'hertzelia', 'הרצליה', 'ramat hasharon', 'רמת השרון', 'hod hasharon', 'הוד השרון', 'petah tikva', 'petach tikva', 'פתח תקווה'],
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
const ROLE_TOKEN_STOPWORDS = new Set(['manager', 'senior', 'junior', 'lead', 'leader', 'head', 'chief', 'principal', 'staff', 'director', 'associate', 'vp', 'of', 'the', 'and', 'for', 'in', 'a', 'an', 'team', 'group', 'מנהל', 'מנהלת']);
type MatchTier = 1 | 2 | 3 | 4;

const roleFamilies = [
  { roles: ['backend engineer', 'backend developer', 'back end engineer'], aliases: ['backend engineer', 'backend developer', 'back end engineer', 'server side engineer', 'server side developer'], adjacent: ['platform engineer', 'distributed systems engineer'], skills: ['distributed systems', 'microservices', 'rest api', 'backend services', 'server side'] },
  { roles: ['user acquisition', 'user acquisition manager', 'senior user acquisition manager'], aliases: ['user acquisition', 'paid user acquisition'], adjacent: ['performance marketing', 'growth marketing', 'paid social', 'paid media'], skills: ['campaign optimization', 'mobile attribution', 'paid acquisition', 'media buying', 'roas'] },
  { roles: ['חוקר ראייה וקוגניציה', 'חוקרת ראייה וקוגניציה', 'computer vision researcher', 'vision researcher', 'חוקר ראייה', 'חוקרת ראייה'], aliases: ['computer vision researcher', 'vision researcher', 'computer vision research scientist'], adjacent: ['computer vision engineer', 'vision algorithms', 'perception engineer', 'visual perception', 'cognitive science', 'cognition researcher'], skills: ['computer vision', 'visual perception', 'image processing', 'cognitive science', '3d reconstruction'] },
  { roles: ['supply chain manager', 'מנהל שרשרת אספקה', 'מנהלת שרשרת אספקה'], aliases: ['supply chain manager', 'manager supply chain'], adjacent: ['supply chain planner', 'procurement manager', 'manager procurement', 'procurement', 'logistics manager', 'head of supply chain', 'director of supply chain'], skills: ['demand planning', 'inventory planning', 'strategic sourcing', 'supplier management', 'supply planning'] },
  { roles: ['hrbp', 'hr business partner', 'human resources business partner'], aliases: ['hrbp', 'hr business partner', 'human resources business partner', 'people business partner', 'people partner'], adjacent: ['talent acquisition', 'hr operations'], skills: ['employee relations', 'workforce planning', 'manager coaching', 'organizational design'] },
  { roles: ['data scientist', 'data science', 'מדען נתונים', 'מדענית נתונים'], aliases: ['data scientist', 'data science'], adjacent: ['machine learning engineer', 'data engineer', 'applied scientist', 'ml engineer'], skills: ['statistical modeling', 'machine learning', 'experiment design', 'feature engineering'] },
  { roles: ['product manager', 'מנהל מוצר', 'מנהלת מוצר'], aliases: ['product manager', 'product management'], adjacent: ['product owner', 'product lead'], skills: ['product roadmap', 'product discovery', 'product strategy', 'customer discovery'] },
  { roles: ['project manager', 'מנהל פרויקט', 'מנהלת פרויקט', 'מנהל פרויקטים', 'מנהלת פרויקטים'], aliases: ['project manager', 'project lead', 'מנהל פרויקטים', 'מנהלת פרויקטים'], adjacent: ['program manager', 'program lead', 'delivery manager', 'project management officer'], skills: ['project delivery', 'risk management', 'project planning', 'stakeholder management'] },
];
function createMatch(p: RadarPreferences) {
  const expected = level(p.seniority) || level(p.role);
  const role = normalized(p.role);
  const family = roleFamilies.find(item => item.roles.includes(role));
  const direct = linkedInRoleTerms(p.role);
  const aliases = family?.aliases || suggestedRoleAlternatives(p.role);
  const tokens = [...direct, ...aliases].map(term => normalized(term).split(' ').filter(token => token.length > 2 && !ROLE_TOKEN_STOPWORDS.has(token))).filter(set => set.length > 0);
  const skills = [...new Set([...(family?.skills || []), ...(typeof p.skills === 'string' ? p.skills.split(/[,;\n]/) : [])].map(normalized).filter(skill => skill.length >= 3))];
  return (title: string, description: string, days: number): MatchTier | null => {
    if (p.seniority.trim() && !expected) return null;
    const actual = level(title);
    const sameLevel = expected ? actual === expected : !actual;
    // Explicit executive/entry mismatches cannot be a fallback for a specified level.
    if (p.seniority.trim() && actual && actual !== expected && (actual === 'entry' || actual === 'executive' || expected === 'entry' || expected === 'executive')) return null;
    const exact = direct.some(term => contains(title, term));
    if (exact && sameLevel && days <= RADAR_DIRECT_WINDOW_DAYS) return 1;
    if (exact || aliases.some(term => contains(title, term))) {
      if (sameLevel && days <= RADAR_DIRECT_WINDOW_DAYS && !family) return 1;
      return days <= RADAR_FILL_WINDOW_DAYS ? 2 : 3;
    }
    const related = family?.adjacent.some(term => contains(title, term));
    // Skill evidence supplements an adjacent title. A generic skill in an unrelated posting cannot qualify it.
    if (related && skills.filter(skill => contains(description, skill)).length >= 2) return 3;
    if (related) return 4;
    if (family) return null;
    return tokens.some(set => set.every(token => contains(title, token))) ? 4 : null;
  };
}
export function selectRadarJobs(input: {
  subscription: RadarSubscription;
  snapshots: readonly RadarSnapshot[];
  sent: readonly SentRadarJob[] | null; // null means history unavailable: do not risk resends
  now: Date;
  approvedBoards?: readonly ApprovedRadarBoard[];
  limit?: number;
}): { jobs: PublicJob[]; blockers: string[] } {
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
  const urls = new Set(input.sent.map(x => urlKey(x.url)));
  const candidates: { job: PublicJob; tier: MatchTier }[] = [];
  const match = createMatch(p);
  for (const source of approved) {
    const snapshot = input.snapshots.filter(s => boardKey(s.board) === boardKey(source.board))
      .sort((a,b) => Date.parse(b.fetchedAt) - Date.parse(a.fetchedAt))[0];
    const age = snapshot ? now.getTime() - Date.parse(snapshot.fetchedAt) : NaN;
    if (!snapshot || !Number.isFinite(age) || age < 0 || age > 15 * 60_000) { blockers.push(`fresh_snapshot_required:${boardKey(source.board)}`); continue; }
    const raw = source.board.provider === 'greenhouse' ? (snapshot.payload as {jobs?: unknown})?.jobs : snapshot.payload;
    if (!Array.isArray(raw)) { blockers.push(`invalid_source_payload:${boardKey(source.board)}`); continue; }
    // Board API snapshot lists current openings. No search links are accepted.
    const records = new Map(raw.filter(row => row && typeof row === 'object').map(row => [String(row.id), row]));
    for (const job of normalizePublicBoardJobs(source.board, snapshot.payload)) {
      const record = records.get(job.id.split(':').at(-1)!)!;
      if (record.internal_job_id === null || record.closed === true || record.is_active === false) continue;
      const deadline = record.application_deadline;
      if (deadline != null && !(Date.parse(deadline) > now.getTime())) continue;
      const posted = job.postedAt ? Date.parse(job.postedAt) : NaN;
      const days = (now.getTime() - posted) / 86_400_000;
      if (!Number.isFinite(days) || days < 0 || days > RADAR_DEEP_FILL_WINDOW_DAYS) continue;
      if (ids.has(job.id) || urls.has(urlKey(job.url))) continue;
      if (!locationMatches(job, p)) continue;
      const description = [record.content, record.descriptionPlain, record.description]
        .filter((value): value is string => typeof value === 'string').join(' ').slice(0, 16000)
        .replace(/&lt;[^&]*?&gt;|<[^>]*>/gi, ' ');
      const tier = match(job.title, description, days);
      if (tier !== null) candidates.push({ job, tier });
    }
  }
  // Direct matches first, then closest fill; newest first inside each tier, stable tie-breaker.
  candidates.sort((a,b) => a.tier - b.tier || Date.parse(b.job.postedAt!) - Date.parse(a.job.postedAt!) || a.job.id.localeCompare(b.job.id));
  const jobs: PublicJob[] = [];
  for (const { job, tier } of candidates) {
    const key = urlKey(job.url);
    if (ids.has(job.id) || urls.has(key)) continue;
    // Direct matches are capped at RADAR_MAX_JOBS; fill tiers only top up to RADAR_FILL_TARGET.
    if (jobs.length >= (input.limit ?? (tier === 1 ? RADAR_MAX_JOBS : RADAR_FILL_TARGET))) continue;
    ids.add(job.id); urls.add(key); jobs.push(job);
  }
  return { jobs, blockers: [...new Set(blockers)] };
}
