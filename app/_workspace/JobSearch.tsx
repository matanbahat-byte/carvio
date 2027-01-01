import { JobRadar } from "@/components/job-radar";
import { SearchRoleAlternatives } from "@/components/search-role-alternatives";
import { SearchSourceCards } from "@/components/search-source-cards";
import { countryOptions, countryLabel, countryOptionsFor } from "@/lib/country-options";
import { selectedRoleAlternatives, suggestedRoleAlternatives, googleJobSearch, officialSearchUrl, searchPreferencesNeedReview, localizedSearchFilter, captureJobLink, jobLinkIdentity, uniqueSavedJobs } from "@/lib/job-search";
import { ArrowRight, ArrowUpRight, CheckCircle2, ChevronDown, CircleAlert, Plus, Search, ShieldCheck, SlidersHorizontal, X } from "lucide-react";

import { Field, Modal, SearchFilterNotice } from "./SharedViews";
import { emptyApplication, formatDate, isActiveApplicationStatus, makeId, roleSuggestions } from "./WorkspaceModel";
import type { WorkspaceProps } from "./useWorkspace";

type RenderJobRadarProps = WorkspaceProps<
  | "applications"
  | "language"
  | "searchProfile"
  | "setApplicationDraft"
  | "setNotice"
  | "setShowSmartCapture"
  | "setSmartCaptureError"
  | "setSmartCaptureSavedId"
  | "setSmartCaptureStep"
  | "setWorkspaceApplicationId"
  | "showSearchResults"
  | "submittedSearchProfile"
  | "switchView"
>;

export function renderJobRadar(workspace: RenderJobRadarProps["workspace"]) {
  const {
    applications,
    language,
    searchProfile,
    setApplicationDraft,
    setNotice,
    setShowSmartCapture,
    setSmartCaptureError,
    setSmartCaptureSavedId,
    setSmartCaptureStep,
    setWorkspaceApplicationId,
    showSearchResults,
    submittedSearchProfile,
    switchView,
  } = workspace;
  return <JobRadar language={language} profile={submittedSearchProfile || searchProfile} savedJob={(() => { const j = uniqueSavedJobs(applications.filter(item => item.role.trim() && item.company.trim() && isActiveApplicationStatus(item.status)).sort((a, b) => (Date.parse(b.lastActivityAt || b.capturedAt || b.appliedDate || "") || 0) - (Date.parse(a.lastActivityAt || a.capturedAt || a.appliedDate || "") || 0)))[0]; return j ? { role: j.role, country: j.country, city: j.location, workModel: j.workModel } : null; })()} successfulSearch={showSearchResults && !!submittedSearchProfile} onSelectJob={job => {
        const existing=applications.find(item=>jobLinkIdentity(item.jobUrl)===jobLinkIdentity(job.source_url));
        if(existing){switchView("applications");setWorkspaceApplicationId(existing.id);return;}
        if(!job.is_active||Date.parse(job.expires_at)<=Date.now()){setNotice(language==="he"?"אין מועמדות שמורה למשרה הזו, והיא כבר אינה זמינה לשמירה חדשה.":"No saved application exists for this job, and it is no longer available to save.");return;}
        setApplicationDraft({...emptyApplication,role:job.title,company:job.company,location:job.location,jobUrl:job.source_url,source:job.provider==='lever'?'Lever':'Greenhouse'});
        setSmartCaptureError("");setSmartCaptureSavedId(null);setSmartCaptureStep("review");setShowSmartCapture(true);
      }} />;
}

type JobSearchProps = WorkspaceProps<
  | "activeView"
  | "applications"
  | "broadenSearchSafely"
  | "copySearchQuery"
  | "draftSearchSource"
  | "expandedTools"
  | "jobInbox"
  | "language"
  | "lastCapturedApplicationId"
  | "openedSearchSource"
  | "recordActionEvent"
  | "resolvedSearch"
  | "runBroadenedSearch"
  | "runJobSearch"
  | "safeBroadeningLabel"
  | "saveInboxJob"
  | "saveSearchAsApplication"
  | "searchDraftChanged"
  | "searchOutcome"
  | "searchPreflightWarning"
  | "searchProfile"
  | "searchStep"
  | "searchTasks"
  | "setActiveView"
  | "setHiddenJobIds"
  | "setOpenedSearchSource"
  | "setSearchOutcome"
  | "setSearchStep"
  | "setSearchTasks"
  | "setShowAdvancedSearch"
  | "setShowSmartCapture"
  | "setSmartCaptureError"
  | "setSmartCaptureStep"
  | "setSmartCaptureUrl"
  | "setWorkspaceApplicationId"
  | "showAdvancedSearch"
  | "showCompanySearchLeads"
  | "showSearchResults"
  | "smartCaptureApplication"
  | "smartCaptureError"
  | "smartCaptureUrl"
  | "submittedSearch"
  | "submittedSearchProfile"
  | "submittedSearchSources"
  | "toggleSearchSkill"
  | "updateSearchProfile"
  | "updateSearchRole"
  | "visibleSearchSkillSuggestions"
