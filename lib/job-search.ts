import {canonicalRoleInput,executiveHrSearchTerms,isExecutiveHrSearch} from './role-intent.ts';
import {analyticsCountryCode, countryFromCode} from './country-options.ts';
type Language = "he" | "en";

export type SearchProfile = {
  role: string;
  filterRole: string;
  alternativeRoles?: string;
  location: string;
  country: string;
  radius: string;
  skills: string;
  skillsMode?: "preference" | "required";
  lastSearchedAt?: string;
  seniority: string;
  workModel: string;
  employmentType: string;
  datePosted: string;
  industry: string;
  exclude: string;
};

export type SearchOutcome = "unreviewed" | "found" | "none";

export type JobSearchSource = {
  id: "linkedin" | "indeed" | "google";
  name: string;
  emoji: string;
  featured: boolean;
  freshness: string;
  accuracy: string;
  query: string;
  description: string;
  url: string;
  directUrl?: string;
  applied: string[];
  notApplied: string[];
};


export const emptySearchProfile: SearchProfile = { role: "", filterRole: "", location: "", country: "", radius: "25", skills: "", skillsMode: "preference", seniority: "", workModel: "", employmentType: "Full-time", datePosted: "Past week", industry: "", exclude: "" };
const supplyChainSkillSuggestions = ["Inventory management", "Demand planning", "Procurement", "Logistics", "S&OP", "ERP", "Supplier management", "Warehouse operations", "Forecasting"];
const hrSkillSuggestions = ["Business partnering", "Talent management", "Employee relations", "Organizational development", "Change management", "Workforce planning", "Coaching", "HR analytics", "People strategy", "Recruitment", "Compensation & benefits", "Labor law"];

/** An explicit public search starts without hidden filters from an older workspace search. */
export function publicSearchHandoffProfile(role: string, country: string, city: string, searchedAt?: string): SearchProfile {
  return { ...emptySearchProfile, role: canonicalRoleInput(role.trim()).slice(0, 80), country: country.trim().slice(0, 80),
    ...(searchedAt && Number.isFinite(Date.parse(searchedAt)) ? { lastSearchedAt: new Date(searchedAt).toISOString() } : {}),
    location: city.trim().slice(0, 80), employmentType: "", datePosted: "Any time", radius: "" };
}

/** Sharing intentionally carries only public search criteria, never current-page parameters. */
export function publicSearchSharePath(role: string, country: string, city: string, language: Language) {
  return `/find?${new URLSearchParams({ q: role.trim().slice(0, 80), country: country.trim().slice(0, 80), city: city.trim().slice(0, 80), lang: language })}#search-sources`;
}

export function readPublicSearchHandoff(params: URLSearchParams) {
  if (params.get("workspace") !== "1" || !params.get("findRole")?.trim()) return null;
  return {
    profile: publicSearchHandoffProfile(params.get("findRole") || "", params.get("findCountry") || "", params.get("findCity") || "", params.get("findSearchedAt") || undefined),
    language: params.get("findLang") === "en" ? "en" as const : "he" as const,
  };
}

export function normalizeSearchText(value: string) {
  return value.trim().replace(/\s+/g, " ");
}

// Resolve explicit country aliases only for provider routing. Keep the user's
// original country/city text in queries and summaries; never infer geography.
export function providerCountry(country: string) {
  const aliases: Record<string, string> = {
    "ישראל": "Israel", "הולנד": "Netherlands", "גרמניה": "Germany",
    "צרפת": "France", "ספרד": "Spain", "פורטוגל": "Portugal",
    "בלגיה": "Belgium", "קנדה": "Canada", "בריטניה": "United Kingdom",
    "אירלנד": "Ireland", "אוסטרליה": "Australia", "איטליה": "Italy",
    "הממלכה המאוחדת": "United Kingdom", 'ארצות הברית': "United States",
  };
  const clean = normalizeSearchText(country);
  const canonical = ["Israel", "Netherlands", "Germany", "France", "Spain", "Portugal", "Belgium", "Canada", "United Kingdom", "United States", "Ireland", "Australia", "Italy"];
  const known = aliases[clean] || canonical.find(value => value.toLowerCase() === clean.toLowerCase());
  if (known) return known;
  // A two-letter ISO code names the same market. Resolving it here means ?country=IL reaches the
  // Israeli index, il.indeed.com and the Hebrew-term rule instead of being read as an unknown place.
  const fromCode = clean.length === 2 ? countryFromCode(clean) : "";
  return fromCode || clean;
}

// Indeed serves each country from its own regional site, and only there does it keep the location you
// asked for. On www.indeed.com a foreign location comes back as US jobs while the header still names the
// country you typed: verified on 2 Jan 2027, location Austria returned Los Angeles, Bellevue WA and
// Cupertino, while at.indeed.com with the same query returned Wien and Graz. This set is the regional
// sites a live fetch answered; a country without one gets no Indeed link rather than a US page.
const INDEED_REGIONAL_CODES = new Set("ae at au be br ca ch cz de dk es fi fr gr hk hu id ie il in it jp kr lu mx my nl no nz ph pl pt ro ru se sg th tr tw ua uk vn za".split(" "));
/**
 * Glassdoor answers with the visitor's own country rather than the one in the link: a Lisbon search came
 * back as "jobs in United States" from both the location parameter and the keyword form (verified 2 Jan
 * 2027, including a "Lisbon Falls, Maine" card). So it is only honest to offer when the country being
 * searched is the country the visitor is in. When we cannot tell where the visitor is (no geo header,
 * which is every host but Vercel), the link stays, with the caveat that tells the reader to check the
 * location at the destination.
 */
