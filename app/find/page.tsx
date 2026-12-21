import { israelJobsIndex } from "@/lib/israel-jobs-data";
import { phase1Availability } from "@/lib/phase1-index-availability";
import { searchIsraelJobs, type IndexCriteria } from "@/lib/israel-jobs-index";
import { PublicJourney } from "@/components/phase2-public-journey";
import { PhaseOneIndexedSave } from "@/components/phase1-indexed-save";
import { IndexedSaveProvider, IndexedSaveStatus } from "@/components/indexed-save-flow";
import { phase1AccountSaveEnabled } from "@/lib/phase1-environment";
import { PublicJobCapture } from "@/components/public-job-capture";
import { WhatsAppChannelLink } from "@/components/whatsapp-channel-link";
import { FindRadar } from "@/components/phase2-find-radar";
import { PublicMobileNavigation } from "@/components/phase2-public-navigation";
import { phase2RadarOfferPreviewEnabled, chooseRadarOffer } from "@/lib/phase2-radar-offer";
import { countryOptions, countryLabel } from "@/lib/country-options";
import { PhaseOneSearchLink, PhaseOneSearchResult } from "@/components/phase1-search-feedback";
import { INDEXED_SEARCH_ATTEMPT } from "@/lib/indexed-search-analytics";
import { SearchJourneyAnalytics } from "@/components/search-journey-analytics";
import { PublicJobTrack } from "@/components/public-job-track";
import Link from "next/link";
import { SearchDetailLink, SearchResultRecall } from "@/components/search-result-continuity";
import { publicSearchUrl, parseSearchVisible, parseSearchPosted, SEARCH_PAGE_SIZE, SEARCH_MAX_VISIBLE, searchJobAnchor, searchCampaign, boundedPublicText, type PublicSearchContext } from "@/lib/public-search-context";
import { ShareSearchButton } from "@/components/share-search-button";
import { PublicSearchForm } from "@/components/public-search-form";
import { BriefcaseBusiness, MapPin, Search, Sparkles, ExternalLink, ArrowLeft } from "lucide-react";
import { emptySearchProfile, jobSearchSources, providerCountry, suggestedRoleAlternatives, verifiedCompanySearchUrl as officialSearchUrl } from "@/lib/job-search";
export const dynamic = "force-dynamic";