>;

export function JobSearch({ workspace }: JobSearchProps) {
  const {
    activeView,
    applications,
    broadenSearchSafely,
    copySearchQuery,
    draftSearchSource,
    expandedTools,
    jobInbox,
    language,
    lastCapturedApplicationId,
    openedSearchSource,
    recordActionEvent,
    resolvedSearch,
    runBroadenedSearch,
    runJobSearch,
    safeBroadeningLabel,
    saveInboxJob,
    saveSearchAsApplication,
    searchDraftChanged,
    searchOutcome,
    searchPreflightWarning,
    searchProfile,
    searchStep,
    searchTasks,
    setActiveView,
    setHiddenJobIds,
    setOpenedSearchSource,
    setSearchOutcome,
    setSearchStep,
    setSearchTasks,
    setShowAdvancedSearch,
    setShowSmartCapture,
    setSmartCaptureError,
    setSmartCaptureStep,
    setSmartCaptureUrl,
    setWorkspaceApplicationId,
    showAdvancedSearch,
    showCompanySearchLeads,
    showSearchResults,
    smartCaptureApplication,
    smartCaptureError,
    smartCaptureUrl,
    submittedSearch,
    submittedSearchProfile,
    submittedSearchSources,
    toggleSearchSkill,
    updateSearchProfile,
    updateSearchRole,
    visibleSearchSkillSuggestions,
  } = workspace;
  return (
    <section className={`calm-view panel overflow-hidden job-search-panel ${activeView !== "search" ? "calm-view-hidden" : ""}`} id="job-search">
          <aside aria-label={language === "he" ? "אתגר חיפוש עבודה ב־7 דקות" : "7-minute job search reset"} className="mb-5 rounded-2xl border border-sky-400/30 bg-sky-500/10 p-4 sm:p-5">
            <p className="text-xs font-semibold uppercase tracking-wider text-sky-300">{language === "he" ? "אתגר 7 הדקות · מתחילים כאן" : "7-minute reset · start here"}</p>
            <h3 className="mt-2 text-lg font-semibold text-slate-100">{language === "he" ? "מחיפוש מפוזר לצעד אחד ברור" : "From scattered tabs to one clear next step"}</h3>
            <p aria-live="polite" className="mt-2 inline-flex rounded-full border border-sky-300/30 bg-slate-950/40 px-3 py-1 text-xs font-semibold text-sky-200">{language === "he" ? (searchOutcome === "found" ? "הושלם: שמרתם הזדמנות. אפשר להמשיך למעקב אחריה." : openedSearchSource ? "שלב 3 מתוך 3: חזרו עם קישור למשרה ושמרו אותה." : showSearchResults ? "שלב 2 מתוך 3: בחרו מקור משרות ופתחו אותו." : "שלב 1 מתוך 3: הגדירו תפקיד והפעילו חיפוש.") : (searchOutcome === "found" ? "Done: opportunity saved. Continue tracking it." : openedSearchSource ? "Step 3 of 3: return with a job URL and save it." : showSearchResults ? "Step 2 of 3: choose and open a job source." : "Step 1 of 3: choose a role and start searching.")}</p>
            <p className="mt-1 text-sm leading-6 text-slate-300">{language === "he" ? "בחרו תפקיד, פתחו אתר משרות אחד לפחות, ושמרו הזדמנות למעקב. CARVIO פותח קישורים למקורות — המשרות עצמן מוצגות באתרים שלהם." : "Choose a role, open at least one job source, and save an opportunity to track. CARVIO opens source websites; job listings remain on those sites."}</p>
            <ol className="mt-3 grid gap-2 text-sm text-slate-200 sm:grid-cols-3">
              <li className="rounded-xl bg-slate-950/30 px-3 py-2"><span className="font-semibold text-sky-300">01</span> {language === "he" ? "הגדירו תפקיד וחפשו" : "Set a role and search"}</li>
              <li className="rounded-xl bg-slate-950/30 px-3 py-2"><span className="font-semibold text-sky-300">02</span> {language === "he" ? "פתחו מקור משרות" : "Open a job source"}</li>
              <li className="rounded-xl bg-slate-950/30 px-3 py-2"><span className="font-semibold text-sky-300">03</span> {language === "he" ? "שמרו הזדמנות להמשך" : "Save an opportunity to track"}</li>
            </ol>
            <p className="mt-3 text-xs text-slate-400">{language === "he" ? "7 דקות הן הזמנה להתנסות, לא הבטחה למשך הפעולה או למציאת משרה." : "Seven minutes is an invitation to try, not a guarantee of completion time or finding a job."}</p>
          </aside>
          <div className="job-search-heading">
            <div>
              <p className="eyebrow flex items-center gap-2 text-sky-300"><span className="emoji-bounce">✨</span> {language === "he" ? "חיפוש משרות" : "Job search"}</p>
              <h2 className="section-title">{language === "he" ? "איזו משרה אתם מחפשים?" : "What role are you looking for?"}</h2>
              <p className="mt-2 max-w-2xl text-sm leading-6 text-slate-400">{language === "he" ? "חיפוש אחד, כמה מקורות: LinkedIn, Indeed ואתרי חברות. בחרו טייטלים, פתחו תוצאות במקור ושמרו כאן את ההזדמנויות המתאימות." : "One search across LinkedIn, Indeed and company career pages. Choose your titles, explore results at the source and save promising opportunities here."}</p>
            </div>
            <div className="search-quality-card">
              <div><ShieldCheck className="h-5 w-5" /><span>{language === "he" ? "הגנת טריות" : "Freshness guard"}</span></div>
              <strong>{searchProfile.datePosted === "Past 24 hours" ? (language === "he" ? "חזק" : "Strong") : searchProfile.datePosted === "Past week" ? (language === "he" ? "טוב" : "Good") : (language === "he" ? "רחב" : "Broad")}</strong>
              <small>{language === "he" ? "בדיקת המשרה באתר המקור" : "Verify listings at the source"}</small>
            </div>
          </div>

          {searchProfile.lastSearchedAt && !showSearchResults && <div className="search-return-capture"><strong>{language === "he" ? "ממשיכים מהחיפוש הקודם" : "Continue your search"}</strong><p>{searchProfile.role} · {[searchProfile.location, localizedSearchFilter(searchProfile.country, language)].filter(Boolean).join(", ")}</p><button type="button" className="secondary-button" disabled={!resolvedSearch.role || !resolvedSearch.country || resolvedSearch.country === "Other"} onClick={runJobSearch}>{language === "he" ? "פתיחת המקורות עם ההעדפות השמורות" : "Open sources with saved preferences"}</button><a className="secondary-button" href={`/find?lang=${language}&q=${encodeURIComponent(searchProfile.role)}&country=${encodeURIComponent(searchProfile.country)}&city=${encodeURIComponent(searchProfile.location)}&searchedAt=${encodeURIComponent(searchProfile.lastSearchedAt || "")}`}>{language === "he" ? "שינוי חיפוש" : "Edit search"}</a></div>}
          {searchTasks.length > 0 && <section className="mt-5 space-y-3" aria-label={language === "he" ? "משימות החיפוש" : "Search tasks"}><h3>{language === "he" ? "משימות החיפוש שלכם" : "Your search tasks"}</h3>{searchTasks.map((task) => <article className="content-card" key={task.id}><strong>{task.role} · {task.location}</strong><p>{task.action}</p><small>{task.due ? formatDate(language, task.due, true) : (language === "he" ? "ללא מועד" : "No date")}</small><button className="secondary-button" onClick={() => setSearchTasks((items) => items.map((item) => item.id === task.id ? { ...item, completed: !item.completed } : item))} type="button">{task.completed ? (language === "he" ? "בוצע · פתיחה מחדש" : "Done · reopen") : (language === "he" ? "סימון כבוצע" : "Mark done")}</button></article>)}</section>}

          {expandedTools.search && (<div className={`advanced-section-body mobile-search-flow mobile-search-flow-${searchStep}`}>

          <div className="search-steps" aria-label={language === "he" ? "שלבי החיפוש" : "Search steps"}>
            <button aria-current={searchStep === 1 ? "step" : undefined} onClick={() => setSearchStep(1)} type="button"><span>1</span><p><strong>{language === "he" ? "מגדירים" : "Define"}</strong><small>{language === "he" ? "תפקיד ומיקום" : "Role and location"}</small></p></button>
            <i />
            <button aria-current={searchStep === 2 ? "step" : undefined} onClick={() => setSearchStep(2)} type="button"><span>2</span><p><strong>{language === "he" ? "מדייקים" : "Refine"}</strong><small>{language === "he" ? "טריות ומסננים" : "Freshness and filters"}</small></p></button>
            <i />
            <button aria-current={searchStep === 3 ? "step" : undefined} onClick={() => setSearchStep(3)} type="button"><span>3</span><p><strong>{language === "he" ? "מחפשים" : "Search"}</strong><small>{language === "he" ? "מקור אמין" : "Trusted source"}</small></p></button>
          </div>

          <div className="search-lock-card">
            <div className="search-lock-icon">📍</div>
            <div className="min-w-0 flex-1">
              <p className="text-xs font-semibold uppercase tracking-[0.16em] text-emerald-300">{language === "he" ? "החיפוש הנוכחי" : "Current search lock"}</p>
              <p className="mt-1 text-lg font-semibold text-slate-100">{resolvedSearch.role || (language === "he" ? "בחרו תפקיד" : "Choose a target role")}</p>
              <div className="mt-2 flex flex-wrap gap-2">
                <span>📍 {resolvedSearch.location || (language === "he" ? "בחרו עיר ומדינה" : "Choose city and country")}</span>
                <span>◎ {searchProfile.radius} km</span>
                <span>🕒 {localizedSearchFilter(searchProfile.datePosted, language)}</span>
              </div>
            </div>
          </div>

          <div className={`search-form-grid search-step-${searchStep} ${showAdvancedSearch ? "search-advanced-open" : "search-advanced-closed"} mt-6 grid gap-4 sm:grid-cols-2 lg:grid-cols-3`} id="search-form-fields">
            <Field label={language === "he" ? "תפקיד יעד" : "Target role"}><input className="form-control" list="carvio-role-options" onChange={(event) => updateSearchRole(event.target.value)} placeholder={language === "he" ? "הקלד תפקיד" : "Enter job title"} value={searchProfile.role} /><datalist id="carvio-role-options">{roleSuggestions.map((role) => <option key={role} value={role} />)}</datalist></Field>
            {searchPreferencesNeedReview(searchProfile) && <p className="search-skills-helper" role="status">{language === "he" ? "התפקיד השתנה. ההעדפות הקודמות נשמרו — בדקו את הכישורים והמסננים לפני החיפוש." : "Role changed. Your previous preferences are preserved — review skills and filters before searching."}</p>}
            <Field label={language === "he" ? "מדינה" : "Country"}><select className="form-control" onChange={(event) => updateSearchProfile({ country: event.target.value, location: "" })} value={searchProfile.country}><option value="" disabled>{language === "he" ? "בחרו מדינה" : "Choose a country"}</option>{searchProfile.country === "Other" && <option value="Other" disabled>{language === "he" ? "בחרו מדינה נתמכת — חיפוש גלובלי אינו זמין" : "Choose a supported country — global search is unavailable"}</option>}{countryOptionsFor(language).filter((country) => country !== "Other").map((country) => <option key={country} value={country}>{countryLabel(country, language)}</option>)}</select></Field>
            <Field label={language === "he" ? "עיר או אזור (אופציונלי)" : "City / area (optional)"}><input className="form-control" onChange={(event) => updateSearchProfile({ location: event.target.value })} placeholder={language === "he" ? "הקלד עיר" : "Enter city"} value={searchProfile.location} /></Field>
            <Field label={language === "he" ? "רדיוס חיפוש" : "Search radius"}><select className="form-control" onChange={(event) => updateSearchProfile({ radius: event.target.value })} value={searchProfile.radius}>{["5", "10", "25", "50", "100"].map((radius) => <option key={radius} value={radius}>{radius} km</option>)}</select></Field>
            <Field label={language === "he" ? "דרגה" : "Seniority"}><select className="form-control" onChange={(event) => updateSearchProfile({ seniority: event.target.value })} value={searchProfile.seniority}><option value="">{language === "he" ? "כל דרגה" : "Any level"}</option>{["Entry level", "Associate", "Mid-Senior level", "Director", "Executive"].map((value) => <option key={value} value={value}>{localizedSearchFilter(value, language)}</option>)}</select></Field>
            <Field label={language === "he" ? "סוג העסקה" : "Employment type"}><select className="form-control" onChange={(event) => updateSearchProfile({ employmentType: event.target.value })} value={searchProfile.employmentType}><option value="">{language === "he" ? "כל סוג" : "Any type"}</option>{["Full-time", "Part-time", "Contract", "Temporary", "Internship"].map((value) => <option key={value} value={value}>{localizedSearchFilter(value, language)}</option>)}</select></Field>
            <Field label={language === "he" ? "מודל עבודה" : "Work model"}><select className="form-control" onChange={(event) => updateSearchProfile({ workModel: event.target.value })} value={searchProfile.workModel}><option value="">{language === "he" ? "כל מודל" : "Any model"}</option>{["Remote", "Hybrid", "On-site"].map((value) => <option key={value} value={value}>{localizedSearchFilter(value, language)}</option>)}</select></Field>
            <Field label={language === "he" ? "מועד פרסום" : "Date posted"}><select className="form-control" onChange={(event) => updateSearchProfile({ datePosted: event.target.value })} value={searchProfile.datePosted}>{["Past 24 hours", "Past week", "Past month", "Any time"].map((value) => <option key={value} value={value}>{localizedSearchFilter(value, language)}</option>)}</select></Field>
            <Field label={language === "he" ? "תחום" : "Industry"}><input className="form-control" onChange={(event) => updateSearchProfile({ industry: event.target.value })} placeholder={language === "he" ? "SaaS, בריאות, קמעונאות…" : "SaaS, healthcare, retail…"} value={searchProfile.industry} /></Field>
          </div>
          <SearchRoleAlternatives selected={selectedRoleAlternatives(searchProfile)} suggestions={suggestedRoleAlternatives(searchProfile.role)} profile={searchProfile} language={language} onChange={(alternativeRoles) => updateSearchProfile({ alternativeRoles })} />
          <button aria-expanded={showAdvancedSearch} className="search-advanced-toggle" onClick={() => setShowAdvancedSearch((current) => !current)} type="button"><SlidersHorizontal className="h-4 w-4" />{showAdvancedSearch ? (language === "he" ? "הסתרת מסננים נוספים" : "Hide extra filters") : (language === "he" ? "מסננים נוספים" : "More filters")}<ChevronDown className={`h-4 w-4 transition ${showAdvancedSearch ? "rotate-180" : ""}`} /></button>

          <fieldset className="mt-5"><legend className="text-sm font-medium text-slate-200">{language === "he" ? "מיומנויות — ניתן לבחור או להקליד" : "Skills — select or type your own"}</legend><p className="search-skills-helper">{visibleSearchSkillSuggestions.length ? (language === "he" ? "הצעות לפי משפחת התפקיד. כישורים נשמרים כהעדפה, אלא אם תבחרו לדרוש אותם בחיפוש." : "Suggestions for this role family. Skills stay preferences unless you choose to require them in the search.") : (language === "he" ? "אין עדיין הצעות מותאמות לתפקיד הזה. אפשר להקליד כישורים בעצמכם." : "No tailored suggestions for this role yet. Enter your own skills.")}</p><div className="mt-3 flex flex-wrap gap-2">{visibleSearchSkillSuggestions.map((skill) => { const selected = searchProfile.skills.split(",").map((item) => item.trim().toLowerCase()).includes(skill.toLowerCase()); return <button aria-pressed={selected} className={`skill-chip ${selected ? "skill-chip-selected" : ""}`} key={skill} onClick={() => toggleSearchSkill(skill)} type="button">{selected ? "✓ " : "+ "}{skill}</button>; })}</div><input aria-label={language === "he" ? "מיומנויות נוספות" : "Additional skills"} className="form-control mt-3" onChange={(event) => updateSearchProfile({ skills: event.target.value })} placeholder={language === "he" ? "מיומנויות נוספות, מופרדות בפסיקים" : "Additional skills, separated by commas"} value={searchProfile.skills} /><label className="search-skills-mode"><input type="checkbox" checked={searchProfile.skillsMode === "required"} onChange={(event) => updateSearchProfile({ skillsMode: event.target.checked ? "required" : "preference" })} />{language === "he" ? "לדרוש את כל הכישורים במילות החיפוש (עלול לצמצם תוצאות)" : "Require all skills in the query (may reduce results)"}</label></fieldset>

          <div className="freshness-shortcuts" aria-label={language === "he" ? "בחירת טריות מהירה" : "Quick freshness selection"}>
            <span>{language === "he" ? "כמה עדכני?" : "How fresh?"}</span>
            {["Past 24 hours", "Past week", "Past month"].map((value) => <button aria-pressed={searchProfile.datePosted === value} className={searchProfile.datePosted === value ? "freshness-active" : ""} key={value} onClick={() => updateSearchProfile({ datePosted: value })} type="button">{value === "Past 24 hours" ? (language === "he" ? "24 שעות" : "24 hours") : value === "Past week" ? (language === "he" ? "שבוע" : "Past week") : (language === "he" ? "חודש" : "Past month")}</button>)}
          </div>

          <section aria-label={language === "he" ? "בדיקת מסננים לפני החיפוש" : "Search filter preflight"} className={`search-preflight ${searchPreflightWarning ? "search-preflight-warning" : ""}`}>
            <div className="search-preflight-heading"><div><ShieldCheck className="h-4 w-4" /><strong>{language === "he" ? "בדיקה לפני פתיחת המקורות" : "Preflight before opening sources"}</strong></div><span>{searchPreflightWarning ? (language === "he" ? "כדאי להרחיב" : "Consider broadening") : (language === "he" ? "מוכן לחיפוש" : "Ready to search")}</span></div>
            <dl className="search-preflight-grid">
              <div><dt>{language === "he" ? "תפקיד" : "Role"}</dt><dd>{resolvedSearch.role || "—"}</dd></div>
              <div><dt>{language === "he" ? "מיקום" : "Location"}</dt><dd>{resolvedSearch.location || resolvedSearch.country || "—"}</dd></div>
              <div><dt>{language === "he" ? "רדיוס" : "Radius"}</dt><dd>{searchProfile.radius} km</dd></div>
              <div><dt>{language === "he" ? "טריות" : "Freshness"}</dt><dd>{localizedSearchFilter(searchProfile.datePosted, language)}</dd></div>
              <div><dt>{language === "he" ? "סוג העסקה" : "Employment"}</dt><dd>{searchProfile.employmentType ? localizedSearchFilter(searchProfile.employmentType, language) : (language === "he" ? "כל סוג" : "Any type")}</dd></div>
              <div><dt>{language === "he" ? "דרגה" : "Seniority"}</dt><dd>{searchProfile.seniority ? localizedSearchFilter(searchProfile.seniority, language) : (language === "he" ? "כל דרגה" : "Any level")}</dd></div>
            </dl>
            <p className="search-preflight-unit-note">{language === "he" ? "נשלח קישור עם המסננים המוצגים כאן; המקור עשוי להרחיב תוצאות. עבודה מרחוק אינה מבטיחה אפשרות לעבוד מכל מדינה." : "The link sends the filters shown here; the source may broaden results. Remote does not mean you can work from every country."}</p>
            {searchPreflightWarning && <p className="search-preflight-message"><CircleAlert className="h-4 w-4" />{searchPreflightWarning}</p>}
            {safeBroadeningLabel && <button className="search-broaden-button" onClick={broadenSearchSafely} type="button">{safeBroadeningLabel}<span>{language === "he" ? "התפקיד לא ישתנה" : "Role stays unchanged"}</span></button>}
          </section>

{(!showSearchResults || searchDraftChanged) && <SearchFilterNotice source={draftSearchSource} language={language} />}
          <div className="search-actions-grid mt-5 grid gap-4 lg:grid-cols-[1fr_auto_auto]"><Field label={language === "he" ? "מילות החרגה" : "Exclude keywords"}><input className="form-control" onChange={(event) => updateSearchProfile({ exclude: event.target.value })} placeholder={language === "he" ? "מכירות, התמחות, ג׳וניור…" : "sales, internship, junior…"} value={searchProfile.exclude} /></Field><button className="secondary-button self-end" disabled={!resolvedSearch.role || !resolvedSearch.country || resolvedSearch.country === "Other"} onClick={saveSearchAsApplication} type="button"><Plus className="h-4 w-4" /> {language === "he" ? "יצירת משימת חיפוש" : "Create search task"}</button><button className="primary-button search-launch-button self-end px-7" disabled={!resolvedSearch.role || !resolvedSearch.country} onClick={runJobSearch} type="button"><Search className="h-4 w-4" /> {language === "he" ? "חיפוש בכל המקורות" : "Search across sources"}</button></div>
          {!resolvedSearch.country && <p className="mt-2 text-xs text-amber-300">{language === "he" ? "יש לבחור מדינה. העיר אופציונלית." : "Choose a country. City is optional."}</p>}

          <p className="search-range-note">{language === "he" ? "טווח פרסום נבחר: " : "Selected posting window: "}{localizedSearchFilter(searchProfile.datePosted, language)}. {language === "he" ? "בחיפוש ראשון מתחילים בשבוע. סריקה חוזרת יכולה להתמקד ב־24 שעות, רק לפי בחירתכם." : "A first search starts with a week. Repeat scans can use 24 hours, only when you choose."}{searchProfile.lastSearchedAt && searchProfile.datePosted !== "Past 24 hours" && <button className="text-button" type="button" onClick={() => updateSearchProfile({ datePosted: "Past 24 hours" })}>{language === "he" ? "סריקה חוזרת: מעבר ל־24 שעות" : "Repeat scan: switch to 24 hours"}</button>}</p>
          {showSearchResults && searchDraftChanged && <div className="search-stale-notice" role="status"><p>{language === "he" ? "פרטי החיפוש השתנו. הקישור הקודם הוסר כדי שלא תפתחו חיפוש ישן." : "Search details changed. The previous link is hidden so you cannot open an outdated search."}</p><button type="button" className="primary-button" disabled={!resolvedSearch.role || !resolvedSearch.country || resolvedSearch.country === "Other"} onClick={runJobSearch}>{language === "he" ? "עדכון החיפוש" : "Update search"}</button></div>}
          {showSearchResults && !searchDraftChanged && submittedSearchProfile && submittedSearch && <div aria-label={language === "he" ? "קישורי החיפוש מוכנים" : "Search links ready"} className="search-results-shell" id="search-results" tabIndex={-1}><div className="search-results-heading"><div><p className="font-semibold text-slate-200">{language === "he" ? `החיפוש שלכם בכל המקורות` : `Your search across sources`}</p><p className="text-sm text-slate-500">“{submittedSearch.role}” · {submittedSearch.location || localizedSearchFilter(submittedSearch.country, language)} · {localizedSearchFilter(submittedSearchProfile.datePosted, language)}</p>{searchDraftChanged && <p className="search-draft-pending">{language === "he" ? "הפרטים השתנו. לחצו שוב על חיפוש כדי לעדכן את קישורי החיפוש." : "The details changed. Search again to update the search links."}</p>}</div><span><ShieldCheck className="h-4 w-4" />{language === "he" ? "קישורי החיפוש מוכנים" : "Search links ready"}</span></div>
          {<section className="search-return-capture" aria-label={language === "he" ? "שמירה לאחר החיפוש" : "Save after searching"}>
            <div><strong>{searchOutcome === "found" ? (language === "he" ? "מצאתם עוד משרה? אפשר לשמור גם אותה" : "Found another job? Save it here too") : (language === "he" ? (openedSearchSource ? `מצאתם משהו ב־${openedSearchSource}?` : "כבר מצאתם משרה מעניינת?") : (openedSearchSource ? `Found something on ${openedSearchSource}?` : "Already found an interesting job?"))}</strong><p>{language === "he" ? "מצאתם משרה? חזרו לכאן והדביקו את הקישור שלה" : "Found a job? Return here and paste its link"}</p></div>
            <label htmlFor="search-return-url">{language === "he" ? "קישור למשרה שמצאתם" : "Link to the job you found"}</label>
            <p id="search-return-url-hint" className="text-sm text-slate-300">{language === "he" ? "העתיקו את הקישור למודעת המשרה עצמה, ולא את עמוד תוצאות החיפוש." : "Copy the individual job listing link, not the search results page."}</p>
            <input id="search-return-url" type="url" className="form-control" aria-invalid={Boolean(smartCaptureError)} aria-describedby={smartCaptureError ? "search-return-url-hint search-return-url-error" : "search-return-url-hint"} value={smartCaptureUrl} onChange={(event) => { setSmartCaptureUrl(event.target.value); setSmartCaptureError(""); }} placeholder="https://…" />
            {smartCaptureError && <p id="search-return-url-error" role="alert">{smartCaptureError}</p>}
            <button className="primary-button" type="button" disabled={!smartCaptureUrl.trim()} onClick={() => { try { captureJobLink(smartCaptureUrl); } catch (error) { const searchPage = error instanceof Error && error.message === "Search results URL is not a job listing"; setSmartCaptureError(searchPage ? (language === "he" ? "זה קישור לתוצאות חיפוש. פתחו משרה מסוימת והעתיקו את הקישור שלה." : "This is a search results link. Open a specific job and copy its URL.") : (language === "he" ? "יש להדביק קישור תקין למשרה שמתחיל ב־https:// או http://." : "Paste a valid job URL starting with https:// or http://.")); return; } setSmartCaptureStep("link"); setShowSmartCapture(true); smartCaptureApplication(); }}>{language === "he" ? "בדיקה ושמירה ב־CARVIO" : "Review and save to CARVIO"}</button>
          </section>}
          <SearchSourceCards sources={submittedSearchSources} profile={submittedSearchProfile} language={language} careerUrl={officialSearchUrl(submittedSearchProfile, language)} anyTimeUrl={submittedSearchProfile.datePosted !== "Any time" ? googleJobSearch(submittedSearchProfile, language, { anyTime: true }).url : undefined} onCopy={(query) => { void copySearchQuery(query); }} onOpen={(sourceType) => { setOpenedSearchSource(sourceType); recordActionEvent("search_opened_by_source", "search", { sourceType }); }} filterNotice={(source) => <SearchFilterNotice source={source} language={language} onCopy={() => { void copySearchQuery(source.query); }} />} />
          {showCompanySearchLeads && <section className="job-inbox"><div className="job-inbox-heading"><div><p className="eyebrow text-emerald-300">{language === "he" ? "תיבת המשרות" : "Job inbox"}</p><h3>{language === "he" ? "נקודות פתיחה מותאמות לפרופיל שלך" : "Profile-matched starting points"}</h3><p>{language === "he" ? "Carvio מרכז מסלולי חיפוש ממוקדים, מסיר כפילויות ומאפשר לשמור כל הזדמנות. יש לאמת שהמשרה פעילה באתר המקור." : "Carvio organizes focused search leads, removes duplicates, and lets you save each opportunity. Always verify availability at the source."}</p></div><span>{jobInbox.length} {language === "he" ? "הצעות" : "leads"}</span></div><div className="job-inbox-list">{jobInbox.map((item) => { const saved = applications.some((application) => application.company.toLowerCase() === item.company.toLowerCase() && application.role.toLowerCase() === item.role.toLowerCase()); return <article className="job-inbox-card" key={item.id}><div className="job-inbox-logo">{item.company.slice(0, 1)}</div><div className="job-inbox-main"><div><strong>{item.role}</strong><span>{item.company} · {item.location}</span></div><p><span>🎯 {item.match}% {language === "he" ? "התאמה" : "match"}</span><span>🕒 {item.posted}</span><span>🔗 {item.source}</span></p><small>{item.reason}</small></div><div className="job-inbox-actions">{saved ? <span className="job-inbox-saved"><CheckCircle2 className="h-4 w-4" />{language === "he" ? "במועמדויות" : "In Applications"}</span> : <><button onClick={() => saveInboxJob(item)} type="button"><Plus className="h-4 w-4" />{language === "he" ? "שמירה" : "Save"}</button><button onClick={() => saveInboxJob(item, true)} type="button">{language === "he" ? "כבר הגשתי" : "Already applied"}</button></>}<a href={item.url} rel="noreferrer" target="_blank">{language === "he" ? "בדיקה במקור" : "Verify & apply"}<ArrowUpRight className="h-4 w-4" /></a><button aria-label={language === "he" ? "הסתרת ההצעה" : "Hide lead"} onClick={() => setHiddenJobIds((items) => [...items, item.id])} type="button"><X className="h-4 w-4" /></button></div></article>; })}</div></section>}
          <div className="search-honesty-note"><CircleAlert className="h-5 w-5" /><div><strong>{language === "he" ? "מדוע עדיין חשוב לבדוק את המשרה?" : "Why should you still verify the listing?"}</strong><p>{language === "he" ? "Carvio שולח את השאילתה והמסננים המוצגים למעלה, אך אינו שולט בדירוג החיצוני. אם LinkedIn מציג “No matching jobs found”, השורות הממומנות או “Jobs you may be interested in” שמתחת אינן תוצאות של חיפוש Carvio ואין להתייחס אליהן כהתאמות. גם Indeed ו־Google עשויים להוסיף המלצות או תוצאות קרובות." : "Carvio sends the query and filters shown above but does not control external ranking. If LinkedIn says “No matching jobs found,” sponsored rows or “Jobs you may be interested in” below it are not Carvio search matches. Indeed and Google may also add nearby or personalized suggestions."}</p></div></div></div>}
          {showSearchResults && !searchDraftChanged && submittedSearchProfile && <section aria-live="polite" className={`search-outcome-panel search-outcome-${searchOutcome}`}>
            {searchOutcome === "unreviewed" && <div className="search-outcome-actions"><button className="secondary-button" onClick={() => setSearchOutcome("none")} type="button"><Search className="h-4 w-4" />{language === "he" ? "לא נמצאו תוצאות מדויקות" : "No exact results"}</button></div>}
            {searchOutcome === "found" && <div className="search-outcome-resolution"><CheckCircle2 className="h-5 w-5" /><div><strong>{language === "he" ? "המשרה נשמרה במועמדויות." : "Your job is saved in Applications."}</strong><p>{language === "he" ? "פתחו אותה כדי לבדוק את הפרטים ולקדם את הפעולה הבאה." : "Open it to review the details and move your next action forward."}</p></div><button className="primary-button" onClick={() => { setActiveView("applications"); if (applications.some((item) => item.id === lastCapturedApplicationId)) setWorkspaceApplicationId(lastCapturedApplicationId); }} type="button">{language === "he" ? "פתיחת המשרה שנשמרה" : "Open saved job"}<ArrowRight className="h-4 w-4" /></button></div>}
            {searchOutcome === "none" && <div className="search-outcome-resolution search-outcome-empty"><CircleAlert className="h-5 w-5" /><div><strong>{safeBroadeningLabel || (language === "he" ? "החיפוש כבר רחב" : "Search is already broad")}</strong><p>{language === "he" ? "נשנה בכל פעם מסנן אחד בלבד, נריץ מחדש ונשאיר את שם התפקיד ללא שינוי." : "We will change one filter at a time, rerun the search, and keep the target role unchanged."}</p></div>{safeBroadeningLabel ? <button className="search-broaden-button" onClick={runBroadenedSearch} type="button">{safeBroadeningLabel}<span>{language === "he" ? "והרצה מחדש" : "and rerun"}</span></button> : <button className="secondary-button" onClick={() => setSearchOutcome("unreviewed")} type="button">{language === "he" ? "חזרה למסלולי החיפוש" : "Back to search routes"}</button>}</div>}
          </section>}
          </div>)}
        </section>
  );
}

