import { metroArea, searchMetro } from "@/lib/nyc-market";
import type { Metadata } from "next";
import { jobsAlternates, seoLanguage } from "@/lib/israel-jobs-seo";
import { isPhase3RadarEntry } from "@/lib/seo-phase3";
import { headers } from "next/headers";
import { guestGateway } from "@/lib/guest-gateway";
import { advancedPublicSearchEnabled,runPublicIndexLookup } from "@/lib/advanced-analytics-transport-server";
import { issuePublicSearchProof } from "@/lib/advanced-search-proof";
import { respectsAnalyticsPrivacy } from "@/lib/advanced-analytics-dimensions";
import { searchResult } from "@/lib/advanced-search-metrics";
import { TailorCvForJob } from "@/components/tailor-cv-for-job";
import { publicIsraelJobsIndex } from "@/lib/public-israel-jobs-data";
import { searchPublicIsraelJobs, type IndexSince } from "@/lib/israel-jobs-index";
import { roleSearchFallbacks } from "@/lib/role-search-fallbacks";
import { relatedReasonText } from "@/lib/role-concepts";
import { SaveIndexedJob } from "@/components/save-indexed-job";
import { PublicJobCapture } from "@/components/public-job-capture";
import { WhatsAppChannelLink } from "@/components/whatsapp-channel-link";
import { JobRadar } from "@/components/job-radar";
import { countryOptions, countryLabel, countryOptionsFor, countryFromCode } from "@/lib/country-options";
import { SearchJourneyAnalytics } from "@/components/search-journey-analytics";
import { PublicJobTrack } from "@/components/public-job-track";
import { FunnelJobLink } from "@/components/funnel-job-link";
import Link from "next/link";
import { ShareSearchButton } from "@/components/share-search-button";
import { PublicSearchForm } from "@/components/public-search-form";
import { QUICK_SEARCHES } from "@/lib/popular-searches";
import { roleOptionValues, topIndexTitles } from "@/lib/role-suggestions";
import { suggestRolesForQuery } from "@/lib/role-intent-suggestions";
import { PublicSearchSignup } from "@/components/public-search-signup";
import { BriefcaseBusiness, MapPin, Search, Sparkles, ExternalLink, CheckCircle2, ArrowLeft } from "lucide-react";
import { publicSearchSharePath, emptySearchProfile, glassdoorOffered, jobSearchSources, providerCountry, roleTermsForMarket, suggestedRoleAlternatives, verifiedCompanySearchUrl as officialSearchUrl } from "@/lib/job-search";
export const dynamic = "force-dynamic";

type FindSearchParams = { [key: string]: string | string[] | undefined };

export async function generateMetadata({ searchParams }: { searchParams: Promise<FindSearchParams> }): Promise<Metadata> {
 const p = await searchParams;
 const language = seoLanguage(p.lang);
 const he = language === 'he';
 const title = he ? 'חיפוש משרות לפי תפקיד ומיקום | CARVIO' : 'Find Jobs by Role and Location | CARVIO';
 const description = he ? 'חפשו לפי תפקיד ומיקום. עיינו במשרות ממאגר CARVIO או עברו לחיפוש באתרי הדרושים.' : 'Search by role and location. Browse the CARVIO job index or continue on external job sites.';
 return { title, description, ...(p.q || p.city || p.country || p.demo ? { robots: { index: false, follow: true } } : { alternates: jobsAlternates('/find', language) }) };
}

// Suggestions for the job-title field: the terms people actually search, plus the titles the
// index holds most often. Computed once per server instance, not per request.
const roleOptions = roleOptionValues(topIndexTitles(publicIsraelJobsIndex.jobs.map(job => job.title)));

