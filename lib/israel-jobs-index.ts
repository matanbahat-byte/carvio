// Employer-published Israel job index. The search takes data and verification
// evidence as inputs; it never starts network requests or silently widens a search.
import { linkedInRoleTerms, suggestedRoleAlternatives } from './job-search.ts';
import { isExecutiveHrSearch, matchesExecutiveHrTitle } from './role-intent.ts';

export type IndexAvailability = 'published' | 'not-published' | 'unknown';
export type IndexedJob = { id: string; title: string; company: string; location: string; url: string; provider: 'greenhouse' | 'lever' | 'comeet' | 'ashby' | 'workday'; postedAt: string | null; firstSeenAt?: string | null };
export type IsraelJobsIndex = { generatedAt: string; boardCount: number; companyCount: number; jobs: IndexedJob[]; previousGeneratedAt?: string | null; newSincePrevious?: number; closedSincePrevious?: number; unavailableBoards?: string[] };

const norm = (s: string) => s.normalize('NFKC').toLowerCase()
  .replace(/[\u0591-\u05bd\u05bf\u05c1-\u05c2\u05c4-\u05c5\u05c7]/g, '')
  .replace(/[׳'’](?=[\u05d0-\u05ea])/g, '').replace(/סמנ[״"]כל/g, 'סמנכל').replace(/@/g, ' at ')
  .replace(/[^\p{L}\p{N}&#]+/gu, ' ').trim();
const has = (normalized: string, term: string) => !!term && (` ${normalized} `).includes(` ${term} `);
const ISRAEL_CITIES = ['tel aviv', 'tel aviv yafo', 'tel aviv yaffo', 'herzliya', 'hertzelia', 'hertzliya', 'ramat gan', 'petah tikva', 'petach tikva', 'raanana', 'ra anana', 'netanya', 'kfar saba', 'hod hasharon', 'rehovot', 'yokneam', 'yokneam illit', 'beer sheva', 'be er sheva', 'beersheba', 'haifa', 'jerusalem', 'modiin', 'rosh haayin', 'rosh ha ayin', 'givatayim', 'holon', 'bat yam', 'ramat hasharon', 'caesarea', 'kiryat ono', 'or yehuda', 'nes ziona', 'rishon lezion', 'rishon leziyon', 'ashdod', 'karmiel', 'nazareth', 'eilat', 'tiberias', 'airport city', 'bnei brak', 'lod', 'kiryat gat', 'omer', 'migdal haemek', 'ashkelon', 'hadera', 'tirat carmel'];
const FOREIGN = ['germany', 'united states', 'usa', 'uk', 'united kingdom', 'england', 'france', 'spain', 'portugal', 'netherlands', 'poland', 'ukraine', 'india', 'china', 'japan', 'brazil', 'australia', 'canada', 'singapore', 'korea', 'italy', 'austria', 'switzerland', 'ireland', 'lithuania', 'estonia', 'czech', 'romania', 'bulgaria', 'greece', 'turkey', 'cyprus', 'united arab emirates', 'dubai', 'hong kong', 'mexico', 'argentina', 'chile', 'colombia', 'new york', 'london', 'california'];

const CITY_GROUPS = [['tel aviv', 'tel aviv yafo', 'tel aviv yaffo', 'tlv', 'תל אביב', 'תל אביב יפו'], ['jerusalem', 'ירושלים'], ['haifa', 'חיפה'], ['herzliya', 'hertzliya', 'hertzelia', 'הרצליה'], ['ramat gan', 'רמת גן'], ['petah tikva', 'petach tikva', 'פתח תקווה'], ['netanya', 'נתניה'], ['beer sheva', 'beersheba', 'be er sheva', 'באר שבע'], ['raanana', 'ra anana', 'רעננה'], ['rishon lezion', 'rishon leziyon', 'ראשון לציון'], ['rehovot', 'רחובות'], ['kfar saba', 'כפר סבא']];
const foreignMarkers = [...FOREIGN, 'berlin', 'munich', 'paris', 'madrid', 'chicago', 'springfield', 'illinois', 'san francisco', 'seattle', 'boston', 'los angeles', 'texas', 'atlanta', 'palo alto', 'denver', 'tbilisi', 'amsterdam', 'warsaw', 'bengaluru', 'toronto', 'dublin', 'belgium', 'sweden', 'denmark', 'norway', 'finland', 'moldova', 'south africa', 'new zealand', 'united arab emirates', 'גרמניה', 'בריטניה', 'צרפת', 'ארצות הברית', 'הודו', 'קנדה'].map(norm);
const israelCities = [...new Set([...ISRAEL_CITIES, ...CITY_GROUPS.flat(), 'herzeliya', 'misgav', 'kibbutz yizre el'])];
const splitLocalities = (location: string) => location.split(/\s+(?:\/|\+|\||;)\s+|[|;]/);
const explicitlyIsrael = (value: string) => has(value, 'israel') || has(value, 'ישראל');
const israelRemote = /\b(?:remote (?:from|in|within) israel|israel (?:remote|only remote)|remote israel)\b|(?:^| )עבודה מרחוק (?:מישראל|בישראל)(?= |$)/;
const prepCity = (value: string) => value.replace(/\b(?:tel aviv district|haifa district|jerusalem district|tel aviv area)\b/g, ' ').replace(/ +/g, ' ').trim();

// Keep remote-only, foreign, and ambiguous city/country strings out. A location
// explicitly naming separate country choices (e.g. London / Tel Aviv, Israel)
// can still prove Israel eligibility without treating London as an Israeli city.
function israelLocation(value: string): boolean {
  if (!value) return false;
  if (/\b(?:not|excluding|except) israel\b|(?:^| )(?:למעט ישראל|לא בישראל)(?= |$)/.test(value)) return false;
  if (israelRemote.test(value) && !/\bil (?:united states|usa)\b/.test(value)) return true;
  if (foreignMarkers.some(term => has(value, term))) return false;
  return explicitlyIsrael(value) || israelCities.some(term => has(value, term));
}
export function isIsraelLocation(location: string): boolean {
  // Keep an explicit country-city pair together (commas/hyphens), split only
  // independent location choices. Don't let an unverified `International` in.
  const whole = norm(location);
  if (/\b(?:not|excluding|except) israel\b|(?:^| )(?:למעט ישראל|לא בישראל)(?= |$)/.test(whole)) return false;
  return splitLocalities(location).some(part => israelLocation(norm(part)));
}

export type IndexSince = '24h' | '7d';
export type IndexSeniority = Level | 'unknown';
export type IndexWorkMode = 'remote' | 'hybrid' | 'onsite' | 'unknown';
export type IndexExperience = 'no-experience' | 'unknown';
export type IndexCriteria = {
  role: string; city?: string; limit?: number; since?: IndexSince; now?: number; exact?: boolean;
  includeExactCompany?: boolean;
  seniority?: Level; workMode?: Exclude<IndexWorkMode, 'unknown'>; experience?: 'no-experience';
  /** Actual postedAt only; distinct from the legacy since/firstSeenAt freshness view. */
  postedSince?: IndexSince;
  /** Current, trusted source decisions only; not a client-supplied map. */
  availabilityById?: ReadonlyMap<string, IndexAvailability>;
};
const SINCE_MS: Record<IndexSince, number> = { '24h': 24 * 3600e3, '7d': 7 * 24 * 3600e3 };
export const jobFreshAt = (job: IndexedJob): number => Date.parse(job.postedAt || '') || Date.parse(job.firstSeenAt || '') || 0;
export type IndexMatch = IndexedJob & { tier: 1 | 2; direct: boolean; availability: 'published' | 'indexed' | 'unknown';
  seniority: IndexSeniority; workMode: IndexWorkMode; experience: IndexExperience;
};
export type IndexResults = {
  total: number; companies: number; directTotal: number; relatedTotal: number; jobs: IndexMatch[];
  alternatives: string[]; effectiveCity: string;
};

type RoleFamily = { names: string[]; direct?: string[]; related?: string[]; reject?: RegExp; prefix?: boolean };
// Equivalent roles and nearby jobs are separate. These are index-only aliases,
// not permissions to use other providers or rewrite the user's search URL.
const families: RoleFamily[] = [
  { names: ['Product Manager', 'מנהל מוצר', 'מנהלת מוצר'], related: ['Product Owner', 'Product Marketing Manager', 'Product Lead'] },
  { names: ['HR Business Partner', 'HRBP', 'Human Resources Business Partner', 'People Business Partner', 'People Partner', 'HR Partner', 'שותף עסקי משאבי אנוש', 'שותפה עסקית משאבי אנוש'], related: ['HR Generalist', 'HR Operations', 'Talent Acquisition', 'People Operations Manager', 'HR Manager'] },
  { names: ['HR Director', 'Human Resources Director', 'Director of HR', 'Director of Human Resources', 'Director HR', 'Director Human Resources', 'People Director', 'Director of People', 'Director of People Operations', 'Director People Operations', 'Director People', 'People Operations Director', 'דירקטור משאבי אנוש', 'דירקטורית משאבי אנוש'], related: ['Head of HR', 'Head of People', 'VP HR', 'HR Manager'] },
  { names: ['HR Manager', 'Human Resources Manager', 'Manager of Human Resources', 'People Operations Manager', 'מנהל משאבי אנוש', 'מנהלת משאבי אנוש'], related: ['HR Generalist', 'HR Business Partner', 'People Business Partner'] },
  { names: ['Human Resources', 'HR', 'משאבי אנוש', 'People Operations'], direct: ['HR', 'human resources', 'people operations', 'people partner', 'people business partner', 'HRBP', 'people & culture', 'משאבי אנוש'], related: ['Talent Acquisition', 'Recruiter', 'Recruitment', 'גיוס'] },
  { names: ['Talent Acquisition Manager', 'Recruitment Manager', 'Recruiting Manager', 'מנהל גיוס', 'מנהלת גיוס'], related: ['Talent Acquisition Lead', 'Recruitment Lead', 'Talent Acquisition Partner'] },
  { names: ['Talent Acquisition', 'Recruitment', 'Recruiting', 'Recruiter', 'גיוס', 'רכז גיוס', 'רכזת גיוס'], direct: ['Talent Acquisition', 'Recruitment', 'Recruiting', 'Recruiter', 'גיוס'], related: ['People Partner', 'HR Business Partner'] },
  { names: ['Supply Chain Manager', 'Manager Supply Chain', 'Manager of Supply Chain', 'מנהל שרשרת אספקה', 'מנהלת שרשרת אספקה'], related: ['Supply Chain Planner', 'Procurement Manager', 'Procurement', 'Logistics Manager', 'Supply Chain Specialist'] },
  { names: ['Demand Planner', 'Demand Planning', 'מתכנן ביקושים', 'מתכננת ביקושים', 'פלנר ביקושים', 'פלנרית ביקושים'], direct: ['Demand Planner', 'Demand Planning', 'Supply and Demand Planner', 'Supply & Demand Planner', 'מתכנן ביקושים', 'מתכננת ביקושים', 'פלנר ביקושים', 'פלנרית ביקושים'], related: ['Production Planner', 'Supply Planner', 'Supply Chain Planner', 'Material Planner', 'Inventory Planner'] },
  { names: ['Planner', 'פלנר', 'פלנרית'], direct: ['Planner', 'פלנר', 'פלנרית'], related: ['Planning Specialist', 'Planning Analyst'], reject: /\b(?:financial|media|urban|transportation|town|city|event|wedding) planner\b/ },
  { names: ['Logistics Manager', 'מנהל לוגיסטיקה', 'מנהלת לוגיסטיקה'], related: ['Head of Supply Chain', 'Director of Supply Chain', 'Supply Chain Manager', 'Logistics Specialist', 'Logistics & Shipping Coordinator', 'Logistics Shipping Coordinator'] },
  { names: ['Cyber Security', 'Cybersecurity', 'סייבר', 'אבטחת סייבר'], related: ['System Administrator IT Cloud & Security', 'System Administrator Cloud & Security'] },
  { names: ['Software Engineer', 'Software Development Engineer', 'מהנדס תוכנה', 'מהנדסת תוכנה'], related: ['Software Developer', 'מפתח תוכנה', 'מפתחת תוכנה', 'Backend Engineer', 'Frontend Engineer', 'Full Stack Engineer'] },
  { names: ['Software Developer', 'מפתח תוכנה', 'מפתחת תוכנה'], related: ['Software Engineer', 'מהנדס תוכנה', 'מהנדסת תוכנה', 'Backend Developer', 'Frontend Developer', 'Full Stack Developer'] },
  { names: ['Software Development', 'פיתוח תוכנה', 'Developer', 'מפתח', 'מפתחת'], direct: ['Software Development', 'Software Development Engineer', 'Software Engineer', 'Software Developer', 'Backend Developer', 'Frontend Developer', 'Front End Developer', 'Full Stack Developer', 'Fullstack Developer', 'React Developer', 'Python Developer', 'C# Developer', 'Firmware SW Engineer', 'מהנדס תוכנה', 'מהנדסת תוכנה', 'מפתח תוכנה', 'מפתחת תוכנה', 'פיתוח תוכנה'], reject: /\b(?:business|sales|customer) development\b/ },
  { names: ['Data Analyst', 'אנליסט נתונים', 'אנליסטית נתונים'], related: ['Business Intelligence Analyst', 'BI Analyst', 'Product Analyst', 'Analytics Analyst'] },
  { names: ['Customer Success Manager', 'CSM', 'מנהל הצלחת לקוחות', 'מנהלת הצלחת לקוחות'], related: ['Customer Success Specialist', 'Customer Success Partner'] },
  { names: ['Project Manager', 'מנהל פרויקט', 'מנהלת פרויקט', 'מנהל פרויקטים', 'מנהלת פרויקטים'], related: ['Program Manager', 'Project Lead', 'Program Lead'] },
  { names: ['Operations Manager', 'מנהל תפעול', 'מנהלת תפעול'], prefix: true, related: ['Business Operations Manager', 'Operations Lead', 'Operations Supervisor'] },
  { names: ['Marketing Manager', 'מנהל שיווק', 'מנהלת שיווק'], related: ['Marketing Lead', 'Marketing Specialist'] },
  { names: ['Legal Counsel', 'In House Counsel', 'Corporate Counsel', 'Attorney', 'Lawyer', 'Legal Advisor', 'Legal Adviser', 'יועץ משפטי', 'יועצת משפטית', 'יועמש', 'יועמ״ש', 'עורך דין', 'עורכת דין', 'עו ד'], related: ['General Counsel', 'Paralegal', 'Legal Operations'] },
  { names: ['Compliance', 'Regulatory', 'ציות', 'אכיפה פנימית', 'רגולציה', 'רגולטורי'], related: ['Regulation', 'AML', 'KYC'] },
  { names: ['Privacy', 'Data Protection', 'DPO', 'פרטיות', 'הגנת הפרטיות'] },
  { names: ['Data Scientist', 'Data Science', 'מדען נתונים', 'מדענית נתונים', 'מדע הנתונים'], related: ['Applied Scientist', 'Research Scientist', 'Machine Learning Scientist', 'ML Scientist', 'Machine Learning Engineer', 'Data Engineer'] },
  { names: ['Computer Vision', 'Vision Researcher', 'Computer Vision Researcher', 'חוקר ראייה', 'חוקרת ראייה', 'ראייה ממוחשבת', 'Perception Researcher'], related: ['Computer Vision Engineer', 'Perception', 'SLAM', 'Machine Learning Researcher', 'Algorithm Researcher'] },
  { names: ['Cognition Researcher', 'Cognitive Researcher', 'Cognitive Scientist', 'חוקר קוגניציה', 'חוקרת קוגניציה', 'Research Scientist', 'AI Researcher', 'Applied Scientist'], related: ['Perception Researcher', 'Vision Researcher', 'Research Engineer', 'Algorithm Researcher'] },
  { names: ['Contracts', 'Contract Manager', 'Contracts Manager', 'Contract Specialist', 'חוזים'], related: ['Commercial Counsel', 'Legal Operations'] },
];
const compiledFamilies = families.map(family => ({ ...family, displayNames: family.names, names: family.names.map(norm), direct: (family.direct ?? family.names).map(norm), normalizedRelated: (family.related || []).map(norm) }));
const familyByAlias = new Map(compiledFamilies.flatMap(family => family.names.map(alias => [alias, family] as const)));

// Use only explicit level words. Unknown is not mid-level and `junior` is not a
// claim that the role requires zero experience. Functional manager titles
// (Product Manager, HR Manager, etc.) are interpreted by their role family.
const levels = [
  ['executive', /(?:^| )(?:vp|svp|evp|vice president|chief (?:executive|operating|financial|technology|people|product|marketing|information|revenue) officer|ceo|cto|cfo|coo|cmo|cpo|executive director|c suite|סמנכל(?:ית)?|מנכל(?:ית)?)(?= |$)/],
  ['director', /(?:^| )(?:director|דירקטור(?:ית)?)(?= |$)/],
  ['lead', /(?:^| )(?:team lead|tech lead|lead|head of|ראש צוות|מוביל(?:ה)?)(?= |$)/],
  ['senior', /(?:^| )(?:senior|sr|staff|principal|בכיר(?:ה)?)(?= |$)/],
  ['mid', /(?:^| )(?:mid level|midlevel|intermediate|דרג ביניים)(?= |$)/],
  ['junior', /(?:^| )(?:junior|jr|entry level|new (?:college )?grad(?:uate)?|graduate(?: engineer| developer)?|גוניור|בוגר(?:ת)? טרי(?:ה|יה)?|מתחיל(?:ה)?)(?= |$)/],
  ['student', /(?:^| )(?:student(?:s)?|intern(?:ship)?|סטודנט(?:ית|ים|יות)?|מתמח(?:ה|ים|ות)|התמחות)(?= |$)/],
  ['manager', /(?:^| )(?:manager|מנהל(?:ת)?)(?= |$)/],
] as const;
type Level = (typeof levels)[number][0];
const levelOf = (title: string) => levels.find(([, re]) => re.test(title))?.[0];
const noExperience = /(?:^| )(?:no (?:prior )?experience(?: (?:required|needed|necessary)(?= |$)|$)|without experience(?= |$)|ללא ניסיון|בלי ניסיון)(?= |$)/;
const standaloneStudent = /^(?:(?:working |university |college )?student(?: position| job| role)?|סטודנט(?:ית|ים|יות)?|משרת סטודנט(?:ית|ים|יות)?|משרות סטודנט(?:ית|ים|יות)?|משרה לסטודנט(?:ית|ים|יות)?)$/;
const exactlyIntern = /^(?:intern|internship|intern position|התמחות|מתמח(?:ה|ים|ות))$/;
const studentAliases = ['Student Position', 'Working Student', 'משרת סטודנט'];
const stopWords = new Set(['manager', 'senior', 'junior', 'lead', 'head', 'director', 'of', 'the', 'and', 'for', 'in', 'a', 'an', 'team', 'מנהל', 'מנהלת']);

function analyzeQuery(input: string, city: string) {
  let role = norm(input).replace(/^(?:(?:i am |im )?(?:looking|searching) for |find me |show me |i want |(?:אני )?מחפש(?:ת)? עבודה (?:כ|ב) *|(?:אני )?מחפש(?:ת)? )/, '');
  role = role.replace(/^(?:an? |the )/, '').replace(/^(?:jobs? (?:for|as) |משרה (?:בתור |כ)|משרות (?:בתור |כ)|עבודה (?:בתור |כ))/, '');
  role = role.replace(/(?: in israel| בישראל)$/, '').trim();
  // Parse unambiguous suffixes only. A separately chosen city remains a hard
  // filter; a contradictory typed city cannot silently override that filter.
  let typedCity = '';
  const location = role.match(/^(.*?) (?:in|near) (.+)$/);
  if (location && israelCities.includes(location[2])) { role = location[1]; typedCity = location[2]; }
  else {
    const heCity = [...CITY_GROUPS.flat(), ...ISRAEL_CITIES].find(name => /[\u05d0-\u05ea]/.test(name) && role.endsWith(` ב${name}`));
    if (heCity) { role = role.slice(0, -heCity.length - 2); typedCity = heCity; }
  }
  if (/^סטודנט(?:ית)? /u.test(role) && !standaloneStudent.test(role)) {
    // The two common field-degree phrases specify both student and software.
    role = role.replace(/^סטודנט(?:ית)? (?:ל)?(?:מדעי המחשב|הנדסת תוכנה)$/, 'student software development');
  }
  role = role.replace(/ (?:jobs?|positions?|roles?)$/, match => /(?:student|intern)$/.test(role.slice(0, -match.length)) ? match : '').trim();
  return { role, city: city.trim() || typedCity, typedCity };
}

type Match = { tier: 1 | 2; direct: boolean; score: number };
const direct = (score: number): Match => ({ tier: 1, direct: true, score });
const related = (score: number, tier: 1 | 2 = 1): Match => ({ tier, direct: false, score });
const compact = (terms: string[]) => [...new Set(terms.map(norm).filter(Boolean))];

function compileRole(input: string, role: string): { alternatives: string[]; match: (title: string) => Match | null } {
  // Parse a level once, before testing each posting. Exact aliases such as HR
  // Director or Operations Manager retain their full role and rank together.
  const explicit = levels.find(([, re]) => re.test(role));
  const queryLevel = role === 'executive' ? 'executive' : explicit?.[0];
  const withoutLevel = explicit ? role.replace(explicit[1], ' ').trim().replace(/^of /, '') : role === 'executive' ? '' : role;
  const family = familyByAlias.get(role) ?? (queryLevel !== 'manager' ? familyByAlias.get(withoutLevel) : undefined);
  const executiveHr = isExecutiveHrSearch(role);
  const student = standaloneStudent.test(role);
  const intern = exactlyIntern.test(role);
  const noExp = noExperience.test(role);
  const noExpRole = noExp ? role.replace(noExperience, ' ').trim().replace(/^(?:jobs?|positions?|משרה|משרות|עבודה)$/, '') : '';
  const noExpFamily = noExpRole ? familyByAlias.get(noExpRole) : undefined;
  const rawAliases = executiveHr ? linkedInRoleTerms(role) : family?.direct || noExpFamily?.direct || (role ? [...linkedInRoleTerms(role), role] : []);
  const base = queryLevel && !family && !noExp && queryLevel !== 'manager' ? withoutLevel : role;
  const aliases = compact(family || noExp ? (noExp ? (noExpRole ? [...(noExpFamily?.direct || []), noExpRole] : []) : rawAliases) : [...rawAliases, base]);
  const neighbors = family ? family.normalizedRelated : compact(suggestedRoleAlternatives(role)).filter(term => term !== 'pm');
  const loose = compact([...aliases, ...neighbors]).map(term => term.split(' ').filter(word => word.length > 2 && !stopWords.has(word))).filter(words => words.length >= 2);
  const aliasOriginals = family?.displayNames ?? [];
  const suggestions = student ? studentAliases : [...aliasOriginals, ...(family?.related || suggestedRoleAlternatives(input))];
  // Alternative links must not discard an explicit rank/no-experience requirement.
  const aliasesKeepLevel = familyByAlias.get(role) || student || !queryLevel;
  const alternatives = [...new Map(suggestions.filter(suggestion => norm(suggestion) !== norm(input) && norm(suggestion) !== role && !noExp && aliasesKeepLevel).map(suggestion => [norm(suggestion), suggestion])).values()].slice(0, 6);
  return { alternatives, match: title => {
    const titleLevel = queryLevel || student || intern ? levelOf(title) : undefined;
    if (executiveHr) return titleLevel === 'executive' && matchesExecutiveHrTitle(title) ? direct(100) : null;
    if (student) return titleLevel === 'student' && standaloneStudentEvidence.test(title) ? direct(100) : null;
    if (intern) return titleLevel === 'student' && internEvidence.test(title) ? direct(100) : null;
    if (noExp && !noExperience.test(title)) return null;
    // Reject senior/lead/manager conflicts in an explicitly early-career query,
    // and do not relabel unknown jobs as senior, mid-level, or entry-level.
    if (queryLevel && queryLevel !== 'manager' && titleLevel !== queryLevel) return null;
    if (queryLevel === 'manager' && (titleLevel === 'executive' || titleLevel === 'director') && !has(title, role)) return null;
    if (queryLevel === 'junior' && family && softwareFamily(family) && juniorSoftware.test(title)) return direct(93);
    if ((!base && queryLevel) || (noExp && !noExpRole)) return direct(100);
    if (family?.reject?.test(title)) return null;
    // English Manager, Department and Hebrew title variants listed above count
    // when equivalent; lexical co-occurrence or a neighboring department does not.
    const primary = aliases.filter(term => has(title, term));
    if (family?.prefix && primary.length) {
      const stripped = title.replace(/^(?:(?:senior|junior|global|regional) )+/, '');
      return primary.some(term => stripped === term || stripped.startsWith(`${term} `)) ? direct(100) : related(58);
    }
    if (primary.length) {
      const exactPhrase = title === role || title === withoutLevel || primary.some(term => title === term);
      return direct(exactPhrase ? 100 : 94);
    }
    if (neighbors.some(term => has(title, term))) return related(65);
    if (loose.some(words => words.every(word => has(title, word)))) return related(35, 2);
    return null;
  } };
}
const standaloneStudentEvidence = /(?:^| )(?:working student|university student|college student|student (?:position|job|role|intern|internship|temp)|משרת סטודנט(?:ית|ים|יות)?|סטודנט(?:ית|ים|יות)? ל(?:תואר|הנדסה|מדעי|תוכנה))(?= |$)|(?:^| )(?:students?|סטודנט(?:ית|ים|יות)?)(?: at .*)?$/;
const internEvidence = /(?:^| )(?:intern(?:ship)?|התמחות|מתמח(?:ה|ים|ות))(?= |$)/;
const juniorSoftware = /\b(?:software (?:(?:development )?engineer|developer)|(?:backend|front ?end|full ?stack|react|python) developer|firmware sw engineer|c# software developer|junior developer|jr developer)\b|(?:^| )(?:מהנדס(?:ת)? תוכנה|מפתח(?:ת)? תוכנה)(?= |$)/;
const softwareFamily = (family: typeof compiledFamilies[number]) => family.names.some(term => /^(?:software (?:engineer|developer|development)|פיתוח תוכנה)$/.test(term));

function workModeOf(title: string, location: string, rawTitle: string): IndexWorkMode {
  const evidence = `${title} ${location}`;
  // Ignore semantic uses such as 'Remote Sensing Engineer'. Remote in a
  // location field is explicit; title-only evidence needs a whole qualifier.
  const remote = (has(location, 'remote') && !has(location, 'not remote')) || /(?:[([]\s*remote(?:\s+only)?\s*[)\]]|\s[-–—]\s*remote)\s*$/i.test(rawTitle) || /(?:^| )(?:fully remote|remote only|remote work|work from home|עבודה מרחוק)(?= |$)/.test(evidence);
  const hybrid = has(location, 'hybrid') || /(?:^| )(?:hybrid work|hybrid role|היברידי(?:ת)?|עבודה היברידית)(?= |$)/.test(evidence) || /(?:^| )hybrid$/.test(title);
  const onsite = /(?:^| )(?:on site|onsite|office only|עבודה מהמשרד)(?= |$)/.test(evidence);
  if (Number(remote) + Number(hybrid) + Number(onsite) > 1) return 'unknown';
  return remote ? 'remote' : hybrid ? 'hybrid' : onsite ? 'onsite' : 'unknown';
}

function cityAliases(city: string) {
  const normalized = norm(city);
  return CITY_GROUPS.find(group => group.some(alias => norm(alias) === normalized))?.map(norm) ?? [normalized];
}
function cityMatches(normalizedCity: string, aliases: string[]) {
  // Match actual city evidence, not a city-named administrative district or
  // parenthetical area qualifier. Country-only remote postings do not assert a city.
  return aliases.some(alias => has(prepCity(normalizedCity), alias));
}
const atsDomains = ['boards.greenhouse.io', 'job-boards.greenhouse.io', 'jobs.lever.co', 'jobs.eu.lever.co', 'comeet.co', 'comeet.com', 'jobs.ashbyhq.com', 'myworkdayjobs.com'];
function jobUrl(value: string) {
  try {
    const url = new URL(value);
    if (url.protocol !== 'https:' || url.username || url.password || url.port || url.pathname === '/') return null;
    const branded = !atsDomains.some(domain => url.hostname === domain || url.hostname.endsWith(`.${domain}`));
    // Only strip tracking; job IDs such as gh_jid or requisition remain part of identity.
    for (const key of Array.from(url.searchParams.keys())) if (/^utm_|^(?:source|ref|referrer|tracking|gh_src|fbclid|gclid)$/i.test(key)) url.searchParams.delete(key);
    url.searchParams.sort();
    url.hash = '';
    const domain = url.hostname === 'boards.greenhouse.io' ? 'job-boards.greenhouse.io' : url.hostname;
    return { key: domain + url.pathname.replace(/\/$/, '') + url.search, branded };
  } catch { return null; }
}
function postingFingerprint(job: IndexedJob, location: string) {
  const city = CITY_GROUPS.find(aliases => cityMatches(location, aliases.map(norm)))?.[0];
  const locality = city || location;
  return [norm(job.company), norm(job.title), locality].join('|');
}

export function searchIsraelJobs(index: IsraelJobsIndex, criteria: IndexCriteria): IndexResults {
  const input = criteria.role.trim();
  const intent = analyzeQuery(input, criteria.city || '');
  const compiled = compileRole(input, intent.role);
  const empty: IndexResults = { total: 0, companies: 0, directTotal: 0, relatedTotal: 0, alternatives: compiled.alternatives, effectiveCity: intent.city, jobs: [] };
  if ((!input && !criteria.since && !criteria.postedSince) || (input && !intent.role)) return empty;
  const cutoff = criteria.since ? (criteria.now ?? Date.parse(index.generatedAt)) - SINCE_MS[criteria.since] : 0;
  const now = criteria.now ?? Date.parse(index.generatedAt);
  const postedCutoff = criteria.postedSince ? now - SINCE_MS[criteria.postedSince] : null;
  const city = intent.city ? cityAliases(intent.city) : [];
  const typed = intent.typedCity ? cityAliases(intent.typedCity) : [];
  const companyQuery = criteria.includeExactCompany ? norm(input) : '';
  const failed = new Set(index.unavailableBoards);
  const found: { job: IndexMatch; score: number; fresh: number; urlKey: string; branded: boolean; fingerprint: string }[] = [];
  for (const job of index.jobs) {
    const confirmed = criteria.availabilityById?.get(job.id);
    if (confirmed === 'not-published') continue;
    if (!isIsraelLocation(job.location)) continue;
    const normalizedLocation = norm(job.location);
    if (city.length || typed.length) {
      const eligibleLocations = splitLocalities(job.location).map(norm).filter(israelLocation);
      if ((city.length && !eligibleLocations.some(location => cityMatches(location, city)))
        || (typed.length && !eligibleLocations.some(location => cityMatches(location, typed)))) continue;
    }
    const fresh = jobFreshAt(job);
    if (cutoff && fresh < cutoff) continue;
    if (postedCutoff !== null) {
      const posted = Date.parse(job.postedAt || '');
      if (!Number.isFinite(posted) || !Number.isFinite(postedCutoff) || posted < postedCutoff || posted > now) continue;
    }
    const title = norm(job.title);
    const exactCompany = companyQuery && norm(job.company) === companyQuery;
    const match = !input || exactCompany ? direct(100) : compiled.match(title);
    if (!match || (criteria.exact && match.tier === 2)) continue;
    const seniority = levelOf(title) || 'unknown';
    const workMode = workModeOf(title, normalizedLocation, job.title);
    const experience = noExperience.test(title) ? 'no-experience' : 'unknown';
    if ((criteria.seniority && criteria.seniority !== seniority) || (criteria.workMode && criteria.workMode !== workMode)
      || (criteria.experience && criteria.experience !== experience)) continue;
    const destination = jobUrl(job.url);
    if (!destination) continue;
    const board = job.id.split(':', 2).join(':');
    const availability = confirmed || (failed.has(board) ? 'unknown' : 'indexed');
    found.push({ job: { ...job, direct: match.direct, tier: match.tier, availability, seniority, workMode, experience }, score: match.score,
      fresh, urlKey: destination.key, branded: destination.branded, fingerprint: postingFingerprint(job, normalizedLocation) });
  }
  const statusWeight = { published: 2, indexed: 1, unknown: 0 };
  found.sort((a, b) => Number(b.job.direct) - Number(a.job.direct) || b.score - a.score
    || statusWeight[b.job.availability] - statusWeight[a.job.availability]
    || b.fresh - a.fresh || Number(b.branded) - Number(a.branded) || a.job.id.localeCompare(b.job.id));
  const duplicates = new Map<string, Map<IndexedJob['provider'], Set<string>>>();
  for (const entry of found) {
    const providers = duplicates.get(entry.fingerprint) || new Map();
    const destinations = providers.get(entry.job.provider) || new Set<string>();
    destinations.add(entry.urlKey); providers.set(entry.job.provider, destinations); duplicates.set(entry.fingerprint, providers);
  }
  const idSeen = new Set<string>(), urlSeen = new Set<string>(), crossSourceSeen = new Set<string>();
  // Pick the employer's own destination for duplicate copies when it is at
  // least as well verified. Never switch a fresher/confirmed duplicate to a
  // link from an unreachable feed. Same-board requisitions stay distinct.
  const preferred = new Map<string, (typeof found)[number]>();
  for (const entry of found) {
    if (!entry.branded) continue;
    const prev = preferred.get(entry.fingerprint);
    if (!prev) preferred.set(entry.fingerprint, entry);
  }
  const unique: IndexMatch[] = [];
  for (const entry of found) {
    const providers = duplicates.get(entry.fingerprint);
    const crossSource = !!providers && providers.size > 1 && Array.from(providers.values()).every(ids => ids.size === 1);
    if (crossSource && crossSourceSeen.has(entry.fingerprint)) continue;
    const branded = crossSource ? preferred.get(entry.fingerprint) : undefined;
    const chosen = branded && statusWeight[branded.job.availability] >= statusWeight[entry.job.availability] ? branded : entry;
    if (idSeen.has(chosen.job.id) || urlSeen.has(chosen.urlKey)) continue;
    idSeen.add(chosen.job.id); urlSeen.add(chosen.urlKey);
    if (crossSource) crossSourceSeen.add(entry.fingerprint);
    unique.push(chosen.job);
  }
  const directTotal = unique.filter(job => job.direct).length;
  return { ...empty, total: unique.length, companies: new Set(unique.map(job => norm(job.company))).size, directTotal,
    relatedTotal: unique.length - directTotal, jobs: unique.slice(0, Math.min(criteria.exact ? 5000 : 50, Math.max(1, criteria.limit ?? 12))) };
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