type SearchTaskDialogProps = WorkspaceProps<
  | "language"
  | "searchTaskDraft"
  | "setNotice"
  | "setSearchTaskDraft"
  | "setSearchTasks"
  | "setShowSearchTaskModal"
  | "showSearchTaskModal"
>;

export function SearchTaskDialog({ workspace }: SearchTaskDialogProps) {
  const {
    language,
    searchTaskDraft,
    setNotice,
    setSearchTaskDraft,
    setSearchTasks,
    setShowSearchTaskModal,
    showSearchTaskModal,
  } = workspace;
  return (
    showSearchTaskModal && <Modal title={language === "he" ? "משימת חיפוש" : "Search task"} onClose={() => setShowSearchTaskModal(false)}>
        <form className="space-y-4" onSubmit={(event) => { event.preventDefault(); setSearchTasks((items) => [{ ...searchTaskDraft, id: makeId("search-task"), completed: false }, ...items]); setShowSearchTaskModal(false); setNotice(language === "he" ? "משימת החיפוש נשמרה בחיפוש משרות." : "Search task saved in Job Search."); }}>
          <Field label={language === "he" ? "תפקיד (חובה)" : "Role (required)"}><input className="form-control" required value={searchTaskDraft.role} onChange={(event) => setSearchTaskDraft((item) => ({ ...item, role: event.target.value }))} /></Field>
          <Field label={language === "he" ? "מיקום" : "Location"}><input className="form-control" value={searchTaskDraft.location} onChange={(event) => setSearchTaskDraft((item) => ({ ...item, location: event.target.value }))} /></Field>
          <Field label={language === "he" ? "פעולה (חובה)" : "Action (required)"}><input className="form-control" required value={searchTaskDraft.action} onChange={(event) => setSearchTaskDraft((item) => ({ ...item, action: event.target.value }))} /></Field>
          <Field label={language === "he" ? "מועד" : "Due date and time"}><input className="form-control" type="datetime-local" value={searchTaskDraft.due} onChange={(event) => setSearchTaskDraft((item) => ({ ...item, due: event.target.value }))} /></Field>
          <button className="primary-button" type="submit">{language === "he" ? "שמירת המשימה" : "Save task"}</button>
        </form>
      </Modal>
  );
}