type FindSearchParams = { [key: string]: string | string[] | undefined };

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
 const profile={...emptySearchProfile,role:q,alternativeRoles:suggestedRoleAlternatives(q).slice(0,3).join(", "),country:providerCountry(country),location:cities[city]||city,radius:"",datePosted:"Any time",employmentType:""};
 const routes=q?jobSearchSources(profile,language):[];
 const employerCareerUrl=q&&country?officialSearchUrl(profile,language):"";
 const sorted=[...routes].sort((a,b)=>({linkedin:0,indeed:1,google:2}[a.id]-{linkedin:0,indeed:1,google:2}[b.id]));
 const searchedAt = typeof p.searchedAt === "string" && Number.isFinite(Date.parse(p.searchedAt)) ? new Date(p.searchedAt).toISOString() : "";
 const workspaceUrl = "/?" + new URLSearchParams({ workspace: "1", ...(q ? { findRole: q, findCountry: providerCountry(country), findCity: cities[city] || city, findLang: language, ...(searchedAt ? { findSearchedAt: searchedAt } : {}) } : {}) });
 const posted = parseSearchPosted(p.posted);
 const show = parseSearchVisible(p.show);
 const context: PublicSearchContext = { language, q, country, city, posted, show, searchedAt, campaign: searchCampaign(p) };
 const useIsraelIndex = Boolean(q) && providerCountry(country) === "Israel";
 const seniorityValue=boundedPublicText(p.seniority,20);
 const seniorityLabels = {student:t("סטודנט או התמחות", "Student or intern"),junior:t("ג׳וניור", "Junior"),mid:t("דרג ביניים", "Mid-level"),senior:t("סניור", "Senior"),lead:t("הובלת צוות", "Lead"),manager:t("ניהול", "Manager"),director:t("דירקטור", "Director"),executive:t("סמנכ״ל או הנהלה", "VP or executive")};
 const seniority=Object.hasOwn(seniorityLabels,seniorityValue)?seniorityValue as keyof typeof seniorityLabels:undefined;
 const modeLabels={remote:t("מרחוק", "Remote"),hybrid:t("היברידי", "Hybrid"),onsite:t("באתר החברה", "On-site")};
 const modeValue=boundedPublicText(p.workMode,20);
 const workMode=Object.hasOwn(modeLabels,modeValue)?modeValue as keyof typeof modeLabels:undefined;
 const experience=p.experience==="no-experience"?"no-experience" as const:undefined;
 Object.assign(context,{seniority,workMode,experience});
 const criteria:IndexCriteria={role:q,city:cities[city]||city,exact:true,includeExactCompany:true,limit:show,...(posted?{postedSince:posted}:{}),seniority,workMode,experience,availabilityById:phase1Availability()};
 const matches=useIsraelIndex?searchIsraelJobs(israelJobsIndex,criteria):null;
 const widerMatches=matches&&!matches.total&&city?searchIsraelJobs(israelJobsIndex,{...criteria,city:"",limit:1}).total:0;
 const widerSearchUrl=widerMatches?publicSearchUrl({...context,city:"",show:3}):"";
 const directJobs = matches?.jobs.filter(job=>job.direct) ?? [];
 const relatedJobs = matches?.jobs.filter(job=>!job.direct) ?? [];
 const extra = matches ? Math.min(SEARCH_PAGE_SIZE,matches.total-matches.jobs.length,SEARCH_MAX_VISIBLE-show) : 0;
 const indexedJobCard = (job: NonNullable<typeof matches>["jobs"][number], related: boolean) => {
   const detail = new URLSearchParams({lang:language,fromSearch:q,...(city?{fromCity:city}:{}),...(posted?{fromPosted:posted}:{}),...(show>3?{fromShow:String(show)}:{}),...(searchedAt?{fromSearchedAt:searchedAt}:{}),...(seniority?{fromSeniority:seniority}:{}),...(workMode?{fromWorkMode:workMode}:{}),...(experience?{fromExperience:experience}:{}),...context.campaign});
   const time=Date.parse(job.postedAt||job.firstSeenAt||"");
   const date=Number.isFinite(time)?new Intl.DateTimeFormat(he?"he-IL":"en-GB",{day:"numeric",month:"short",year:"numeric",timeZone:"Asia/Jerusalem"}).format(time):null;
   return <li key={job.id} id={searchJobAnchor(job.id)} data-find-indexed-job {...(related ? {"data-find-related-job":""} : {})} className="min-w-0 scroll-mt-4 rounded-xl border border-teal-200 p-3 sm:p-4">
       <SearchDetailLink href={`/israel-jobs/job/${encodeURIComponent(job.id)}?${detail}`} jobId={job.id} className="flex min-h-11 items-center break-words font-bold text-[#134e4a] underline-offset-2 hover:underline"><bdi>{job.title}</bdi></SearchDetailLink>
       <p className="mt-1 break-words text-sm text-[#526b63]"><bdi>{job.company}</bdi>{job.location&&<> · <bdi>{job.location}</bdi></>}</p>{(job.seniority!=="unknown"||job.workMode!=="unknown"||job.experience!=="unknown")&&<p className="mt-1 text-xs text-[#526b63]">{[job.seniority!=="unknown"?seniorityLabels[job.seniority]:"",job.workMode!=="unknown"?modeLabels[job.workMode]:"",job.experience!=="unknown"?t("ללא ניסיון", "No experience required"):""].filter(Boolean).join(" · ")}</p>}
       {date&&<p className="mt-1 text-xs text-[#526b63]">{job.postedAt?t("פורסמה", "Posted"):t("נוספה למאגר", "First seen in index")} · <time dateTime={new Date(time).toISOString()}>{date}</time></p>}
       <div className="mt-2 flex flex-wrap items-center gap-2">
         <PhaseOneIndexedSave jobId={job.id} url={job.url} role={job.title} company={job.company} location={job.location} language={language} />
         <form action="/api/israel-jobs/open" method="post" target="_blank"><input type="hidden" name="id" value={job.id}/><input type="hidden" name="q" value={q}/><input type="hidden" name="city" value={city}/><input type="hidden" name="lang" value={language}/><button type="submit" className="inline-flex min-h-11 items-center gap-1 px-2 text-sm font-semibold text-teal-800 underline"><ExternalLink size={14} aria-hidden="true"/>{t("אתר החברה", "Employer site")}</button></form>
       </div>
     </li>;
 };
 const indexParams = new URLSearchParams({ lang: language, q, ...(city ? { city: cities[city] || city } : {}) });
 const whatsappChannel = <div className="mx-auto mt-4 flex max-w-5xl"><WhatsAppChannelLink language={language} /></div>;
 const pasteJob = <section id="paste-job" className="scroll-mt-4 rounded-2xl border border-teal-200 bg-teal-50 p-4"><PublicJobCapture workspaceUrl={workspaceUrl} language={language} firstUse /></section>;
 return <IndexedSaveProvider enabled={phase1AccountSaveEnabled()} language={language} resumeFlow={boundedPublicText(p.resumeSave,32)} authResult={boundedPublicText(p.saveAuth,30)}><main lang={language} dir={he ? "rtl" : "ltr"} className="search-short-flow phase2-bottom-safe relative min-h-screen overflow-hidden bg-[#f0faf7] text-[#18223c]">
  {q && <SearchJourneyAnalytics searchKey={searchedAt || JSON.stringify([q,country,city])} />}
  <div aria-hidden="true" className="pointer-events-none absolute inset-x-0 top-0 h-[680px] overflow-hidden"><div className="absolute -top-56 -right-40 h-[720px] w-[720px] rounded-full bg-[#0f766e] opacity-40 blur-[120px]"/><div className="absolute top-12 -left-40 h-[560px] w-[560px] rounded-full bg-[#66e8dc] opacity-35 blur-[110px]"/><div className="absolute right-[20%] top-44 h-52 w-52 rotate-12 rounded-[65px] border-[28px] border-[#99f6e4]/35"/><div className="absolute left-[12%] top-24 h-20 w-20 rotate-45 rounded-[25px] bg-[#ffdf8b]/50"/></div>
  <div className="relative mx-auto max-w-6xl px-4 pb-20 pt-3 sm:px-8 sm:pt-6">
   <header className="flex flex-wrap items-center justify-between gap-2"><Link href="/" className="flex items-center gap-2.5" dir="ltr"><span className="flex h-8 w-8 items-center justify-center rounded-2xl bg-[#0f766e] text-white shadow-lg shadow-teal-200"><Sparkles size={21}/></span><span className="text-lg font-black tracking-tight">CARVIO<span className="text-[#0f766e]">.</span></span></Link><div className="flex flex-wrap items-center justify-end gap-2"><a href={publicSearchUrl({...context,language:he?"en":"he"})} hrefLang={he ? "en" : "he"} lang={he ? "en" : "he"} className="inline-flex min-h-11 items-center rounded-full border border-white/80 bg-white/75 px-3 py-2 text-xs font-bold text-[#0f766e]">{he ? "English" : "עברית"}</a><Link href={workspaceUrl} className="career-workspace-cta inline-flex items-center gap-2 rounded-full border border-white/80 bg-white/75 px-4 py-2 text-xs font-bold text-[#0f766e] shadow-sm">{t("למרכז ניהול הקריירה ", "Career workspace ")}<ArrowLeft size={15}/></Link></div></header>
   <section id="edit-search" aria-label={t("חיפוש משרות", "Search jobs")} className="relative mx-auto mt-4 max-w-5xl rounded-2xl border border-teal-100 bg-white p-3 sm:p-5">
      {!q&&<h1 className="mb-3 text-xl font-extrabold">{t("חיפוש משרות", "Search jobs")}</h1>}
      <PublicSearchForm hasExplicitSearch={p.q !== undefined || p.country !== undefined || p.city !== undefined} resumeLabel={t("המשך החיפוש האחרון", "Continue your last search")} countries={countries} cities={cities} pendingLabel={t("מחפשים משרות…", "Finding jobs…")} className="grid grid-cols-2 items-end gap-2.5 lg:grid-cols-[1.4fr_1fr_1fr_1fr_auto]">
    <input type="hidden" name="lang" value={language} />
    <label className="col-span-2 grid min-w-0 gap-1 text-sm font-bold text-[#293451] lg:col-span-1">{t("איזו משרה מחפשים?", "Job title")}<span className="relative block"><BriefcaseBusiness size={19} aria-hidden="true" className="absolute end-4 top-1/2 -translate-y-1/2 text-[#0f766e]"/><input required name="q" defaultValue={q} placeholder={t("למשל: בדיקות תוכנה או QA", "e.g. QA or office coordinator")} maxLength={80} className="w-full min-w-0 rounded-xl border-2 border-[#e6e8f3] bg-[#f0fdfa] min-h-11 py-2 ps-3 pe-11 font-normal outline-none transition focus:border-[#0f766e] focus:bg-white focus:ring-4 focus:ring-teal-100"/></span></label>
    <label className="grid gap-2 text-sm font-bold text-[#293451]">{t("מדינה", "Country")}<span className="relative block"><MapPin size={19} aria-hidden="true" className="absolute end-4 top-1/2 -translate-y-1/2 text-[#0f766e]"/><select required name="country" defaultValue={providerCountry(country) || (!q && he ? "Israel" : "")} className="w-full min-w-0 rounded-xl border-2 border-[#e6e8f3] bg-[#f0fdfa] min-h-11 py-2 ps-3 pe-11 font-normal outline-none transition focus:border-[#0f766e] focus:bg-white focus:ring-4 focus:ring-teal-100"><option value="" disabled>{t("בחרו מדינה","Choose a country")}</option>{country && !countryOptions.includes(providerCountry(country)) && <option value={providerCountry(country)}>{country}</option>}{countryOptions.map(name=><option key={name} value={name}>{countryLabel(name,language)}</option>)}</select></span></label>
    <label className="grid gap-2 text-sm font-bold text-[#293451]">{t("עיר ", "City ")}<span className="font-normal text-[#526b63]">{t("(לא חובה)", "(optional)")}</span><span className="relative block"><MapPin size={19} aria-hidden="true" className="absolute end-4 top-1/2 -translate-y-1/2 text-[#0f766e]"/><input name="city" defaultValue={city} placeholder={t("הקלד עיר", "Enter city")} maxLength={80} className="w-full min-w-0 rounded-xl border-2 border-[#e6e8f3] bg-[#f0fdfa] min-h-11 py-2 ps-3 pe-11 font-normal outline-none transition focus:border-[#0f766e] focus:bg-white focus:ring-4 focus:ring-teal-100"/></span></label>
    <label className="grid min-w-0 gap-1 text-sm font-bold text-[#293451]">{t("תאריך פרסום", "Posted date")}<select name="posted" defaultValue={posted} className="min-h-11 w-full rounded-xl border border-teal-200 bg-teal-50 px-2 text-sm font-normal"><option value="">{t("כל התאריכים", "Any time")}</option><option value="24h">{t("24 השעות האחרונות", "Last 24 hours")}</option><option value="7d">{t("7 הימים האחרונים", "Last 7 days")}</option></select></label>
    <button type="submit" className="flex min-h-11 items-center justify-center gap-2 rounded-xl bg-[#0f766e] px-3 py-2 text-sm font-bold text-white hover:bg-teal-800 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-teal-800"><Search size={17} aria-hidden="true"/>{t("חיפוש משרות", "Search jobs")}</button>
    <details className="col-span-full min-w-0 border-t border-teal-100 text-sm" open={seniority!==undefined||workMode!==undefined||experience!==undefined?true:undefined}>
      <summary className="min-h-11 cursor-pointer py-3 font-semibold text-teal-900">{t("עוד מסננים", "More filters")}</summary>
      <div className="grid gap-2 sm:grid-cols-3">
        <label className="grid min-w-0 gap-1">{t("רמת ניסיון", "Seniority")}<select name="seniority" defaultValue={seniority||""} className="min-h-11 rounded-xl border border-teal-200 bg-teal-50 px-2"><option value="">{t("כל הרמות", "Any level")}</option>{Object.entries(seniorityLabels).map(([k,label])=><option key={k} value={k}>{label}</option>)}</select></label>
        <label className="grid min-w-0 gap-1">{t("אופי עבודה", "Work mode")}<select name="workMode" defaultValue={workMode||""} className="min-h-11 rounded-xl border border-teal-200 bg-teal-50 px-2"><option value="">{t("הכול", "Any mode")}</option>{Object.entries(modeLabels).map(([k,label])=><option key={k} value={k}>{label}</option>)}</select></label>
        <label className="inline-flex min-h-11 items-center gap-2"><input type="checkbox" name="experience" value="no-experience" defaultChecked={!!experience}/>{t("ללא ניסיון, אם מצוין", "No experience, if stated")}</label>
      </div>
      <p className="mt-2 text-xs text-[#526b63]">{t("מסננים אלה חלים על מאגר CARVIO בישראל. נציג רק מידע שמופיע במשרה או במיקום שלה.", "These filters apply to CARVIO’s Israel index, using only details stated in the listing or location.")}</p>
    </details>
   </PublicSearchForm>
      {(city||posted||seniority||workMode||experience)&&q&&<nav className="mt-2 flex flex-wrap gap-2" aria-label={t("מסננים פעילים", "Active filters")}>
        {city&&<Link className="inline-flex min-h-11 items-center rounded-full border border-teal-200 px-3 text-sm text-teal-900" href={publicSearchUrl({...context,city:"",show:3})}>× <bdi className="ms-1">{city}</bdi><span className="sr-only"> {t("הסרת עיר", "Remove city")}</span></Link>}
        {posted&&<Link className="inline-flex min-h-11 items-center rounded-full border border-teal-200 px-3 text-sm text-teal-900" href={publicSearchUrl({...context,posted:"",show:3})}>× {posted==="24h"?t("24 שעות", "24 hours"):t("7 ימים", "7 days")}<span className="sr-only"> {t("הסרת תאריך", "Remove date")}</span></Link>}
        {seniority&&<Link className="inline-flex min-h-11 items-center rounded-full border border-teal-200 px-3 text-sm text-teal-900" href={publicSearchUrl({...context,seniority:undefined,show:3})}>× {seniorityLabels[seniority]}<span className="sr-only"> {t("הסרת רמת ניסיון", "Remove seniority filter")}</span></Link>}
        {workMode&&<Link className="inline-flex min-h-11 items-center rounded-full border border-teal-200 px-3 text-sm text-teal-900" href={publicSearchUrl({...context,workMode:undefined,show:3})}>× {modeLabels[workMode]}<span className="sr-only"> {t("הסרת אופי עבודה", "Remove work mode filter")}</span></Link>}
        {experience&&<Link className="inline-flex min-h-11 items-center rounded-full border border-teal-200 px-3 text-sm text-teal-900" href={publicSearchUrl({...context,experience:undefined,show:3})}>× {t("ללא ניסיון", "No experience")}</Link>}
      </nav>}
    </section>
   <PublicJourney search={context} />
   <PhaseOneSearchResult attempt={boundedPublicText(p[INDEXED_SEARCH_ATTEMPT],36)||null} total={matches?.total??null} />
   <SearchResultRecall jobId={boundedPublicText(p.focusJob,220)} />
   <div className="mx-auto mt-3 max-w-5xl"><IndexedSaveStatus language={language} /></div>
   {matches && matches.total > 0 && <section data-find-indexed aria-labelledby="find-indexed-heading" className="mx-auto mt-5 max-w-5xl rounded-2xl border border-teal-100 bg-white p-4 sm:p-6">
     <h1 id="find-indexed-heading" className="text-xl font-black">{t("משרות ממאגר CARVIO", "Jobs from the CARVIO index")}</h1>
     <p role="status" className="mt-1 text-sm font-semibold">{he?`מציגים ${matches.jobs.length} מתוך ${matches.total} משרות`:`Showing ${matches.jobs.length} of ${matches.total} jobs`} · <bdi>{q}</bdi> · {t("ישראל", "Israel")}{city && <> · <bdi>{city}</bdi></>}</p>
     <p className="mt-1 text-xs text-[#526b63]">{t("מאתרי הקריירה של החברות. בדקו זמינות באתר המקור לפני ההגשה.", "From employer career sites. Check availability at the source before applying.")}</p>
     {matches.directTotal===0&&<p className="mt-3 text-sm text-[#526b63]">{t("לא נמצאו התאמות ישירות. הנה תפקידים קרובים בלבד.", "No direct matches. Only related jobs are shown below.")}</p>}
     {directJobs.length > 0 && <ul className="mt-3 grid gap-2">{directJobs.map(job => indexedJobCard(job, false))}</ul>}
     {relatedJobs.length > 0 && <section data-find-related aria-label={t("משרות נוספות שעשויות לעניין אותך", "More jobs you might be interested in")} className="mt-4">
       <h2 className="text-base font-black text-[#0f766e]">{t("משרות נוספות שעשויות לעניין אותך", "More jobs you might be interested in")}</h2>
       <p className="mt-1 text-xs text-[#526b63]">{t("תפקידים סמוכים שאינם התאמה מדויקת לחיפוש.", "Adjacent roles that are not an exact match for this search.")}</p>
       <ul className="mt-2 grid gap-2">{relatedJobs.map(job => indexedJobCard(job, true))}</ul>
     </section>}
     {extra>0&&<PhaseOneSearchLink key={show} eventName="show_more_clicked" showMore href={publicSearchUrl({...context,show:show+extra})} className="mt-3 inline-flex min-h-11 items-center rounded-xl border border-teal-700 px-4 text-sm font-bold text-teal-900 hover:bg-teal-50">{he?`הצגת ${extra} משרות נוספות`:`Show ${extra} more jobs`}</PhaseOneSearchLink>}
     {extra===0&&!posted&&!seniority&&!workMode&&!experience&&matches.total > matches.jobs.length && <Link href={`/israel-jobs?${indexParams}`} className="mt-2 inline-flex min-h-11 items-center text-sm font-bold text-teal-800 underline">{t("לכל ההתאמות במאגר", "See all index matches")}</Link>}
   </section>}
   {widerSearchUrl && <section data-find-wider-location aria-label={t("הרחבת המיקום", "Broaden location")} className="mx-auto mt-5 max-w-5xl rounded-2xl border border-teal-100 bg-white p-4 sm:p-6"><p className="break-words text-sm text-[#134e4a]">{t("לא נמצאו משרות במאגר באזור שבחרתם. יש תוצאות במקומות אחרים בישראל.", "No indexed jobs match your chosen area. There are results elsewhere in Israel.")}</p><Link href={widerSearchUrl} className="mt-1 inline-flex min-h-11 items-center text-sm font-bold text-teal-800 underline underline-offset-4">{t("חיפוש בכל ישראל", "Search all of Israel")}</Link></section>}
   {matches?.total===0&&matches.alternatives.length>0&&<section className="mx-auto mt-3 max-w-5xl rounded-xl border border-teal-100 bg-white p-3" aria-label={t("מונחים לחיפוש נוסף", "Suggested searches")}><p className="text-sm font-semibold">{t("אפשר לנסות גם", "You can also try")}</p><div className="flex flex-wrap gap-2">{matches.alternatives.filter(role=>role.toLowerCase()!==q.toLowerCase()).slice(0,3).map(role=><Link key={role} href={`${publicSearchUrl({...context,q:role,show:3})}&fromAlternative=${encodeURIComponent(q)}`} className="inline-flex min-h-11 items-center px-2 text-sm font-semibold text-teal-900 underline"><bdi>{role}</bdi></Link>)}</div></section>}
   {boundedPublicText(p.fromAlternative)&&<Link href={publicSearchUrl({...context,q:boundedPublicText(p.fromAlternative),show:3})} className="mx-auto mt-2 flex min-h-11 max-w-5xl items-center text-sm font-semibold text-teal-900 underline">{t("חזרה לחיפוש המקורי", "Back to the original search")}</Link>}
   {q&&<details open={!matches?.total||p.edit==="1"} className="mx-auto mt-4 max-w-5xl rounded-2xl border border-teal-100 bg-white"><summary className="min-h-11 cursor-pointer px-4 py-3 text-sm font-bold text-teal-900">{t("חיפוש במקורות חיצוניים", "Search external sources")}</summary><section id="search-sources" aria-label={t("תוצאות חיפוש חיצוניות", "External search destinations")} className="mx-auto mt-5 max-w-5xl rounded-2xl border border-[#ccfbf1] bg-white/95 p-3 shadow-[0_16px_50px_rgba(19,78,74,0.08)] sm:p-7"><p role="status" className="mb-1 text-xs font-bold text-[#0f766e]">{matches?.total === 0 ? t("לא נמצאו התאמות במאגר CARVIO לחיפוש הזה.", "No matches in the CARVIO index for this search.") : !useIsraelIndex ? t("מאגר CARVIO מכסה כרגע משרות בישראל.", "The CARVIO index currently covers jobs in Israel.") : t("עוד מקומות לחפש בהם", "More places to look")}</p><div className="mb-3 flex items-center gap-2"><Search size={19} className="text-[#0f766e]"/><h2 className="text-lg font-black">{t("חיפוש באתרי דרושים חיצוניים", "Search external job sites")}</h2></div><div className="flex items-center justify-between gap-2"><p className="min-w-0 text-sm leading-6 text-[#526b63]"><bdi>{q}</bdi> · {[he ? (Object.keys(countries).find(key => countries[key] === providerCountry(country)) || country) : country,city].filter(Boolean).join(" · ")}</p><Link href={`${publicSearchUrl(context)}#edit-search`} className="shrink-0 rounded-lg border border-[#b9e5dc] px-3 py-2 text-xs font-bold text-[#0f766e]">{t("עריכה","Edit")}</Link></div><div className="mt-3 grid gap-2">{[...sorted.filter(route=>route.id==="linkedin"||route.id==="indeed").map(route=>({id:route.id,url:route.url,name:route.id==="linkedin"?"LinkedIn":"Indeed"})),{id:"glassdoor",name:"Glassdoor",url:providerCountry(country)==="Israel"?`https://www.glassdoor.com/Job/israel-${encodeURIComponent(q.trim().toLowerCase().replace(/\s+/g,"-"))}-jobs-SRCH_IL.0,6_IN119_KO7,${7+q.trim().replace(/\s+/g," ").length}.htm`:"https://www.glassdoor.com/Job/jobs.htm?"+new URLSearchParams({"sc.keyword":q,locKeyword:[city,providerCountry(country)].filter(Boolean).join(", ")}).toString()}].map(route=><a key={route.id} data-search-provider={route.id} href={route.url} target="_blank" rel="noopener noreferrer" className="flex min-h-14 items-center gap-3 rounded-xl border border-[#b9e5dc] bg-white px-3 py-2 text-[#18223c]"><span aria-hidden="true" className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-lg text-lg font-black text-white ${route.id==="linkedin"?"bg-[#0a66c2]":route.id==="indeed"?"bg-[#2557a7]":"bg-[#087c46]"}`}>{route.id==="linkedin"?"in":route.id==="indeed"?"i":"G"}</span><span className="min-w-0 flex-1"><span className="block text-sm font-bold">{route.name}</span><span className="block text-xs text-[#526b63]">{route.id==="linkedin"?t("משרות ורשת קשרים","Jobs and networking"):route.id==="indeed"?t("משרות ממגוון מעסיקים","Jobs across employers"):(providerCountry(country)==="Israel" && city ? t("חיפוש בכל ישראל (לא מוגבל לעיר)", "Search all of Israel (not filtered by city)") : t("משרות ומידע על חברות","Jobs and company insights"))}</span></span><span className="flex shrink-0 items-center gap-1 rounded-lg bg-[#e0f5ee] px-2 py-2 text-xs font-bold text-[#0f766e]">{t("חיפוש","Search")}<ExternalLink size={14}/></span></a>)}</div><details className="mt-2 text-xs text-[#526b63]"><summary className="cursor-pointer py-2">{t("מקורות נוספים","More sources")}</summary>{sorted.filter(route=>route.id!=="linkedin"&&route.id!=="indeed").map(route=><a key={route.id} data-search-provider={route.id} href={route.url} target="_blank" rel="noopener noreferrer" className="block py-3 text-[#0f766e]">{route.name}</a>)}{employerCareerUrl&&<a data-search-provider="careers" href={employerCareerUrl} target="_blank" rel="noopener noreferrer" className="block py-3 text-[#0f766e]">{t("משרות מאתרי החברות","Employer career sites")}</a>}</details><p className="mt-2 text-xs text-[#526b63]">{t("הקישורים פותחים חיפוש באתר אחר, לא מודעת משרה. בדקו זמינות באתר המקור.", "These links open searches on other sites, not individual jobs. Check availability at the source.")}</p></section></details>}
   {q&&<section className="mx-auto mt-4 max-w-5xl" aria-label={t("אפשרויות נוספות", "Other search options")}><div className="mt-4">{pasteJob}</div><details id="track-job" className="job-track-card mt-4 rounded-xl border border-[#99f6e4] bg-[#f0fdfa] p-3 sm:p-4"><summary className="min-h-11 cursor-pointer py-2 text-base font-bold text-[#0f766e]">{t("אין קישור? הוספה ידנית למעקב", "No link? Add a job manually")}</summary><p className="mt-1 text-xs leading-5 text-[#526b63]">{t("מלאו תפקיד וחברה, ו־CARVIO ישמור אותה בלוח ויזכיר מה הצעד הבא.","Add the role and company. CARVIO keeps it on your board and shows the next step.")}</p><PublicJobTrack language={language} workspaceUrl={workspaceUrl} /></details><div className="mt-4"><ShareSearchButton path={publicSearchUrl(context,{shared:true})} labels={{button:t("שיתוף החיפוש","Share search"),shared:t("החיפוש שותף.","Search shared."),copied:t("קישור החיפוש הועתק.","Search link copied."),error:t("לא ניתן לשתף או להעתיק את הקישור. נסו שוב.","Could not share or copy the link. Please try again.")}} /></div></section>}
   {!q && <div className="mx-auto mt-5 max-w-5xl">{pasteJob}</div>}
   <FindRadar language={language} profile={profile} successfulSearch={!!q&&!!country&&!!searchedAt} preview={phase2RadarOfferPreviewEnabled()} searchedAt={searchedAt} listedJobs={matches?.jobs.map(j=>({id:j.id,role:j.title,country:'Israel',city:j.location,workModel:j.workMode==='unknown'?'':j.workMode}))}
     candidate={chooseRadarOffer({zeroResults:useIsraelIndex&&matches?.total===0&&israelJobsIndex.jobs.length>0&&!israelJobsIndex.unavailableBoards?.length,meaningfulSearch:!!q&&!!profile.country&&(!useIsraelIndex||!!matches?.total)})}/>
   {q&&whatsappChannel}
   <PublicMobileNavigation language={language} searchHref={publicSearchUrl(context)} searchActive/>
   <footer className="mx-auto mt-12 max-w-5xl border-t border-[#ccfbf1] pt-5 text-center text-xs leading-6 text-[#526b63]">{t("CARVIO · זמינות המשרות נקבעת באתרי המקור", "CARVIO · Job availability is determined by the source sites")}</footer>
  </div>
 </main></IndexedSaveProvider>;
}