export function glassdoorOffered(searchCountry: string, visitorCountry: string) {
  const market = providerCountry(searchCountry);
  const visitor = providerCountry(visitorCountry);
  if (!market || !visitor) return true;
  return market === visitor;
}

export function indeedDomainFor(country: string) {
  const market = providerCountry(country);
  if (market === "United States") return "www.indeed.com";
  const raw = (analyticsCountryCode(market) || "").toLowerCase();
  const code = raw === "gb" ? "uk" : raw;
  return code && INDEED_REGIONAL_CODES.has(code) ? `${code}.indeed.com` : "";
}


export function sanitizeSearchProfile(profile: SearchProfile): SearchProfile {
  return {
    ...profile,
    role: canonicalRoleInput(normalizeSearchText(profile.role)),
    alternativeRoles: selectedRoleAlternatives(profile).join(", "),
    filterRole: normalizeSearchText(profile.filterRole),
    location: normalizeSearchText(profile.location),
    country: normalizeSearchText(profile.country),
    radius: normalizeSearchText(profile.radius),
    skills: profile.skills.split(",").map(normalizeSearchText).filter(Boolean).join(", "),
    skillsMode: profile.skillsMode === "required" ? "required" : "preference",
    seniority: normalizeSearchText(profile.seniority),
    workModel: normalizeSearchText(profile.workModel),
    employmentType: normalizeSearchText(profile.employmentType),
    datePosted: normalizeSearchText(profile.datePosted),
    industry: normalizeSearchText(profile.industry),
    exclude: profile.exclude.split(",").map(normalizeSearchText).filter(Boolean).join(", "),
  };
}

export function normalizedSearchProfile(profile: SearchProfile) {
  const clean = sanitizeSearchProfile(profile);
  const city = clean.location;
  const location = [city, clean.country].filter(Boolean).join(", ");
  return { ...clean, location, city };
}

export function migrateSearchProfile(stored: Partial<SearchProfile>): SearchProfile {
  const merged = { ...emptySearchProfile, ...stored };
  const role = normalizeSearchText(merged.role);
  return sanitizeSearchProfile({
    ...merged,
    filterRole: merged.filterRole || role,
  });
}

export function changeSearchRole(profile: SearchProfile, role: string): SearchProfile {
  return { ...profile, role, alternativeRoles: "", filterRole: profile.filterRole || profile.role || role };
}

export function searchPreferencesNeedReview(profile: SearchProfile) {
  return Boolean(profile.skills || profile.seniority || profile.industry || profile.exclude)
    && normalizeSearchText(profile.role).toLocaleLowerCase() !== normalizeSearchText(profile.filterRole).toLocaleLowerCase();
}

export function linkedInDistanceFromKilometers(radius: string) {
  const kilometers = Number(radius);
  if (!Number.isFinite(kilometers) || kilometers <= 0) return "";
  return String(Math.max(1, Math.round(kilometers / 1.609344)));
}

