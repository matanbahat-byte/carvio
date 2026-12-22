import { classifyAcquisition } from "./acquisition-attribution.ts";
import { analyticsLanguage, deviceClass } from "./advanced-search-metrics.ts";
import { countryFromEdge } from "./country-activity.ts";
import { analyticsCountryCode } from "./country-options.ts";
import { classifySearchRole } from "./search-intent-analytics.ts";

import { allowlistedCampaign } from './analytics-campaigns.ts';
export { APPROVED_ANALYTICS_CAMPAIGNS } from './analytics-campaigns.ts';

export function respectsAnalyticsPrivacy(headers: Headers, analyticsAllowed: boolean | null) {
  if (analyticsAllowed !== true || headers.get("dnt") === "1" || headers.get("sec-gpc") === "1") return false;
  return !/bot|crawler|spider|slurp|headlesschrome|lighthouse|playwright/i.test(headers.get("user-agent") || "");
}

/** Uses the existing attribution classifier. No full URL, referrer, user agent, raw UTM or IP leaves this boundary. */
export function entryDimensions(params: {headers: Headers; url: URL; environment?: string; analyticsAllowed: boolean | null}) {
  const {headers,url,environment,analyticsAllowed}=params;
  if (!respectsAnalyticsPrivacy(headers, analyticsAllowed)) return null;
  const ua = headers.get("user-agent") || "";
  const touch = classifyAcquisition({search:url.search,pathname:url.pathname,referrer:headers.get("referer") || "",origin:url.origin,userAgent:ua});
  return { visitorCountry:countryFromEdge(headers, environment), browserLanguage:analyticsLanguage(headers.get("accept-language")),
    device:deviceClass(ua,headers.get("sec-ch-ua-mobile")), source:touch.source, confidence:touch.confidence, landing:touch.landing, campaign:allowlistedCampaign(url.search) };
}

const israelRegions: readonly [string, ...string[]][] = [
  ["tel_aviv", "tel aviv", "tel aviv yafo", "tel aviv-yafo", "תל אביב", "תל אביב יפו"],
  ["jerusalem", "jerusalem", "ירושלים"], ["haifa", "haifa", "חיפה"],
  ["herzliya", "herzliya", "הרצליה"], ["ramat_gan", "ramat gan", "רמת גן"], ["netanya", "netanya", "נתניה"],
  ["beer_sheva", "beer sheva", "be'er sheva", "באר שבע"], ["rishon_lezion", "rishon lezion", "ראשון לציון"],
  ["rehovot", "rehovot", "רחובות"], ["kfar_saba", "kfar saba", "כפר סבא"],
];
export function countryRegion(country: string | null, location: string) {
  if (country !== "IL" || location.length > 80) return null;
  const place = location.trim().normalize("NFKC").toLowerCase();
  return israelRegions.find(([, ...labels])=>labels.includes(place))?.[0] ?? null;
}

/** These are the available short public search fields. Unsupported fields must stay null. */
export function publicSearchDimensions(input: {role: string; country: string; location: string; selection: "explicit" | "default" | "restored" | null}) {
  const searchCountry = analyticsCountryCode(input.country);
  return { intent:classifySearchRole(input.role), searchCountry, region:countryRegion(searchCountry,input.location),
    countrySelection:searchCountry ? input.selection : null, additionalCountries:null, remote:null, experienceYears:null,
    employment:null, workModel:null, industry:null, filters:null };
}

const workModels=new Map([['Remote','remote'],['Hybrid','hybrid'],['On-site','on_site']]);
const employmentTypes=new Map([['Full-time','full_time'],['Part-time','part_time'],['Contract','contract'],['Temporary','temporary'],['Internship','internship']]);
const experienceFilters=new Map([['Entry level','entry'],['Associate','associate'],['Mid-Senior level','mid_senior'],['Director','director'],['Executive','executive']]);
const dateFilters=new Map([['Past 24 hours','24h'],['Past week','7d'],['Past month','30d'],['Any time','any']]);
const industries=new Map([
  ['saas','software'],['software','software'],['תוכנה','software'],['healthcare','healthcare'],['בריאות','healthcare'],
  ['retail','retail'],['קמעונאות','retail'],['education','education'],['חינוך','education'],['finance','finance'],['פיננסים','finance'],
  ['manufacturing','manufacturing'],['תעשייה','manufacturing'],['cybersecurity','cybersecurity'],['סייבר','cybersecurity'],
]);
export function workspaceSearchDimensions(input:{role:string;country:string;location:string;selection:'explicit'|'default'|'restored'|null;
  workModel:string;employmentType:string;seniority:string;industry:string;datePosted:string;radius:string;skills:string;skillsMode?:'preference'|'required';exclude:string}) {
  const workModel=workModels.get(input.workModel)??null;
  const radiusKm=['5','10','25','50','100'].includes(input.radius)?Number(input.radius):null;
  return {...publicSearchDimensions(input),workModel,remote:workModel===null?null:workModel==='remote',employment:employmentTypes.get(input.employmentType)??null,
    industry:industries.get(input.industry.trim().normalize('NFKC').toLowerCase())??null,
    filters:{requestedSeniority:experienceFilters.get(input.seniority)??null,datePosted:dateFilters.get(input.datePosted)??null,radiusKm,
      skillsRequired:input.skillsMode==='required'&&Boolean(input.skills.trim()),hasExclusions:Boolean(input.exclude.trim())}};
}