export default async function FindJobs({searchParams}:{searchParams:Promise<FindSearchParams>}) {
 const p=await searchParams;
 const language = p.lang === "en" ? "en" : "he";
 const he = language === "he";
 const t = (hebrew: string, english: string) => he ? hebrew : english;
 const q=typeof p.q==="string"?p.q.trim().slice(0,80):"";
 const country=typeof p.country==="string"?p.country.trim().slice(0,80):"";
 const city=typeof p.city==="string"?p.city.trim().slice(0,80):"";
 const countries:Record<string,string>={"ישראל":"Israel","גרמניה":"Germany","הולנד":"Netherlands","ארצות הברית":"United States","בריטניה":"United Kingdom","ספרד":"Spain","פורטוגל":"Portugal","אירלנד":"Ireland","צרפת":"France"};
 const cities:Record<string,string>={"תל אביב":"Tel Aviv","ירושלים":"Jerusalem","חיפה":"Haifa","הרצליה":"Herzliya","רמת גן":"Ramat Gan","פתח תקווה":"Petah Tikva","נתניה":"Netanya","באר שבע":"Beer Sheva","ראשון לציון":"Rishon LeZion","רחובות":"Rehovot","כפר סבא":"Kfar Saba"};
 const since: IndexSince | undefined = p.since === '24h' || p.since === '7d' ? p.since : undefined;
 const cityFilter = cities[city] || city;
 const profile={...emptySearchProfile,role:q,alternativeRoles:roleTermsForMarket(suggestedRoleAlternatives(q),providerCountry(country)).slice(0,3).join(", "),country:providerCountry(country),location:cities[city]||city,radius:"",datePosted:"Any time",employmentType:""};
 const routes=q?jobSearchSources(profile,language):[];
 const employerCareerUrl=q&&country?officialSearchUrl(profile,language):"";
 const sorted=[...routes].sort((a,b)=>({linkedin:0,indeed:1,google:2}[a.id]-{linkedin:0,indeed:1,google:2}[b.id]));
 const switchParams = new URLSearchParams({ lang: he ? "en" : "he", ...(q ? { q } : {}), ...(country ? { country } : {}), ...(city ? { city } : {}), ...(since ? { since } : {}), ...(typeof p.searchedAt === "string" ? { searchedAt: p.searchedAt } : {}) });
 const searchedAt = typeof p.searchedAt === "string" && Number.isFinite(Date.parse(p.searchedAt)) ? new Date(p.searchedAt).toISOString() : "";
 const workspaceUrl = "/?" + new URLSearchParams({ workspace: "1", lang: language, ...(q ? { findRole: q, findCountry: providerCountry(country), findCity: cities[city] || city, findLang: language, ...(searchedAt ? { findSearchedAt: searchedAt } : {}) } : {}) });
 const usSearch=!!q&&providerCountry(country)==="United States";
 const metro=usSearch?metroArea(city):"";
 const metroModule=metro?await import("@/components/nyc-results"):null;
 const Metro=metroModule?.MetroResults;
 const regionalInventory=metro?(await import("@/data/nyc-openings.json")).default:null;
 const readAt=new Date().getTime();
 const localJobs=regionalInventory&&readAt-Date.parse(regionalInventory.checked)<72*3600000?searchMetro(regionalInventory.jobs,metro,q,"",false,readAt,since):null;
 const useIsraelIndex = Boolean(q) && providerCountry(country) === "Israel";
 const config=q&&searchedAt&&p.demo!=="1"&&advancedPublicSearchEnabled()?guestGateway():null;
 const analyticsAllowed=config!==null&&respectsAnalyticsPrivacy(await headers(),true);
 // A shortcut chip must not drop an international visitor into an Israeli search: it follows the
 // visitor's own country when we can read it, and falls back to Israel only when we cannot.
 const visitorCountryName=countryFromCode((await headers()).get("x-vercel-ip-country")||"");
 const quickSearchCountry=visitorCountryName&&countryOptions.includes(visitorCountryName)?visitorCountryName:"Israel";
 const lookup=useIsraelIndex?runPublicIndexLookup(()=>searchPublicIsraelJobs(publicIsraelJobsIndex,{role:q,city:cityFilter,limit:5,since}),analyticsAllowed):null;
 // A field name the index does not use as a title ("פיתוח תוכנה") must not end in "no matches".
 let matches=lookup?.result??null;
 let matchedQuery:string|null=null;
 if(useIsraelIndex&&q&&(!matches||matches.total===0)){
  for(const fallback of roleSearchFallbacks(q)){
   const retry=searchPublicIsraelJobs(publicIsraelJobsIndex,{role:fallback,city:cityFilter,limit:5,since});
   if(retry.total>0){matches=retry;matchedQuery=fallback;break;}
  }
 }
 // The offer is built after the lookup so it can quote the counts this search really returned.
 const professionRadar = isPhase3RadarEntry(q, profile.country, city, p.radar);
 const radarCounts = { direct: matches?.directTotal ?? 0, related: Math.max(0, (matches?.total ?? 0) - (matches?.directTotal ?? 0)), covered: useIsraelIndex };
 const radar = <JobRadar key={searchedAt || q} language={language} profile={profile} contextOffer matchCounts={radarCounts} />;
 const radarOffer = professionRadar ? <div id="job-radar-search" className="scroll-mt-4">
   {radar}
   <div className="mx-auto max-w-5xl px-4 pb-2 text-sm"><Link className="inline-flex min-h-11 items-center text-[#0f766e] underline" href={`/radar/preferences?lang=${language}`}>{t("כבר יש לכם התראות? ניהול ההעדפות", "Already getting alerts? Manage preferences")}</Link></div>
 </div> : radar;
 let analyticsProof:string|null=null;
 if(config&&analyticsAllowed) {
   analyticsProof=issuePublicSearchProof(config.secret,{
     role:q,country:providerCountry(country),location:cities[city]||city,submittedAt:searchedAt,
     result:localJobs?searchResult({state:"indexed",total:localJobs.length,direct:localJobs.length,companies:new Set(localJobs.map(j=>j.company)).size}):matches?searchResult({state:"indexed",total:matches.total,direct:matches.directTotal,companies:matches.companies,elapsedMs:lookup?.elapsedMs??undefined}):searchResult({state:"external_unknown"}),
   });
 }
 const freshWeek = matches && matches.total && !since ? searchPublicIsraelJobs(publicIsraelJobsIndex, { role: q, city: cityFilter, limit: 1, since: "7d" }).total : 0;
 const widerMatches = matches && !matches.total && city ? searchPublicIsraelJobs(publicIsraelJobsIndex, { role: q, limit: 1, since }).total : 0;
 const widerSearchUrl = widerMatches ? `/find?${new URLSearchParams({ lang: language, q, country: "Israel", ...(since ? { since } : {}) })}` : ""; // A query that names an attribute rather than a title ("משרה ראשונה", "משרות היברידיות") can
 // never match the index, which holds titles. Offer the title words it really does hold, keeping
 // only the ones that return jobs here and now, so nothing is invented and no chip is a dead end.
 const roleSuggestions = q && matches && !matches.total
   ? suggestRolesForQuery(q)
       .map(term => ({ term, total: searchPublicIsraelJobs(publicIsraelJobsIndex, { role: term, city: cityFilter, limit: 1, since }).total }))
       .filter(item => item.total > 0)
       .slice(0, 4)
   : [];

 // "Backend Developer" is not the whole software family: the first list is the titles that carry
 // the words the person typed, the second is everything the search still returns. Nothing is
 // removed from the result, so the recall contract is unchanged; only the line between the two is named.
 const exactJobs = matches?.jobs.filter(job => job.exact ?? job.direct) ?? [];
 const relatedJobs = matches?.jobs.filter(job => !(job.exact ?? job.direct)) ?? [];
 const splitCounts = !!matches && matches.exactTotal > 0 && matches.exactTotal < matches.total && /\s/.test((matchedQuery || q || '').trim());
 const indexedJobCard = (job: NonNullable<typeof matches>["jobs"][number], related: boolean) => <li key={job.id} data-find-indexed-job {...(related ? { "data-find-related-job": "" } : {})} className="min-w-0 rounded-xl border border-teal-200 p-3">
       <FunnelJobLink href={`/israel-jobs/job/${encodeURIComponent(job.id)}?${new URLSearchParams({ lang: language, fromSearch: q, ...(cityFilter ? { fromCity: cityFilter } : {}), ...(since ? { fromSince: since } : {}) })}`} className="flex min-h-11 items-center break-words font-bold text-[#134e4a] underline-offset-2 hover:underline"><bdi>{job.title}</bdi></FunnelJobLink>
       <p className="mb-2 mt-1 break-words text-sm text-[#526b63]"><bdi>{job.company}</bdi> · <bdi>{job.location}</bdi></p>
       {related ? <p data-find-related-reason className="mb-2 text-xs font-bold text-[#6b5310]">{relatedReasonText(job.reason ?? null, language)}</p> : <p data-find-direct-badge className="mb-2 text-xs font-bold text-[#0f766e]">{t('מדויק', 'Exact')}</p>}
       <div className="flex flex-wrap gap-2"><SaveIndexedJob url={job.url} language={language} firstUse={{ role: job.title, company: job.company, location: job.location, workspaceUrl }} /><TailorCvForJob role={job.title} company={job.company} url={job.url} jobId={job.id} language={language} /></div>
     </li>;
 const indexParams = new URLSearchParams({ lang: language, q, country: "Israel", ...(cityFilter ? { city: cityFilter } : {}), ...(since ? { since } : {}) });
 const whatsappChannel = <div className="mx-auto mt-4 flex max-w-5xl"><WhatsAppChannelLink language={language} /></div>;
 const pasteJob = <section id="paste-job" className="scroll-mt-4 rounded-2xl border border-teal-200 bg-teal-50 p-4"><PublicJobCapture workspaceUrl={workspaceUrl} language={language} firstUse /></section>;
 return <main lang={language} dir={he ? "rtl" : "ltr"} className="search-short-flow relative min-h-screen overflow-hidden bg-[#f0faf7] text-[#18223c]">
  <div aria-hidden="true" className="pointer-events-none absolute inset-x-0 top-0 h-[680px] overflow-hidden"><div className="absolute -top-56 -right-40 h-[720px] w-[720px] rounded-full bg-[#0f766e] opacity-40 blur-[120px]"/><div className="absolute top-12 -left-40 h-[560px] w-[560px] rounded-full bg-[#66e8dc] opacity-35 blur-[110px]"/><div className="absolute right-[20%] top-44 h-52 w-52 rotate-12 rounded-[65px] border-[28px] border-[#99f6e4]/35"/><div className="absolute left-[12%] top-24 h-20 w-20 rotate-45 rounded-[25px] bg-[#ffdf8b]/50"/></div>
  <div className="relative mx-auto max-w-6xl px-4 pb-20 pt-3 sm:px-8 sm:pt-6">
   <header className="flex flex-wrap items-center justify-between gap-2"><Link href="/" className="flex items-center gap-2.5" dir="ltr"><span className="flex h-8 w-8 items-center justify-center rounded-2xl bg-[#0f766e] text-white shadow-lg shadow-teal-200"><Sparkles size={21}/></span><span className="text-lg font-black tracking-tight">CARVIO<span className="text-[#0f766e]">.</span></span></Link><div className="flex flex-wrap items-center justify-end gap-2"><a href={`/find?${switchParams}`} hrefLang={he ? "en" : "he"} lang={he ? "en" : "he"} className="inline-flex min-h-11 items-center rounded-full border border-white/80 bg-white/75 px-3 py-2 text-xs font-bold text-[#0f766e]">{he ? "English" : "עברית"}</a><Link href={workspaceUrl} className="career-workspace-cta inline-flex items-center gap-2 rounded-full border border-white/80 bg-white/75 px-4 py-2 text-xs font-bold text-[#0f766e] shadow-sm">{t("למרכז ניהול הקריירה ", "Career workspace ")}<ArrowLeft size={15}/></Link></div></header>
  {q && <SearchJourneyAnalytics indexedObserved={matches!==null||localJobs!==null} proof={analyticsProof} submittedAt={searchedAt} resultsKind={localJobs?.length||matches?.total ? "indexed" : "external_only"} />}
   {matches && matches.total > 0 && <section id="find-results" data-find-indexed aria-labelledby="find-indexed-heading" className="mx-auto mt-5 max-w-5xl rounded-2xl border border-teal-100 bg-white p-4 sm:p-6">
     <h1 id="find-indexed-heading" className="text-xl font-black">{t("משרות ממאגר CARVIO", "Jobs from the CARVIO index")}</h1>
     <p className="mt-1 text-sm"><bdi>{matchedQuery || q}</bdi> · {t("ישראל", "Israel")}{city && <> · <bdi>{city}</bdi></>}</p>
     {matchedQuery && <p data-search-fallback role="status" className="mt-2 rounded-xl border border-[#ccfbf1] bg-[#f4fdfb] p-3 text-sm text-[#134e4a]">{t(`לא נמצאו משרות בשם ״${q}״. אלה משרות שמתאימות ל־${matchedQuery}.`, `No jobs are titled “${q}”. These match ${matchedQuery}.`)}</p>}
     <p className="mt-1 text-xs text-[#526b63]">{t("מאתרי הקריירה של החברות. בדקו זמינות באתר המקור לפני ההגשה.", "From employer career sites. Check availability at the source before applying.")}</p>
     <div className="mt-3 flex flex-wrap items-center justify-between gap-2">
       <div>
         {splitCounts ? <>
           <p className="font-black text-[#134e4a]" role="status" data-match-count={matches.total} data-exact-count={matches.exactTotal} data-company-count={matches.companies} data-direct-count={matches.directTotal}>{t(`${matches.exactTotal.toLocaleString('en-US')} מדויקות, ${(matches.total - matches.exactTotal).toLocaleString('en-US')} קשורות`, `${matches.exactTotal.toLocaleString('en-US')} exact, ${(matches.total - matches.exactTotal).toLocaleString('en-US')} related`)}</p>
           <p className="mt-0.5 text-sm text-[#526b63]">{t(`סה״כ ${matches.total} משרות ב־${matches.companies} חברות. המדויקות נושאות את מה שחיפשתם; הקשורות הן תפקידים סמוכים מאותה משפחה.`, `${matches.total} jobs in total at ${matches.companies} companies. Exact means the title carries what you typed; related means the same family of roles.`)}</p>
         </> : <>
           <p className="font-black text-[#134e4a]" role="status" data-match-count={matches.total} data-company-count={matches.companies} data-direct-count={matches.directTotal}>{t(`נמצאו ${matches.total} משרות ב־${matches.companies} חברות`, `${matches.total} jobs found at ${matches.companies} companies`)}</p>
           <p className="mt-0.5 text-sm text-[#526b63]">{t(`${matches.directTotal} ישירות · ${matches.total - matches.directTotal} קרובות`, `${matches.directTotal} direct · ${matches.total - matches.directTotal} related`)}</p>
         </>}
          {freshWeek > 0 && freshWeek < matches.total && <p data-fresh-week={freshWeek} className="mt-0.5 text-sm text-[#526b63]">{t(`${freshWeek} מהן חדשות מהשבוע האחרון`, `${freshWeek} of them are new in the last week`)}</p>}
         {matches.directTotal === 0 && <p data-find-no-direct role="status" className="mt-2 rounded-xl border border-[#fde68a] bg-[#fffbeb] p-3 text-sm text-[#6b5310]">{t(`אין משרות בשם המדויק ״${matchedQuery || q}״ במאגר. אלה תפקידים סמוכים, ולצד כל אחת מהן מופיע ההסבר.`, `No job is titled exactly “${matchedQuery || q}”. These are adjacent roles; each one says why.`)}</p>}
       </div>
       <a data-find-all-results href={`/israel-jobs?${indexParams}#index-results`} className="inline-flex min-h-11 items-center rounded-lg bg-[#0f766e] px-4 text-sm font-bold text-white focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-teal-700">{t(`לצפייה בכל ${matches.total} המשרות`, `View all ${matches.total} jobs`)}</a>
     </div>
     {exactJobs.length > 0 && <ul className="mt-3 grid gap-2" data-find-exact-jobs>{exactJobs.map(job => indexedJobCard(job, false))}</ul>}
     {relatedJobs.length > 0 && <section data-find-related aria-label={t("תפקידים קרובים", "Related roles")} className="mt-4">
       <h2 className="text-base font-black text-[#0f766e]">{t("תפקידים קרובים", "Related roles")}</h2>
       <p className="mt-1 text-xs text-[#526b63]">{t("תפקידים סמוכים שאינם התאמה מדויקת לחיפוש.", "Adjacent roles that are not an exact match for this search.")}</p>
       <ul className="mt-2 grid gap-2">{relatedJobs.map(job => indexedJobCard(job, true))}</ul>
     </section>}
     {p.demo === undefined && <PublicSearchSignup context={{ role: q, country: profile.country, city: cityFilter, since, language, total: matches.total, freshWeek }} />}
   </section>}
   {q && !!matches?.total && radarOffer}
   {q && !!matches?.total && whatsappChannel}
   {Metro&&<Metro preview area={metro} q={q} he={he} since={since}/>}
   {usSearch&&!city&&<div className="mx-auto max-w-5xl p-4"><Link className="font-semibold text-teal-800 underline" href={"/nyc-jobs?"+new URLSearchParams({lang:language,q})}>{t("חיפוש במאגר ניו יורק וניו ג׳רזי","Search the New York City & New Jersey index")}</Link></div>}
   {q&&<section id="search-sources" aria-label={t("תוצאות חיפוש חיצוניות", "External search destinations")} className="mx-auto mt-5 max-w-5xl rounded-2xl border border-[#ccfbf1] bg-white/95 p-3 shadow-[0_16px_50px_rgba(19,78,74,0.08)] sm:p-7"><p role="status" className="mb-1 text-xs font-bold text-[#0f766e]">{matches?.total === 0 ? t("לא נמצאו התאמות במאגר CARVIO לחיפוש הזה.", "No matches in the CARVIO index for this search.") : !useIsraelIndex && !(localJobs && localJobs.length > 0) ? t("מאגר CARVIO מכסה כרגע משרות בישראל.", "The CARVIO index currently covers jobs in Israel.") : t("עוד מקומות לחפש בהם", "More places to look")}</p><div className="mb-3 flex items-center gap-2"><Search size={19} className="text-[#0f766e]"/><h2 className="text-lg font-black">{t("חיפוש באתרי דרושים חיצוניים", "Search external job sites")}</h2></div><div className="flex items-center justify-between gap-2"><p className="min-w-0 text-sm leading-6 text-[#526b63]"><bdi>{q}</bdi> · {[he ? (Object.keys(countries).find(key => countries[key] === providerCountry(country)) || country) : country,city].filter(Boolean).join(" · ")}</p><Link href={`/find?${new URLSearchParams({lang:language,q,country,city,edit:"1"})}#edit-search`} className="shrink-0 rounded-lg border border-[#b9e5dc] px-3 py-2 text-xs font-bold text-[#0f766e]">{t("עריכה","Edit")}</Link></div><div className="mt-3 grid gap-2">{[...sorted.filter(route=>route.id==="linkedin"||route.id==="indeed").map(route=>({id:route.id,url:route.url,name:route.id==="linkedin"?"LinkedIn":"Indeed"})),...(glassdoorOffered(country, visitorCountryName) ? [{id:"glassdoor",name:"Glassdoor",url:providerCountry(country)==="Israel"?`https://www.glassdoor.com/Job/israel-${encodeURIComponent(q.trim().toLowerCase().replace(/\s+/g,"-"))}-jobs-SRCH_IL.0,6_IN119_KO7,${7+q.trim().replace(/\s+/g," ").length}.htm`:"https://www.glassdoor.com/Job/jobs.htm?"+new URLSearchParams({"sc.keyword":q,locKeyword:[city,providerCountry(country)].filter(Boolean).join(", ")}).toString()}] : [])].map(route=><a key={route.id} data-search-provider={route.id} href={route.url} target="_blank" rel="noopener noreferrer" className="flex min-h-14 items-center gap-3 rounded-xl border border-[#b9e5dc] bg-white px-3 py-2 text-[#18223c]"><span aria-hidden="true" className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-lg text-lg font-black text-white ${route.id==="linkedin"?"bg-[#0a66c2]":route.id==="indeed"?"bg-[#2557a7]":"bg-[#087c46]"}`}>{route.id==="linkedin"?"in":route.id==="indeed"?"i":"G"}</span><span className="min-w-0 flex-1"><span className="block text-sm font-bold">{route.name}</span><span className="block text-xs text-[#526b63]">{route.id==="linkedin"?t("משרות ורשת קשרים","Jobs and networking"):route.id==="indeed"?t("משרות ממגוון מעסיקים","Jobs across employers"):(providerCountry(country)==="Israel" && city ? t("חיפוש בכל ישראל (לא מוגבל לעיר)", "Search all of Israel (not filtered by city)") : t("משרות ומידע על חברות","Jobs and company insights"))}</span></span><span className="flex shrink-0 items-center gap-1 rounded-lg bg-[#e0f5ee] px-2 py-2 text-xs font-bold text-[#0f766e]">{t("חיפוש","Search")}<ExternalLink size={14}/></span></a>)}</div><details className="mt-2 text-xs text-[#526b63]"><summary className="cursor-pointer py-2">{t("מקורות נוספים","More sources")}</summary>{sorted.filter(route=>route.id!=="linkedin"&&route.id!=="indeed").map(route=><a key={route.id} data-search-provider={route.id} href={route.url} target="_blank" rel="noopener noreferrer" className="block py-3 text-[#0f766e]">{route.name}</a>)}{employerCareerUrl&&<a data-search-provider="careers" href={employerCareerUrl} target="_blank" rel="noopener noreferrer" className="block py-3 text-[#0f766e]">{t("משרות מאתרי החברות","Employer career sites")}</a>}</details><p className="mt-2 text-xs text-[#526b63]">{t("הקישורים פותחים חיפוש באתר אחר, לא מודעת משרה. בדקו זמינות באתר המקור. בדקו גם שהמיקום שמופיע באתר היעד הוא המיקום שביקשתם לפני שאתם קוראים את התוצאות.", "These links open searches on other sites, not individual jobs. Check availability at the source. Check also that the location shown on the destination matches the one you asked for before you read the results.")}</p><div className="mt-4">{pasteJob}</div><details id="track-job" className="job-track-card mt-4 rounded-xl border border-[#99f6e4] bg-[#f0fdfa] p-3 sm:p-4"><summary className="min-h-11 cursor-pointer py-2 text-base font-bold text-[#0f766e]">{t("אין קישור? הוספה ידנית למעקב", "No link? Add a job manually")}</summary><p className="mt-1 text-xs leading-5 text-[#526b63]">{t("מלאו תפקיד וחברה, ו־CARVIO ישמור אותה בלוח ויזכיר מה הצעד הבא.","Add the role and company. CARVIO keeps it on your board and shows the next step.")}</p><PublicJobTrack language={language} workspaceUrl={workspaceUrl} /></details><div className="mt-4"><ShareSearchButton path={publicSearchSharePath(q, country, city, language)} labels={{button:t("שיתוף החיפוש","Share search"),shared:t("החיפוש שותף.","Search shared."),copied:t("קישור החיפוש הועתק.","Search link copied."),error:t("לא ניתן לשתף או להעתיק את הקישור. נסו שוב.","Could not share or copy the link. Please try again.")}} /></div></section>}
   {matches?.total === 0 && !widerSearchUrl && <section id="find-results" aria-label={t('הרחבת החיפוש', 'Broaden search')} className="mx-auto mt-5 max-w-5xl rounded-2xl border border-teal-100 bg-white p-4 sm:p-6">
     <p role="status" data-match-count="0" data-company-count="0" data-direct-count="0" className="font-bold text-[#134e4a]">{t('לא נמצאו משרות תואמות במאגר.', 'No matching jobs in the index.')}</p>
     <p className="mt-1 text-sm text-[#526b63]">{t('נסו שם תפקיד קצר יותר, תפקיד קרוב או חיפוש בלי עיר.', 'Try a shorter job title, a related role, or search without a city.')}</p>
     <Link href={`/find?${new URLSearchParams({ lang: language, q, country, ...(city ? { city } : {}), ...(since ? { since } : {}), edit: '1' })}#edit-search`} className="mt-1 inline-flex min-h-11 items-center text-sm font-bold text-teal-800 underline">{t('עריכת החיפוש', 'Edit your search')}</Link>
   </section>}
   {roleSuggestions.length > 0 && <section id="find-related-roles" data-find-related-roles aria-label={t("תפקידים קרובים", "Related roles")} className="mx-auto mt-5 max-w-5xl rounded-2xl border border-teal-100 bg-white p-4 sm:p-6">
     <p role="status" className="text-sm font-bold text-[#134e4a]">{t("אין משרות בשם הזה, אבל יש תפקידים קרובים במאגר:", "No jobs by that name, but these roles do exist in the index:")}</p>
     <ul className="mt-2 flex flex-wrap gap-2">
       {roleSuggestions.map(item => <li key={item.term}><Link data-related-role={item.term} href={`/find?${new URLSearchParams({ lang: language, q: item.term, country, ...(city ? { city } : {}), ...(since ? { since } : {}) })}`} className="inline-flex min-h-11 items-center rounded-full border border-[#b9e5dc] bg-[#f4fdfb] px-4 text-sm font-bold text-[#0f766e]">{item.term} <span className="ms-1 text-xs font-normal text-[#526b63]">{item.total}</span></Link></li>)}
     </ul>
   </section>}
   {widerSearchUrl && <section id="find-results" data-find-wider-location aria-label={t("הרחבת המיקום", "Broaden location")} className="mx-auto mt-5 max-w-5xl rounded-2xl border border-teal-100 bg-white p-4 sm:p-6"><p role="status" data-match-count="0" data-company-count="0" data-direct-count="0" className="break-words text-sm text-[#134e4a]">{t("לא נמצאו משרות במאגר באזור שבחרתם. יש תוצאות במקומות אחרים בישראל.", "No indexed jobs match your chosen area. There are results elsewhere in Israel.")}</p><Link href={widerSearchUrl} className="mt-1 inline-flex min-h-11 items-center text-sm font-bold text-teal-800 underline underline-offset-4">{t("חיפוש בכל ישראל", "Search all of Israel")}</Link></section>}
   {q && !matches?.total && !!routes.length && radarOffer}
   {q && !matches?.total && whatsappChannel}
   {!q && <h1 className="my-8 text-center text-3xl font-bold">{t("חיפוש משרות", "Search jobs")}</h1>}
   <details id="edit-search" open={!q || p.edit === "1"} className="relative mx-auto mt-5 max-w-5xl rounded-2xl border border-white/90 bg-white/90 p-4 sm:p-7"><summary className="cursor-pointer py-2 text-sm font-bold text-[#0f766e]">{q ? t("עריכת החיפוש", "Edit search") : t("פרטי החיפוש", "Search details")}</summary><section aria-label={t("חיפוש משרות", "Search jobs")}><div className="mb-5 flex items-center justify-between gap-3"><span className="text-sm font-black tracking-wide text-[#0f766e]">✳ {t("הצעד הבא בקריירה", "FIND YOUR NEXT MOVE")}</span><span className="rounded-full bg-[#e9fbf5] px-3 py-1.5 text-xs font-bold text-[#0f766e]">{t("פשוט מתחילים", "Start here")}</span></div><PublicSearchForm hasExplicitSearch={p.q !== undefined || p.country !== undefined || p.city !== undefined} resumeLabel={t("המשך החיפוש האחרון", "Continue your last search")} countries={countries} cities={cities} className="grid items-end gap-3 md:grid-cols-[1.35fr_1fr_1fr_auto]">
    <input type="hidden" name="lang" value={language} />
    <label className="grid gap-2 text-sm font-bold text-[#293451]">{t("איזו משרה מחפשים?", "Job title")}<span className="relative block"><BriefcaseBusiness size={19} aria-hidden="true" className="absolute end-4 top-1/2 -translate-y-1/2 text-[#0f766e]"/><input required name="q" list="find-role-options" type="text" inputMode="search" enterKeyHint="search" autoComplete="off" autoCapitalize="none" autoCorrect="off" spellCheck={false} defaultValue={q} placeholder={t("למשל: בדיקות תוכנה או QA", "e.g. QA or office coordinator")} maxLength={80} className="w-full rounded-2xl border-2 border-[#e6e8f3] bg-[#f0fdfa] py-4 ps-3 pe-11 font-normal outline-none transition focus:border-[#0f766e] focus:bg-white focus:ring-4 focus:ring-teal-100"/><datalist id="find-role-options">{roleOptions.map(option => <option key={option} value={option} />)}</datalist></span></label>
    <label className="grid gap-2 text-sm font-bold text-[#293451]">{t("מדינה", "Country")}<span className="relative block"><MapPin size={19} aria-hidden="true" className="absolute end-4 top-1/2 -translate-y-1/2 text-[#0f766e]"/><select required name="country" defaultValue={providerCountry(country) || (!q && he ? "Israel" : "")} className="w-full rounded-2xl border-2 border-[#e6e8f3] bg-[#f0fdfa] py-4 ps-3 pe-11 font-normal outline-none transition focus:border-[#0f766e] focus:bg-white focus:ring-4 focus:ring-teal-100"><option value="" disabled>{t("בחרו מדינה","Choose a country")}</option>{country && !countryOptions.includes(providerCountry(country)) && <option value={providerCountry(country)}>{country}</option>}{countryOptionsFor(language).map(name=><option key={name} value={name}>{countryLabel(name,language)}</option>)}</select></span></label>
    <label className="grid gap-2 text-sm font-bold text-[#293451]">{t("מיקום (עיר, אזור או מדינה)", "Location (city, region or state)")}<span className="font-normal text-[#526b63]">{t("(לא חובה)", "(optional)")}</span><span className="relative block"><MapPin size={19} aria-hidden="true" className="absolute end-4 top-1/2 -translate-y-1/2 text-[#0f766e]"/><input name="city" type="text" inputMode="text" enterKeyHint="search" autoComplete="off" autoCapitalize="words" spellCheck={false} defaultValue={city} placeholder={t("עיר, אזור או מדינה", "City, region or state")} maxLength={80} className="w-full rounded-2xl border-2 border-[#e6e8f3] bg-[#f0fdfa] py-4 ps-3 pe-11 font-normal outline-none transition focus:border-[#0f766e] focus:bg-white focus:ring-4 focus:ring-teal-100"/></span></label>
    <button type="submit" className="flex min-h-[58px] items-center justify-center gap-2 rounded-2xl bg-gradient-to-l from-[#0f766e] to-[#0f766e] px-7 py-4 font-extrabold text-white shadow-[0_12px_28px_rgba(15,118,110,0.3)] transition duration-200 hover:-translate-y-1 hover:shadow-xl"><Search size={19}/>{t(" חיפוש משרות", " Search jobs")}</button>
   </PublicSearchForm>{!q && <div data-quick-searches className="mt-3"><p className="text-xs font-bold text-[#526b63]">{t("אפשר להתחיל מכאן", "Start from here")}</p><ul className="mt-1 flex flex-wrap gap-2">{QUICK_SEARCHES.map(item => <li key={item.term}><Link data-quick-search={item.term} href={`/find?${new URLSearchParams({ lang: language, q: item.term, country: country || quickSearchCountry })}`} className="inline-flex min-h-11 items-center rounded-full border border-[#b9e5dc] bg-[#f4fdfb] px-4 text-sm font-bold text-[#0f766e]">{he ? item.he : item.en}</Link></li>)}</ul></div>}<div className="mt-4 flex flex-wrap items-center gap-2 border-t border-[#ccfbf1] pt-4 text-xs text-[#526b63]"><CheckCircle2 size={15} className="text-[#16aa99]"/>{t(" ללא הרשמה כדי לחפש ", " No account needed to search ")}<span>•</span>{t(" חיפוש בעברית ובאנגלית ", " Search in Hebrew and English ")}<span>•</span>{t(" קישורים למקורות חיצוניים", " Links to external sources")}</div></section></details>
   {!q && <div className="mx-auto mt-5 max-w-5xl">{pasteJob}</div>}
   {!q && <JobRadar language={language} profile={profile} />}
   <footer className="mx-auto mt-12 max-w-5xl border-t border-[#ccfbf1] pt-5 text-center text-xs leading-6 text-[#526b63]">{t("CARVIO · זמינות המשרות נקבעת באתרי המקור", "CARVIO · Job availability is determined by the source sites")}</footer>
  </div>
 </main>;
}