export function linkedInRoleTerms(role: string) {
  const executiveHr=executiveHrSearchTerms(role);if(executiveHr)return executiveHr;
  const cleanRole = normalizeSearchText(role).replace(/["“”]/g, "");
  const normalizedRole = cleanRole.toLocaleLowerCase();
  const translations: Record<string, string> = {
    "מנהל שרשרת אספקה": "Supply Chain Manager", "מנהלת שרשרת אספקה": "Supply Chain Manager",
    "מנהל גיוס": "Recruitment Manager", "מנהלת גיוס": "Recruitment Manager",
    "מפתח תוכנה": "Software Developer", "מפתחת תוכנה": "Software Developer",
    "מהנדס תוכנה": "Software Engineer", "מהנדסת תוכנה": "Software Engineer",
    "אנליסט נתונים": "Data Analyst", "אנליסטית נתונים": "Data Analyst",
    "מנהל מוצר": "Product Manager", "מנהלת מוצר": "Product Manager",
    "מנהל פרויקט": "Project Manager", "מנהלת פרויקט": "Project Manager",
    "מנהל פרויקטים": "Project Manager", "מנהלת פרויקטים": "Project Manager",
    "מנהל משאבי אנוש": "HR Manager", "מנהלת משאבי אנוש": "HR Manager",
    "יועץ משפטי": "Legal Counsel", "יועצת משפטית": "Legal Counsel",
    "עורך דין": "Attorney", "עורכת דין": "Attorney",
    "חוקר": "Researcher", "חוקרת": "Researcher",
    "מנתח נתונים": "Data Analyst", "מנתחת נתונים": "Data Analyst",
    "בודק תוכנה": "QA", "בודקת תוכנה": "QA", "בדיקות תוכנה": "QA",
    "רו״ח": "Accountant", 'רו"ח': "Accountant", "רואה חשבון": "Accountant", "רואת חשבון": "Accountant",
    "חשבונאי": "Accountant", "חשבונאית": "Accountant",
    "מנהל חשבונות": "Bookkeeper", "מנהלת חשבונות": "Bookkeeper",
    "מעצב גרפי": "Graphic Designer", "מעצבת גרפית": "Graphic Designer",
    "רכז גיוס": "Recruiter", "רכזת גיוס": "Recruiter",
    "איש מכירות": "Sales Representative", "אשת מכירות": "Sales Representative",
    "נציג מכירות": "Sales Representative", "נציגת מכירות": "Sales Representative",
    "מנהל מכירות": "Sales Manager", "מנהלת מכירות": "Sales Manager",
    "נציג שירות לקוחות": "Customer Service", "נציגת שירות לקוחות": "Customer Service",
    "מנהל רכש": "Procurement Manager", "מנהלת רכש": "Procurement Manager",
    "מהנדס חשמל": "Electrical Engineer", "מהנדסת חשמל": "Electrical Engineer",
    "מהנדס מכונות": "Mechanical Engineer", "מהנדסת מכונות": "Mechanical Engineer",
    "טכנאי": "Technician", "טכנאית": "Technician",
  };
  const terms = [cleanRole, translations[cleanRole] || ""];

  if (/\b(senior\s+)?hr\s*business\s+partner\b|\b(senior\s+)?hrbp\b|\b(senior\s+)?human\s+resources\s+business\s+partner\b/.test(normalizedRole)) {
    const senior = /\bsenior\b/.test(normalizedRole);
    terms.push(
      senior ? "Senior HRBP" : "HRBP",
      senior ? "Senior Human Resources Business Partner" : "Human Resources Business Partner",
    );
  }

  return Array.from(new Set(terms.filter(Boolean)));
}

// Suggestions are opt-in: adjacent roles can have different responsibilities.
export function suggestedRoleAlternatives(role: string): string[] {
  const families = [
    ["Supply Chain Director", "Director of Supply Chain", "Head of Supply Chain"],
    ["Supply Chain Manager", "מנהל שרשרת אספקה", "מנהלת שרשרת אספקה", "Supply Chain Planner", "Procurement Manager", "Procurement", "Logistics Manager"],
    ["Global Planning Director", "Director of Planning", "Head of Planning", "S&OP Director"],
    ["HR Business Partner", "HRBP", "Human Resources Business Partner", "People Business Partner", "People Partner", "Talent Acquisition", "HR Operations", "Recruiter"],
    ["Senior HR Business Partner", "Senior HRBP", "Senior Human Resources Business Partner", "Senior People Business Partner"],
    ["Talent Acquisition Manager", "Recruitment Manager", "Recruiting Manager", "מנהל גיוס", "מנהלת גיוס"],
    ["Software Engineer", "Software Developer", "מפתח תוכנה", "מפתחת תוכנה"],
    ["Data Analyst", "אנליסט נתונים", "אנליסטית נתונים"],
    ["Data Scientist", "Data Science", "מדען נתונים", "מדענית נתונים", "Machine Learning Engineer", "Data Engineer"],
    ["Legal Counsel", "יועץ משפטי", "יועצת משפטית", "Counsel", "General Counsel", "Corporate Counsel", "Attorney", "עורך דין", "עורכת דין", "Legal Advisor"],
    ["Researcher", "חוקר", "חוקרת", "חוקר ראייה וקוגניציה", "חוקרת ראייה וקוגניציה", "חוקר ראייה", "Research Scientist", "Research Engineer", "Computer Vision Researcher", "Vision Researcher", "Applied Researcher"],
    // Owner request 2026-12-10 (Matan): expand the search for a project-manager subscriber
    // ("הרחב את החיפוש עבורה"). Project and program management only; team-lead titles were
    // reviewed and left out - on the approved boards they are engineering management, not PM.
    ["Project Manager", "מנהל פרויקט", "מנהלת פרויקט", "מנהל פרויקטים", "מנהלת פרויקטים", "Program Manager", "PM", "Project Lead", "Program Lead"],
  ];
  const normalized = normalizeSearchText(role).toLocaleLowerCase();
  return (families.find(terms => terms.some(term => term.toLocaleLowerCase() === normalized)) || [])
    .filter(term => term.toLocaleLowerCase() !== normalized);
}

export function selectedRoleAlternatives(profile: Pick<SearchProfile, "role" | "alternativeRoles">): string[] {
  const primary = normalizeSearchText(profile.role).toLocaleLowerCase();
  const seen = new Set([primary]);
  return (profile.alternativeRoles || "").split(",").map(term => normalizeSearchText(term).replace(/["“”]/g, ""))
    .filter(term => { const key = term.toLocaleLowerCase(); if (!term || seen.has(key)) return false; seen.add(key); return true; }).slice(0, 4);
}

const HEBREW_SCRIPT = /[\u0590-\u05FF]/;

/** A search aimed at another market must not carry Hebrew role terms: they only match Hebrew
 *  postings, so they narrow the result set to nothing instead of widening it. Israel keeps both,
 *  because Israeli boards carry Hebrew and English titles side by side. */
export function roleTermsForMarket(terms: string[], country: string) {
  return providerCountry(country) === "Israel" ? terms : terms.filter(term => !HEBREW_SCRIPT.test(term));
}

function searchRoleTerms(profile: SearchProfile) {
  return roleTermsForMarket([...new Set([...linkedInRoleTerms(profile.role), ...selectedRoleAlternatives(profile)])], profile.country);
}

export function linkedInKeywordQuery(profile: SearchProfile) {
  const quote = (value: string) => `"${value.replace(/["“”]/g, "").trim()}"`;
  const roleTerms = searchRoleTerms(profile);
  const roleQuery = roleTerms.length > 1
    ? `(${roleTerms.map(term=>isExecutiveHrSearch(profile.role)?quote(term):term).join(" OR ")})`
    : (roleTerms[0] || profile.role);
  const userExclusions = profile.exclude
    .split(",")
    .map((term) => normalizeSearchText(term).replace(/^-+/, ""))
    .filter(Boolean);
  const exclusions = Array.from(new Set(userExclusions));
  const skills = profile.skillsMode === "required" ? profile.skills.split(",").map(normalizeSearchText).filter(Boolean) : [];
  // LinkedIn's AI-powered search ignores the location URL parameter and applies the signed-in member's
  // own location, but it does read the query text. Naming the destination inside the keywords keeps the
  // search aimed at the market the visitor asked for; the location parameter stays for classic search.
  // Israel is left alone: there the member's own location is the market the visitor asked for.
  const market = providerCountry(profile.country);
  const location = normalizeSearchText(profile.location);
  const placeText = market === "Israel" ? ""
    : location.toLowerCase().includes(market.toLowerCase()) ? location
    : [location, market].filter(Boolean).join(" ");
  return [roleQuery, ...skills.map((term) => `AND ${quote(term)}`), ...exclusions.map((term) => `NOT ${quote(term)}`), placeText].filter(Boolean).join(" ");
}

export function nextSearchDateWindow(datePosted: string) {
  if (datePosted === "Past 24 hours") return "Past week";
  if (datePosted === "Past week") return "Past month";
  if (datePosted === "Past month") return "Any time";
  return datePosted;
}

export function skillSuggestionsForRole(role: string) {
  const normalizedRole = normalizeSearchText(role).toLocaleLowerCase();
  if (/software|developer|programmer|full.?stack|תוכנה|מתכנת|מפתח/.test(normalizedRole)) return ["JavaScript", "TypeScript", "Python", "React", "SQL", "Git", "Testing", "Cloud"];
  if (/data analyst|data analytics|אנליסט|מנתח.*נתונים/.test(normalizedRole)) return ["SQL", "Excel", "Python", "Power BI", "Tableau", "Statistics", "Data visualization"];
  if (/\bnurs(e|ing)\b|registered nurse|אח מוסמך|אחות|סיעוד/.test(normalizedRole)) return ["Patient care", "Clinical assessment", "Medication administration", "BLS", "Infection prevention", "Patient education"];
  if (/teacher|educator|teaching|מורה|הוראה|מחנכ/.test(normalizedRole)) return ["Lesson planning", "Classroom management", "Student assessment", "Differentiated instruction", "Learning technology"];
  if (/store manager|retail manager|מנהל.*חנות|מנהלת.*חנות/.test(normalizedRole)) return ["Store operations", "Team leadership", "Inventory management", "Customer service", "Merchandising", "Sales planning"];
  if (/graphic|visual designer|מעצב.*גרפי|מעצבת.*גרפי|עיצוב גרפי/.test(normalizedRole)) return ["Adobe Illustrator", "Photoshop", "InDesign", "Typography", "Brand identity", "Figma", "Print production"];
  if (/accountant|accounting|רואה חשבון|רואת חשבון|חשבונאות|מנהל.*חשבונות/.test(normalizedRole)) return ["Financial reporting", "Reconciliation", "Excel", "IFRS", "Tax", "Bookkeeping", "ERP"];
  if (/electrician|electrical technician|חשמלאי|חשמלאית/.test(normalizedRole)) return ["Electrical installation", "Troubleshooting", "Electrical safety", "Wiring diagrams", "Preventive maintenance", "Control panels"];
  if (/supply chain|procurement|logistics|inventory|warehouse|operations|שרשרת אספקה|רכש|לוגיסטיקה/.test(normalizedRole)) return supplyChainSkillSuggestions;
  if (/\bhr\b|hrbp|human resources|people|talent|employee|organizational|משאבי אנוש|גיוס|אנשים/.test(normalizedRole)) return hrSkillSuggestions;
  return [];
}

export function searchProfileChanged(current: SearchProfile, submitted: SearchProfile) {
  return JSON.stringify(sanitizeSearchProfile(current)) !== JSON.stringify(sanitizeSearchProfile(submitted));
}

export function broadenSearchProfile(profile: SearchProfile): SearchProfile {
  return sanitizeSearchProfile({ ...profile, ...(profile.datePosted !== "Any time" ? { datePosted: nextSearchDateWindow(profile.datePosted) } : Number(profile.radius) < 50 ? { radius: "50" } : profile.seniority ? { seniority: "" } : {}) });
}

export function patchSearchProfile(current: SearchProfile, patch: Partial<SearchProfile>): SearchProfile {
  return { ...current, ...patch, ...(patch.country !== undefined && patch.country !== current.country ? { location: "" } : {}) };
}

const jobLinkTrackingParams = new Set([
  "utm_source", "utm_medium", "utm_campaign", "utm_term", "utm_content", "utm_id",
  "utm_source_platform", "utm_creative_format", "utm_marketing_tactic",
  "gclid", "dclid", "fbclid", "msclkid",
]);

export function jobLinkIdentity(value: string) {
  let url: URL;
  try {
    url = new URL(value.trim());
  } catch {
    return null;
  }
  if (url.protocol !== "https:" && url.protocol !== "http:") return null;

  const host = url.hostname.toLowerCase().replace(/^www\./, "");
  // One LinkedIn posting has many country hosts, slugs and referral parameters.
  if (host === "linkedin.com" || host.endsWith(".linkedin.com")) {
    const posting = url.pathname.match(/^\/jobs\/view\/(?:[^/]*-)?(\d+)\/?$/);
    if (posting) return `https://www.linkedin.com/jobs/view/${posting[1]}`;
  }
  if (/(^|\.)indeed\.[a-z.]+$/.test(host)) {
    const posting = url.searchParams.get("jk");
    if (posting && /^[a-zA-Z0-9]+$/.test(posting)) return `https://www.indeed.com/viewjob?jk=${posting}`;
  }

  // Compare without tracking tags while keeping the saved source link intact.
  const params = url.searchParams;
  for (const name of new Set(params.keys())) {
    if (jobLinkTrackingParams.has(name.toLowerCase())) params.delete(name);
  }
  url.search = params.toString();
  return url.href;
}

export function captureJobLink(value: string) {
  const url = new URL(value.trim());
  if (!/^https?:$/.test(url.protocol)) throw new Error("Unsupported URL");
  const host = url.hostname.toLowerCase().replace(/^www\./, "");
  const pathname = url.pathname.replace(/\/+$/, "") || "/";
  // Search-result pages are not individual opportunities. Saving them as jobs
  // creates misleading tracker entries and prevents users from returning to a listing.
  const isLinkedInSearch = (host === "linkedin.com" || host.endsWith(".linkedin.com")) && (pathname === "/jobs/search" || pathname === "/jobs" || pathname === "/jobs/collections" || pathname.startsWith("/jobs/collections/"));
  const isIndeedSearch = /(^|\.)indeed\.[a-z.]+$/.test(host) && (pathname === "/jobs" || pathname === "/");
  const isGoogleSearch = (host === "google.com" || host.startsWith("google.") || host.endsWith(".google.com")) && (pathname === "/search" || pathname === "/");
  if (isLinkedInSearch || isIndeedSearch || isGoogleSearch) throw new Error("Search results URL is not a job listing");
  const linkedIn = host === "linkedin.com" || host.endsWith(".linkedin.com");
  const indeed = /(^|\.)indeed\.[a-z.]+$/.test(host);
  const companyCareerHosts = [
    "boards.greenhouse.io", "job-boards.greenhouse.io", "jobs.lever.co",
    "jobs.ashbyhq.com", "apply.workable.com",
  ];
  const boardParts = pathname.split("/").filter(Boolean);
  const isAtsBoard = (["boards.greenhouse.io", "job-boards.greenhouse.io", "jobs.lever.co", "jobs.eu.lever.co", "jobs.ashbyhq.com", "apply.workable.com"].includes(host) && boardParts.length <= 1)
    || (host.endsWith(".myworkdayjobs.com") && boardParts.length <= 2);
  if (isAtsBoard) throw new Error("Employer board URL is not a job listing");
  const companyCareers = companyCareerHosts.some((domain) => host === domain || host.endsWith(`.${domain}`)) || host.endsWith(".myworkdayjobs.com");
  return { jobUrl: url.toString(), source: linkedIn ? "LinkedIn" : indeed ? "Indeed" : companyCareers ? "Company careers" : "Other", company: "", role: "" };
}

export function googleJobSearch(profile: SearchProfile, language: Language = "en", options: { careerPages?: boolean; anyTime?: boolean } = {}) {
  const clean = normalizedSearchProfile(profile);
  const text = (value: string) => normalizeSearchText(value).replace(/["“”]/g, "");
  const quote = (value: string) => `"${text(value)}"`;
  const requiredSkills = clean.skillsMode === "required" ? clean.skills.split(",").filter(Boolean).map(quote) : [];
  const exclusions = clean.exclude.split(",").map(value => text(value).replace(/^-+/, "")).filter(Boolean).map(value => `-${quote(value)}`);
  const jobTerms = language === "he" ? "(jobs OR careers OR דרושים OR משרות)" : "(jobs OR careers OR hiring)";
  // General roles may match page text; executive HR needs a title match to avoid
  // jobs that merely report to a VP HR.
  // Location words are also unquoted because job boards format cities/countries differently.
  // Strict employer-hosted career platforms: no unrestricted careers/hiring OR branch.
  const careerTerms = '(site:jobs.lever.co OR site:jobs.eu.lever.co OR site:boards.greenhouse.io OR site:job-boards.greenhouse.io OR site:job-boards.eu.greenhouse.io OR site:jobs.ashbyhq.com OR site:myworkdayjobs.com OR site:apply.workable.com OR site:careers.smartrecruiters.com OR site:jobs.smartrecruiters.com OR site:comeet.com/jobs OR site:teamtailor.com OR site:recruitee.com OR site:bamboohr.com/careers OR site:jobs.jobvite.com)';
  const roleTerms = searchRoleTerms(clean);
  const executiveHr = isExecutiveHrSearch(clean.role);
  const roleQuery = executiveHr
    ? `(${roleTerms.map(value => `intitle:${quote(value)}`).join(" OR ")})`
    : roleTerms.length > 1 ? `(${roleTerms.map(quote).join(" OR ")})` : text(clean.role);
  // Prefer individual posting routes rather than LinkedIn/Indeed search-result pages.
  // This is a focused source set, not an exhaustive index of all employers.
  const postingTerms = "(site:linkedin.com/jobs/view/ OR site:job-boards.greenhouse.io OR site:boards.greenhouse.io OR site:jobs.lever.co OR site:jobs.ashbyhq.com OR site:apply.workable.com OR site:jobs.secrettelaviv.com/job/)";
  const sourceTerms = options.careerPages ? careerTerms : executiveHr ? postingTerms : jobTerms;
  const query = [roleQuery, sourceTerms, text(clean.city), text(clean.country), ...requiredSkills, text(clean.industry), text(clean.workModel), ...exclusions, options.careerPages ? "-site:linkedin.com -site:indeed.com -site:google.com -site:glassdoor.com -site:jobio.co.il -site:jobify360.co.il" : ""].filter(Boolean).join(" ");
  const params = new URLSearchParams({ q: query, hl: language === "he" ? "he" : "en" });
  // Observed Google Web filter (udm=web): text links instead of AI Overviews.
  params.set("udm", "web");
  const codes: Record<string, string> = { Netherlands: "nl", Israel: "il", "United Kingdom": "gb", Germany: "de", France: "fr", Spain: "es", Portugal: "pt", Belgium: "be", Canada: "ca", "United States": "us", Ireland: "ie", Australia: "au", Italy: "it" };
  if (codes[providerCountry(clean.country)]) params.set("gl", codes[providerCountry(clean.country)]);
  const age = ({ "Past 24 hours": "qdr:d", "Past week": "qdr:w", "Past month": "qdr:m" } as Record<string, string>)[clean.datePosted];
  if (age && !options.anyTime) params.set("tbs", age);
  return { query, url: `https://www.google.com/search?${params.toString()}` };
}

export function officialSearchUrl(profile: SearchProfile, language: Language = "en") {
  return googleJobSearch(profile, language, { careerPages: true, anyTime: true }).url;
}

export function localizedSearchFilter(value: string, language: Language) {
  if (language === "en") return value;
  return ({
    Low: "נמוכה", Medium: "בינונית", High: "גבוהה",
    "Company careers": "אתר החברה", "Company careers page": "אתר החברה",
    Netherlands: "הולנד", Israel: "ישראל", "United Kingdom": "בריטניה",
    Germany: "גרמניה", France: "צרפת", Spain: "ספרד", Portugal: "פורטוגל",
    Belgium: "בלגיה", "United States": "ארצות הברית", Canada: "קנדה", Other: "אחר",
    "Past 24 hours": "24 השעות האחרונות",
    "Past week": "השבוע האחרון",
    "Past month": "החודש האחרון",
    "Any time": "ללא הגבלת זמן",
    "Full-time": "משרה מלאה",
    "Part-time": "משרה חלקית",
    Contract: "חוזה",
    Temporary: "זמני",
    Internship: "התמחות",
    "Entry level": "דרגת כניסה",
    Associate: "עמית/ה",
    "Mid-Senior level": "דרגת ביניים–בכיר/ה",
    Director: "דירקטור/ית",
    Executive: "הנהלה בכירה",
    Remote: "מרחוק",
    Hybrid: "היברידי",
    "On-site": "באתר",
  } as Record<string, string>)[value] || value;
}

export function companyJobSearchRoute(profile: SearchProfile, company: string, routeIndex = 0, officialCareerUrl = "") {
  const clean = normalizedSearchProfile(profile);
  const freshness = clean.datePosted === "Past 24 hours" ? "r86400" : clean.datePosted === "Past week" ? "r604800" : clean.datePosted === "Past month" ? "r2592000" : "";
  const indeedDomain = indeedDomainFor(clean.country);
  const googleDomains: Record<string, string> = { Netherlands: "www.google.nl", Israel: "www.google.co.il", "United Kingdom": "www.google.co.uk", Germany: "www.google.de", France: "www.google.fr", Spain: "www.google.es", Portugal: "www.google.pt", Belgium: "www.google.be", Canada: "www.google.ca", "United States": "www.google.com", Ireland: "www.google.ie", Australia: "www.google.com.au", Italy: "www.google.it" };
  const indeedAge = clean.datePosted === "Past 24 hours" ? "1" : clean.datePosted === "Past week" ? "7" : clean.datePosted === "Past month" ? "30" : "";
  const provider = routeIndex % 3;

  if (provider === 0 && indeedDomain) {
    const query = encodeURIComponent(`${clean.role} "${company}"`);
    const location = encodeURIComponent(clean.location);
    const radius = clean.radius ? `&radius=${encodeURIComponent(clean.radius)}` : "";
    return {
      provider: `Indeed · ${company}`,
      url: `https://${indeedDomain}/jobs?q=${query}&l=${location}${radius}${indeedAge ? `&fromage=${indeedAge}` : ""}&sort=date`,
    };
  }

  if (provider === 1) {
    const officialDomain = officialCareerUrl ? new URL(officialCareerUrl).hostname : "";
    const siteFilter = officialDomain ? `site:${officialDomain}` : "";
    const query = [siteFilter, `"${clean.role}"`, `"${company}"`, clean.city ? `"${clean.city}"` : "", `"${clean.country}"`, "jobs"].filter(Boolean).join(" ");
    return {
      provider: officialDomain ? `Official-site results · ${company}` : `Web results · ${company}`,
      url: `https://${googleDomains[providerCountry(clean.country)] || "www.google.com"}/search?q=${encodeURIComponent(query)}`,
    };
  }

  const params = new URLSearchParams({
    keywords: `${clean.role} "${company}"`,
    location: clean.location,
    distance: linkedInDistanceFromKilometers(clean.radius),
    sortBy: "DD",
  });
  if (freshness) params.set("f_TPR", freshness);
  return {
    provider: `LinkedIn · ${company}`,
    url: `https://www.linkedin.com/jobs/search/?${params.toString()}`,
  };
}

export function searchFilterSummary(profile: SearchProfile, source: "linkedin" | "indeed" | "google", language: Language) {
  const he = language === "he";
  const applied: string[] = [];
  const notApplied: string[] = [];
  const add = (name: string, value: string, supported = true) => { if (value) (supported ? applied : notApplied).push(`${name}: ${value}`); };
  add(source === "google" ? (he ? "מילות התפקיד" : "Role keywords") : (he ? "ביטוי תפקיד (כולל חלופות מוצגות בשאילתה)" : "Role phrase (aliases shown in query)"), profile.role);
  add(he ? "טייטלים נוספים שנבחרו" : "Selected alternative titles", selectedRoleAlternatives(profile).join(", "));
  add(he ? "מיקום מבוקש" : "Requested location", [profile.location, localizedSearchFilter(profile.country, language)].filter(Boolean).join(", "));
  add(he ? "רדיוס" : "Radius", `${profile.radius} km`, source !== "google");
  add(he ? "מועד פרסום" : "Date posted", localizedSearchFilter(profile.datePosted, language), ["Past 24 hours", "Past week", "Past month", "Any time"].includes(profile.datePosted));
  add(he ? "סוג העסקה" : "Employment type", localizedSearchFilter(profile.employmentType, language), source !== "google" && ["Full-time", "Part-time", "Contract", "Temporary", "Internship"].includes(profile.employmentType));
  add(he ? "דרגה" : "Seniority", localizedSearchFilter(profile.seniority, language), source === "linkedin" && ["Entry level", "Associate", "Mid-Senior level", "Director", "Executive"].includes(profile.seniority));
  add(source === "linkedin" ? (he ? "מודל עבודה" : "Work model") : (he ? "מודל עבודה כמילת חיפוש" : "Work model as a keyword"), localizedSearchFilter(profile.workModel, language), ["Remote", "Hybrid", "On-site"].includes(profile.workModel));
  add(source === "google" ? (he ? "תחום כמילת חיפוש בלבד" : "Industry as a keyword only") : (he ? "תחום" : "Industry"), profile.industry, source === "google");
  add(profile.skillsMode === "required" ? (he ? "כישורים נדרשים במילות החיפוש" : "Required skills in keywords") : (he ? "כישורים להעדפה בלבד — לא מסוננים" : "Preferred skills — not filtered"), profile.skills, profile.skillsMode === "required");
  add(he ? "מילות החרגה" : "Exclusions", profile.exclude);
  return { applied, notApplied };
}

export function jobSearchSources(profile: SearchProfile, language: Language = "en"): JobSearchSource[] {
  const clean = normalizedSearchProfile(profile);
  const indeedDomain = indeedDomainFor(clean.country);
  const quote = (value: string) => `"${value.replace(/["“”]/g, "").trim()}"`;
  const skills = clean.skillsMode === "required" ? clean.skills.split(",").map(normalizeSearchText).filter(Boolean) : [];
  const exclusions = clean.exclude.split(",").map((term) => normalizeSearchText(term).replace(/^-+/, "")).filter(Boolean);
  const supplement = skills.map(quote);
  const negative = exclusions.map((term) => `-${quote(term)}`);
  const indeedRoles = searchRoleTerms(clean);
  const indeedRoleQuery = indeedRoles.length > 1 ? `(${indeedRoles.map(role => isExecutiveHrSearch(clean.role) ? quote(role) : role).join(" OR ")})` : (indeedRoles[0] || clean.role);
  const indeedQuery = [indeedRoleQuery, ...supplement.map((term) => `AND ${term}`), ...negative, clean.workModel ? `AND ${quote(clean.workModel)}` : ""].filter(Boolean).join(" ");
  const google = googleJobSearch(profile, language);
  const indeedAge = clean.datePosted === "Past 24 hours" ? "1" : clean.datePosted === "Past week" ? "7" : clean.datePosted === "Past month" ? "30" : "";
  const linkedInAge = clean.datePosted === "Past 24 hours" ? "r86400" : clean.datePosted === "Past week" ? "r604800" : clean.datePosted === "Past month" ? "r2592000" : "";
  const linkedInQuery = linkedInKeywordQuery(clean);
  const linkedInParams = new URLSearchParams({ keywords: linkedInQuery, location: clean.location, distance: linkedInDistanceFromKilometers(clean.radius), sortBy: "DD", origin: "JOB_SEARCH_PAGE_JOB_FILTER" });
  if (linkedInAge) linkedInParams.set("f_TPR", linkedInAge);
  const linkedInSeniority: Record<string, string> = { "Entry level": "2", Associate: "3", "Mid-Senior level": "4", Director: "5", Executive: "6" };
  const linkedInEmployment: Record<string, string> = { "Full-time": "F", "Part-time": "P", Contract: "C", Temporary: "T", Internship: "I" };
  const linkedInWorkModel: Record<string, string> = { "On-site": "1", Remote: "2", Hybrid: "3" };
  if (linkedInSeniority[clean.seniority]) linkedInParams.set("f_E", linkedInSeniority[clean.seniority]);
  if (linkedInEmployment[clean.employmentType]) linkedInParams.set("f_JT", linkedInEmployment[clean.employmentType]);
  if (linkedInWorkModel[clean.workModel]) linkedInParams.set("f_WT", linkedInWorkModel[clean.workModel]);
  const indeedEmployment: Record<string, string> = { "Full-time": "fulltime", "Part-time": "parttime", Contract: "contract", Temporary: "temporary", Internship: "internship" };
  const indeedParams = new URLSearchParams({ q: indeedQuery, l: clean.location });
  if (clean.radius) indeedParams.set("radius", clean.radius);
  if (indeedAge) indeedParams.set("fromage", indeedAge);
  if (indeedEmployment[clean.employmentType]) indeedParams.set("jt", indeedEmployment[clean.employmentType]);
  const freshnessLabel = language === "he"
    ? ({ "Past 24 hours": "24 השעות האחרונות", "Past week": "השבוע האחרון", "Past month": "החודש האחרון", "Any time": "ללא הגבלת זמן" }[clean.datePosted] || clean.datePosted)
    : clean.datePosted;
  const sentSummary = `${quote(clean.role)} · ${clean.location || clean.country} · ${freshnessLabel}`;
  return [
    { id: "linkedin", name: "LinkedIn", emoji: "in", featured: true, freshness: freshnessLabel, accuracy: sentSummary, query: linkedInQuery, description: language === "he" ? "הקישור שולח את ביטוי התפקיד, המיקום והמסננים המפורטים כאן, והמיקום מופיע גם בתוך טקסט החיפוש כדי שחיפוש העבודה מבוסס AI של LinkedIn לא ידרוס אותו. בדקו את התפקיד והמיקום בכל מודעה: אם הכותרת מציגה מיקום אחר, הוסיפו את היעד בתיבת החיפוש." : "The link sends the role phrase, location and filters listed here, and the place is also written into the search text so LinkedIn's AI-powered job search does not override it. Check the role and location in each listing: if the header shows a different location, add the destination in the search box.", url: `https://www.linkedin.com/jobs/search/?${linkedInParams.toString()}`, ...searchFilterSummary({ ...clean, location: clean.city }, "linkedin", language) },
    ...(indeedDomain ? [{ id: "indeed" as const, name: language === "he" ? "Indeed — חיפוש מקומי" : "Indeed — local search", emoji: "🌍", featured: false, freshness: freshnessLabel, accuracy: sentSummary, query: indeedQuery, description: language === "he" ? "קישור לחיפוש ב־Indeed. יש לבדוק את המסננים והתוצאות במקור." : "A search link to Indeed. Review its filters and results at the source.", url: `https://${indeedDomain}/jobs?${indeedParams.toString()}`, ...searchFilterSummary({ ...clean, location: clean.city }, "indeed", language) } as JobSearchSource] : []),
    { id: "google", name: language === "he" ? "Google — חיפוש ממוקד משרות" : "Google — jobs-focused search", emoji: "🔎", featured: false, freshness: freshnessLabel, accuracy: sentSummary, query: google.query, description: language === "he" ? "מילות חיפוש למשרות, לא מאגר תוצאות מאומתות." : "A web query for jobs, not a verified listing feed.", url: google.url, ...searchFilterSummary({ ...clean, location: clean.city }, "google", language) },
  ];
}

/** Legacy tracker entries remain editable; search/board URLs are never labelled original jobs. */
export function savedJobListingUrl(value: string) {
  try { return captureJobLink(value).jobUrl; } catch { return null; }
}

export function uniqueSavedJobs<T extends { jobUrl: string }>(items: T[]): T[] {
  const seen = new Set<string>();
  return items.filter(item => {
    const identity = savedJobListingUrl(item.jobUrl) ? jobLinkIdentity(item.jobUrl) : null;
    if (!identity) return true;
    if (seen.has(identity)) return false;
    seen.add(identity); return true;
  });
}

/** Employer results are verified inside CARVIO; Google remains a separate source. */
export function verifiedCompanySearchUrl(profile: SearchProfile, language: Language = 'en') {
 return '/company-jobs?'+new URLSearchParams({q:canonicalRoleInput(profile.role),country:providerCountry(profile.country),city:profile.location,radius:profile.radius,lang:language});
}
