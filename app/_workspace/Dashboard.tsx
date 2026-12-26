import { MarketCharts } from "@/components/market-charts";
import { MySearchCharts } from "@/components/my-search-charts";
import { WhatsAppChannelLink } from "@/components/whatsapp-channel-link";
import { InsightsTeaser } from "@/components/insights-teaser";
import { SampleApplicationsBoard } from "@/components/sample-applications-board";
import { HeroClimb } from "@/components/hero-climb";
import { HomePublicSearch } from "@/components/home-public-search";
import { WorkspaceWhatsAppChannelBanner } from "@/components/whatsapp-channel-banner";
import { JobAlertsLanding } from "@/components/job-alerts-landing";
import { ProfessionDirectory } from "@/components/profession-directory";
import { recommendationExplanation } from "@/lib/recommendations";
import Image from "next/image";
import { countryOptions, countryLabel } from "@/lib/country-options";
import { searchPreferencesNeedReview, localizedSearchFilter, jobSearchSources, savedJobListingUrl, uniqueSavedJobs } from "@/lib/job-search";
import { greetingForHour } from "@/lib/ux-context";
import { emitProductEvent } from "@/lib/product-analytics";
import { ArrowDown, ArrowRight, ArrowUpRight, BriefcaseBusiness, CalendarClock, CheckCircle2, ChevronDown, ChevronRight, CircleAlert, CircleHelp, Clock3, ExternalLink, FileCheck2, HeartHandshake, Link as LinkIcon, ListChecks, MessagesSquare, Pencil, Palette, Plus, Search, ShieldCheck, Sparkles, Moon, Sun, Target, TrendingUp, Users2, X, Zap } from "lucide-react";
import { CloudAccount, WelcomeAccountAccess } from "@/components/cloud-account";

import { renderCareerToolsSection } from "./CareerTools";
import { LanguageSwitcher, renderMobileNavigation } from "./SharedViews";
import { ColorTheme, formatDate, isActiveApplicationStatus } from "./WorkspaceModel";
import type { WorkspaceProps } from "./useWorkspace";

type RenderNextStepAreaProps = WorkspaceProps<
  | "applications"
  | "demoMode"
  | "enterWorkspace"
  | "homeSteps"
  | "hydrated"
  | "language"
  | "openInterviewPreparation"
  | "openQuickAdd"
  | "setShowSmartCapture"
  | "setWorkspaceApplicationId"
  | "switchView"
>;

export function renderNextStepArea(workspace: RenderNextStepAreaProps["workspace"], where: "landing" | "workspace") {
  const {
    applications,
    demoMode,
    enterWorkspace,
    homeSteps,
    hydrated,
    language,
    openInterviewPreparation,
    openQuickAdd,
    setShowSmartCapture,
    setWorkspaceApplicationId,
    switchView,
  } = workspace;

  if (demoMode || !hydrated) return null;
  const he = language === "he";
  const open = (applicationId: string) => {
    emitProductEvent("next_step_opened", { screen: where });
    if (where === "landing") enterWorkspace();
    setShowSmartCapture(false); // A finished capture can be restored from storage; it must not cover the application the user chose.
    switchView("applications");
    setWorkspaceApplicationId(applicationId);
  };
  if (!applications.length) {
    if (where === "landing") return null;
    return <section className="next-step-area" data-next-step-area="empty" aria-labelledby="next-step-title-empty"><h2 id="next-step-title-empty">{he ? "הצעד הבא שלי" : "My next step"}</h2><p>{he ? "עוד אין מועמדויות במעקב. הוסיפו אחת וכאן יופיע הצעד הבא." : "No applications in your tracker yet. Add one and your next step shows up here."}</p><button type="button" className="next-step-add" onClick={() => { emitProductEvent("next_step_add_clicked", { screen: where }); openQuickAdd(); }}><Plus className="h-4 w-4" />{he ? "הוספה למעקב" : "Add to tracking"}</button></section>;
  }
  if (!homeSteps.length) return null;
  const noScheduled = homeSteps.every((step) => step.kind === "set-step");
  return (
    <section className="next-step-area" data-next-step-area={noScheduled ? "unscheduled" : "steps"} aria-labelledby={`next-step-title-${where}`}>
      <h2 id={`next-step-title-${where}`}>{he ? "הצעד הבא שלי" : "My next step"}</h2>
      {noScheduled && <p>{he ? "אין עדיין צעדים מתוזמנים. בחרו מועמדות וקבעו את הצעד הבא." : "No scheduled steps yet. Pick an application and set the next step."}</p>}
      <ul>
        {homeSteps.map((step) => {
          const application = applications.find((item) => item.id === step.applicationId);
          return (
            <li key={step.id} data-next-step-kind={step.kind}>
              <button type="button" className="next-step-item" onClick={() => open(step.applicationId)}>
                <span><strong>{step.label}</strong><small>{step.detail}{step.when && step.kind === "due" ? ` · ${step.when}` : ""}</small></span>
                <ArrowUpRight className="h-4 w-4" aria-hidden="true" />
              </button>
              {step.interview && application && <button type="button" className="next-step-prep" onClick={() => { emitProductEvent("next_step_interview_prep", { screen: where }); if (where === "landing") enterWorkspace(); setShowSmartCapture(false); openInterviewPreparation(application); }}>{he ? "הכנה לראיון" : "Prepare for interview"}</button>}
            </li>
          );
        })}
      </ul>
    </section>
  );
}

type LandingProps = WorkspaceProps<
  | "activeView"
  | "applications"
  | "cloudAccountStatus"
  | "copy"
  | "demoMode"
  | "enterWorkspace"
  | "homeSteps"
  | "hydrated"
  | "insightPanel"
  | "landingIntent"
  | "language"
  | "navigateToSection"
  | "openCareerTool"
  | "openCloudAccount"
  | "openInterviewPreparation"
  | "openQuickAdd"
  | "setActiveView"
  | "setInsightPanel"
  | "setLanguage"
  | "setShowCommandBar"
  | "setShowMobileMore"
  | "setShowQuickAdd"
  | "setShowSmartCapture"
  | "setWorkspaceApplicationId"
  | "showMobileMore"
  | "signupDisclosure"
  | "statusLabel"
  | "switchView"
  | "theme"
>;

export function Landing({ workspace }: LandingProps) {
  const {
    applications,
    demoMode,
    enterWorkspace,
    hydrated,
    landingIntent,
    language,
    openCareerTool,
    openQuickAdd,
    setShowSmartCapture,
    setWorkspaceApplicationId,
    signupDisclosure,
    statusLabel,
    switchView,
    theme,
  } = workspace;
  const landingMine = demoMode || !hydrated ? [] : applications.map((application) => { const st = String(application.status); const tone = /interview/i.test(st) ? "interview" : /offer/i.test(st) ? "offer" : /reject|withdraw|accept|closed/i.test(st) ? "closed" : /save|wish/i.test(st) ? "saved" : /appl/i.test(st) ? "applied" : "waiting"; const next = application.nextStep ? `${application.nextStepDue ? `${formatDate(language, application.nextStepDue, true)} · ` : ""}${application.nextStep}` : undefined; return { id: application.id, role: application.role, company: application.company, statusText: statusLabel(application.status), tone, next } as const; });

  return (
    <main className={`carvio-welcome welcome-theme-${theme}`} dir={language === "he" ? "rtl" : "ltr"}>
        <header className="welcome-nav carvio-language-bar" dir="ltr">
          <strong>CARVIO</strong>
          <LanguageSwitcher workspace={workspace} />
        </header>
          <div className="mx-auto w-full max-w-sm px-4 text-center">
            <details ref={signupDisclosure} className="welcome-signin-details" onToggle={(event) => { if ((event.currentTarget as HTMLDetailsElement).open && !new URLSearchParams(window.location.search).has("auth")) emitProductEvent("landing_cta_clicked", { method: "signin_toggle" }); }}><summary className="welcome-signin-cta mx-auto">{language === "he" ? "הרשמה בחינם / כניסה" : "Sign up free / Sign in"}</summary>
              <WelcomeAccountAccess language={language} onContinueLocal={enterWorkspace} compact />
            </details>
          </div>
        <section className="welcome-hero">
          <div className="welcome-copy">
            <HeroClimb language={language} />
            <h1>{language === "he" ? "בואו נמצא את העבודה הבאה שלכם" : "Let’s find your next job"}</h1>
            <p className="welcome-value-line">{language === "he" ? "חיפוש משרות, התאמת קורות חיים וניהול חיפוש העבודה במקום אחד. הכל בחינם." : "Search jobs, match your CV and track applications in one place. All free."}</p>
            <HomePublicSearch language={language} />
            <div className="my-3 flex flex-wrap items-center justify-center gap-2">
              <button type="button" className="min-h-11 rounded-xl bg-teal-800 px-5 font-bold text-white" onClick={() => {
                const panel = signupDisclosure.current;
                if (!panel) return;
                panel.open = true;
                panel.querySelector("summary")?.focus();
                panel.scrollIntoView({block:"start"});
              }}>{language === "he" ? "להרשמה בחינם" : "Sign up free"}</button>
              <WhatsAppChannelLink language={language} />
            </div>
            <p className="text-center text-sm text-teal-900">{language === "he" ? "יותר מ־80 חשבונות מאומתים כבר התחברו ל־CARVIO" : "Over 80 verified accounts have signed in to CARVIO"}</p>
            <section className="p0-cv-entry" aria-labelledby="p0-cv-title">
              <div><h2 id="p0-cv-title">{language === "he" ? "לפני ששולחים קורות חיים, בודקים התאמה" : "Check your CV before you apply"}</h2><p>{language === "he" ? "גלו מה חסר ואיך לשפר את ההתאמה למשרה." : "See what’s missing and how to improve your match."}</p></div>
              <button className="p0-cv-button" type="button" data-home-career-tool="cv-entry" onClick={() => { enterWorkspace(); switchView("tools"); openCareerTool("cv"); }}><FileCheck2 size={17} aria-hidden="true" />{language === "he" ? "בדיקת התאמה בחינם" : "Check my CV for free"}</button>
            </section>
            {renderNextStepArea(workspace, "landing")}
            <div className="welcome-primary-actions" data-landing-intent={landingIntent}>
              <a href={`/find?lang=${language}#paste-job`} className="mx-auto inline-flex min-h-11 items-center px-2 text-sm font-bold text-[#0f665b] underline underline-offset-4" data-landing-action="paste">{language === "he" ? "כבר יש לי קישור למשרה" : "I already have a job link"}</a>
            </div>
            <a className="welcome-alerts-link" href="#job-alerts">{language === "he" ? "התראות משרות במייל בחינם" : "Free job alerts by email"}</a>
            <div className="my-3 flex justify-center"><WhatsAppChannelLink language={language} /></div>
            <SampleApplicationsBoard language={language} onAddFirst={() => { emitProductEvent("landing_cta_clicked", { method: "sample_board_add" }); enterWorkspace(); openQuickAdd(); }} mine={landingMine} onOpenRow={(applicationId) => { emitProductEvent("next_step_opened", { screen: "landing_board" }); enterWorkspace(); setShowSmartCapture(false); switchView("applications"); setWorkspaceApplicationId(applicationId); }} />
          </div>

          <div className="welcome-career-tools">{renderCareerToolsSection(workspace, "landing")}</div>
          <figure className="carvio-art carvio-art-landing"><Image alt={language === "he" ? "איור של אדם שמסדר משרות, אנשי קשר וצעדים בדרך אחת ברורה" : "Illustration of a person organizing jobs, contacts and next steps along one clear path"} height={479} loading="lazy" sizes="(max-width: 640px) 78vw, 340px" src="/carvio-landing-journey-v7.webp" width={640} /></figure>
        </section>
        <ProfessionDirectory language={language} featured />
        <JobAlertsLanding language={language} /><MarketCharts language={language} /><MySearchCharts language={language} applications={demoMode || !hydrated ? [] : applications} onAddFirst={() => { emitProductEvent("landing_cta_clicked", { method: "my_charts_add" }); enterWorkspace(); openQuickAdd(); }} />
        <section className="welcome-benefits">
          {[
            { Icon: BriefcaseBusiness, title: language === "he" ? "לארגן את החיפוש במקום אחד" : "Organize the search in one place", text: language === "he" ? "מועמדויות, קשרים, פגישות וצעדים הבאים נשארים בתמונה אחת ברורה." : "Keep applications, contacts, meetings, and next steps in one clear view." },
            { Icon: Target, title: language === "he" ? "לדעת מה הצעד הבא" : "Know the next move", text: language === "he" ? "Carvio מרכז את תשומת הלב בפעולה המועילה ביותר כרגע." : "Carvio focuses your attention on the most useful action right now." },
            { Icon: HeartHandshake, title: language === "he" ? "להחזיר את התנופה" : "Recover momentum", text: language === "he" ? "התקדמו לפי הפעולות שבשליטתכם, גם כשהתהליך אינו צפוי." : "Keep moving through the actions you control, even when the search is unpredictable." },
          ].map(({ Icon, title, text }) => <article key={title}><Icon className="h-5 w-5" /><h2>{title}</h2><p>{text}</p></article>)}
        </section>
        <footer className="welcome-footer"><a href={`/?workspace=1&demo=1&lang=${language}`}>{language === "he" ? "סיור עם נתוני דוגמה נפרדים" : "Explore with separate demo data"}</a><span>{language === "he" ? "Carvio · סביבת עבודה אישית לחיפוש עבודה" : "Carvio · Your personal job-search workspace"}</span></footer>
        {renderMobileNavigation(workspace, true)}
      </main>
  );
}

type DashboardProps = WorkspaceProps<
  | "activeView"
  | "analytics"
  | "applications"
  | "attentionPresentations"
  | "cloudAccountStatus"
  | "cloudWorkspace"
  | "completeApplicationAction"
  | "completeContactAction"
  | "contacts"
  | "copy"
  | "demoMode"
  | "dismissTodayRecommendation"
  | "enterWorkspace"
  | "executeAttentionAction"
  | "executeTodayPrimaryAction"
  | "goalStats"
  | "homeSteps"
  | "hydrated"
  | "language"
  | "markRecommendationHelpful"
  | "navigateToSection"
  | "nextBestActions"
  | "openCareerTool"
  | "openEditApplication"
  | "openEditContact"
  | "openInterviewPreparation"
  | "openQuickAdd"
  | "openRecommendationExplanation"
  | "primaryActionApplication"
  | "primaryActionContact"
  | "resolvedSearch"
  | "restoreCloudWorkspace"
  | "returningVisit"
  | "runJobSearch"
  | "searchProfile"
  | "searchProgress"
  | "selectTheme"
  | "setCloudAccountStatus"
  | "setContactQuery"
  | "setReturningVisit"
  | "setShowAppearance"
  | "setShowSmartCapture"
  | "setShowStaleReview"
  | "setShowTodayExplanation"
  | "setShowTodayOverflow"
  | "setWorkspaceApplicationId"
  | "showAppearance"
  | "showTodayExplanation"
  | "showTodayOverflow"
  | "snoozeApplication"
  | "snoozeContactAction"
  | "staleApplications"
  | "switchView"
  | "theme"
  | "todayActionPresentation"
  | "todayFocus"
  | "todayOverflowRef"
  | "updateSearchProfile"
  | "updateSearchRole"
  | "userProfile"
  | "viewAllAttention"
  | "weeklySavedOpportunities"
>;

export function Dashboard({ workspace }: DashboardProps) {
  const {
    activeView,
    analytics,
    applications,
    attentionPresentations,
    cloudAccountStatus,
    cloudWorkspace,
    completeApplicationAction,
    completeContactAction,
    contacts,
    copy,
    demoMode,
    dismissTodayRecommendation,
    executeAttentionAction,
    executeTodayPrimaryAction,
    goalStats,
    language,
    markRecommendationHelpful,
    navigateToSection,
    nextBestActions,
    openEditApplication,
    openEditContact,
    openRecommendationExplanation,
    primaryActionApplication,
    primaryActionContact,
    resolvedSearch,
    restoreCloudWorkspace,
    returningVisit,
    runJobSearch,
    searchProfile,
    searchProgress,
    selectTheme,
    setCloudAccountStatus,
    setContactQuery,
    setReturningVisit,
    setShowAppearance,
    setShowSmartCapture,
    setShowStaleReview,
    setShowTodayExplanation,
    setShowTodayOverflow,
    setWorkspaceApplicationId,
    showAppearance,
    showTodayExplanation,
    showTodayOverflow,
    snoozeApplication,
    snoozeContactAction,
    staleApplications,
    switchView,
    theme,
    todayActionPresentation,
    todayFocus,
    todayOverflowRef,
    updateSearchProfile,
    updateSearchRole,
    userProfile,
    viewAllAttention,
    weeklySavedOpportunities,
  } = workspace;
  return (
    <header className={`calm-view dashboard-v2 ${activeView !== "home" ? "calm-view-hidden" : ""}`} id="dashboard">
          <section className="home-search-first" aria-labelledby="home-search-first-title">
            <div className="home-search-first-copy"><h2 id="home-search-first-title" tabIndex={-1}>{language === "he" ? "חיפוש העבודה שלכם, במקום אחד" : "Your job search, all in one place"}</h2><p>{language === "he" ? "חפשו משרות באתרי דרושים, התאימו קורות חיים והתכוננו לראיונות — בחינם." : "Search on job sites, tailor your CV and prepare for interviews — for free."}</p></div>
            <form className="home-search-first-form" onSubmit={(event) => { event.preventDefault(); if (resolvedSearch.role && resolvedSearch.country && resolvedSearch.country !== "Other") { window.location.assign(`/find?lang=${language}&q=${encodeURIComponent(resolvedSearch.role)}&country=${encodeURIComponent(resolvedSearch.country)}&city=${encodeURIComponent(searchProfile.location || "")}&searchedAt=${encodeURIComponent(new Date().toISOString())}`); } }}>
              <label><span>{language === "he" ? "תפקיד" : "Role"}</span><input className="form-control" onChange={(event) => updateSearchRole(event.target.value)} placeholder={language === "he" ? "הקלד תפקיד" : "Enter job title"} value={searchProfile.role} /></label>
              <label><span>{language === "he" ? "מדינה" : "Country"}</span><select className="form-control" onChange={(event) => updateSearchProfile({ country: event.target.value, location: "" })} value={searchProfile.country === "Other" ? "" : searchProfile.country}><option value="" disabled>{language === "he" ? "בחרו מדינה" : "Choose a country"}</option>{countryOptions.filter((country) => country !== "Other").map((country) => <option key={country} value={country}>{countryLabel(country, language)}</option>)}</select></label>
              <label><span>{language === "he" ? "עיר (אופציונלי)" : "City (optional)"}</span><input className="form-control" onChange={(event) => updateSearchProfile({ location: event.target.value })} placeholder={language === "he" ? "הקלד עיר" : "Enter city"} value={searchProfile.location} /></label>
              <button className="home-search-first-cta" disabled={!(resolvedSearch.role && resolvedSearch.country && resolvedSearch.country !== "Other")} type="submit"><Search aria-hidden="true" className="h-4 w-4" />{language === "he" ? "חיפוש משרות" : "Search jobs"}</button>
            </form>
            {searchProfile.lastSearchedAt && <p className="home-search-first-note">{language === "he" ? "מולא מהחיפוש האחרון שלכם." : "Filled in from your last search."}</p>}
          </section>
          {!demoMode && activeView === "home" && cloudAccountStatus.email && <WorkspaceWhatsAppChannelBanner language={language} createdAt={cloudAccountStatus.createdAt || ""} />}
          {renderCareerToolsSection(workspace, "workspace")}
          {(applications.length > 0 || contacts.length > 0) && <section aria-label={language === "he" ? "החיפושים והמשרות השמורות שלכם" : "Your saved jobs and searches"} className="relative mb-7 overflow-hidden rounded-[30px] border border-slate-200 bg-slate-50 p-5 shadow-sm sm:p-8">
            <div className="relative flex flex-wrap items-start justify-between gap-3">
              <div>
                <p className="mb-2 flex items-center gap-2 text-xs font-extrabold tracking-wide text-teal-700"><Sparkles className="h-4 w-4" />{language === "he" ? "ההזדמנויות הבאות שלכם" : "YOUR NEXT OPPORTUNITIES"}</p>
                <h2 className="text-xl font-extrabold text-slate-900 sm:text-2xl">{language === "he" ? "המשרות והחיפושים שלכם, במקום אחד" : "Your saved jobs and searches in one place"}</h2>
                <p className="mt-2 text-sm leading-6 text-slate-600">{language === "he" ? "חזרו למשרות ששמרתם או פתחו חיפוש לפי ההעדפות שלכם." : "Your search is ready — pick a source to see live listings on its own website."}</p>
              </div>
              <div className="flex flex-wrap items-center gap-2">
                <button type="button" onClick={() => setShowSmartCapture(true)} className="inline-flex min-h-11 items-center gap-2 rounded-xl bg-teal-700 px-4 py-3 text-sm font-bold !text-white transition hover:bg-teal-800 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-teal-700"><LinkIcon className="h-4 w-4" />{language === "he" ? "שמירת משרה מקישור" : "Save a job from a link"}</button>
              <a href={`/find?lang=${language}&q=${encodeURIComponent(searchProfile.role || userProfile.targetRole || "")}&country=${encodeURIComponent(searchProfile.country || "")}&city=${encodeURIComponent(searchProfile.location || "")}&searchedAt=${encodeURIComponent(searchProfile.lastSearchedAt || "")}`} className="inline-flex min-h-11 items-center gap-2 rounded-full border border-slate-300 bg-white px-4 py-2 text-sm font-bold text-slate-900 transition hover:bg-slate-100"><Search className="h-4 w-4" />{language === "he" ? "שינוי חיפוש" : "Edit search"}</a>
              </div>
            </div>
            {applications.filter(item => item.role.trim() && item.company.trim() && isActiveApplicationStatus(item.status)).length > 0 && (
              <div className="relative mt-5">
                <h3 className="mb-3 text-sm font-bold text-slate-900">{language === "he" ? "המועמדויות הפעילות האחרונות ששמרתם — זמינות המשרות לא אומתה כאן" : "Your recent active applications — listing availability not verified here"}</h3>
                <div className="grid gap-3 sm:grid-cols-3">
                  {uniqueSavedJobs(applications.filter(item => item.role.trim() && item.company.trim() && isActiveApplicationStatus(item.status)).sort((a, b) => (Date.parse(b.lastActivityAt || b.capturedAt || b.appliedDate || "") || 0) - (Date.parse(a.lastActivityAt || a.capturedAt || a.appliedDate || "") || 0))).slice(0, 3).map(item => (
                    <div key={item.id} className="flex min-h-32 flex-col justify-between gap-3 rounded-2xl border border-slate-200 bg-white/95 p-4 text-slate-900">
                      <div><p className="font-bold">{item.role}</p><p className="mt-1 text-xs text-slate-600">{item.company}{item.location ? ` · ${item.location}` : ""}</p></div>
                      {savedJobListingUrl(item.jobUrl) ? <a href={item.jobUrl} target="_blank" rel="noopener noreferrer" className="inline-flex items-center gap-2 text-sm font-bold text-teal-800">{language === "he" ? "פתיחת המשרה המקורית" : "Open original job"}<ExternalLink className="h-4 w-4" /></a> : <button type="button" onClick={() => { setWorkspaceApplicationId(item.id); switchView("applications"); }} className="text-start text-sm font-bold text-teal-800">{language === "he" ? "פתיחה במעקב" : "Open in tracker"}</button>}
                    </div>
                  ))}
                </div>
              </div>
            )}
            {searchProfile.role.trim() && (searchProfile.country.trim() || searchProfile.location.trim()) && !searchPreferencesNeedReview(searchProfile) ? (
              <>
                <div className="mt-5 flex flex-wrap items-center justify-between gap-4 rounded-xl border border-slate-200 bg-white px-4 py-3">
                  <p className="min-w-0 break-words text-sm font-medium text-slate-900">{searchProfile.role}{searchProfile.country ? ` · ${localizedSearchFilter(searchProfile.country, language)}` : ""}{searchProfile.location ? ` · ${searchProfile.location}` : ""}</p>
                  {resolvedSearch.role && resolvedSearch.country && resolvedSearch.country !== "Other" && <button type="button" onClick={() => { switchView("search"); runJobSearch(); }} className="inline-flex min-h-11 shrink-0 items-center gap-2 rounded-xl bg-teal-700 px-5 py-3 text-sm font-bold !text-white transition hover:bg-teal-800 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-teal-700"><Search className="h-4 w-4" />{language === "he" ? "המשך החיפוש" : "Continue your search"}</button>}
                </div>
                <div className="relative mt-4 grid gap-3 sm:grid-cols-3">
                  {jobSearchSources(searchProfile, language).filter(source => ["linkedin","indeed","google"].includes(source.id)).map(source => (
                    <a key={source.id} href={source.url} target="_blank" rel="noopener noreferrer" className="group flex min-h-32 flex-col items-start justify-between gap-3 rounded-2xl border border-slate-200 bg-white/95 p-5 text-slate-900 shadow-sm transition duration-200 hover:-translate-y-1 hover:bg-white hover:shadow-md"><span className="flex w-full items-center justify-between gap-2"><span className="text-lg font-black">{source.id === "linkedin" ? "LinkedIn" : source.id === "indeed" ? "Indeed" : "Google Jobs"}</span><ExternalLink className="h-5 w-5 text-teal-700 transition group-hover:translate-x-[-2px]" /></span><span className="text-xs font-medium leading-5 text-slate-600">{source.id === "linkedin" ? (language === "he" ? "לצפייה במשרות וברשת המקצועית" : "Explore jobs and your professional network") : source.id === "indeed" ? (language === "he" ? "עוד משרות ממעסיקים שונים" : "More openings across employers") : (language === "he" ? "חיפוש רחב של משרות ברשת" : "Search job openings across the web")}</span><span className="inline-flex items-center gap-1 text-sm font-extrabold text-teal-800">{language === "he" ? "פתיחת תוצאות" : "Open results"} <ArrowUpRight className="h-4 w-4" /></span></a>
                  ))}
                </div>
                <p className="relative mt-3 text-xs leading-5 text-slate-600">{language === "he" ? "אלו קישורים לחיפושים מותאמים, לא משרות שנאספו או אומתו על ידי CARVIO. בדקו את המיקום והמסננים באתר המקור." : "These are personalized search links, not listings collected or verified by CARVIO. Check location and filters at the source."}</p>
              </>
            ) : null}
          </section>}

          {applications.length === 0 && contacts.length === 0 && <section className="first-job-decision" aria-labelledby="first-job-decision-title">
            <div className="first-job-decision-copy">
              <p className="dashboard-v2-label"><Sparkles className="h-4 w-4" />{language === "he" ? "שמירת משרה" : "Save a job"}</p>
              <h1 id="first-job-decision-title">{language === "he" ? "מצאתם משרה מעניינת?" : "Found an interesting job?"}</h1>
              <p>{language === "he" ? "שמרו את המשרה ותכננו את הצעד הבא." : "Save it and plan your next move."}</p>
              <div className="first-job-decision-actions">
                <button className="dashboard-v2-primary" onClick={() => setShowSmartCapture(true)} type="button"><LinkIcon className="h-4 w-4" />{language === "he" ? "הדבקת קישור למשרה" : "Paste a job link"}</button>
              </div>
              <small><ShieldCheck className="h-4 w-4" />{language === "he" ? "נשמר בסביבת העבודה שלכם. לא נמציא התאמה או ניסיון." : "Saved in your workspace. We never invent fit or experience."}</small>
            </div>
          </section>}
          {applications.length > 0 && <section aria-label={language === "he" ? "המשך מהנקודה שבה עצרתם" : "Pick up where you left off"} className="mb-4 rounded-2xl border border-emerald-400/25 bg-emerald-500/10 p-4 sm:p-5">
            <p className="text-xs font-semibold text-emerald-300">{language === "he" ? "ברוכים השבים · ממשיכים מכאן" : "Welcome back · pick up here"}</p>
            <h2 className="mt-2 text-lg font-semibold text-slate-100">{language === "he" ? (applications.length === 1 ? "המשרה ששמרתם מחכה לכם" : "המשרות ששמרתם מחכות לכם") : (applications.length === 1 ? "Your saved opportunity is waiting" : "Your saved opportunities are waiting")}</h2>
            <p className="mt-1 text-sm text-slate-300">{language === "he" ? `${applications.length === 1 ? "יש לכם משרה שמורה אחת" : `יש לכם ${applications.length} משרות שמורות`}. פתחו את המעקב ובחרו את הצעד הבא — בלי להתחיל חיפוש מחדש.` : `You have ${applications.length} saved ${applications.length === 1 ? "opportunity" : "opportunities"}. Open your tracker and choose your next step — no need to start searching again.`}</p>
            <div className="mt-3 flex flex-wrap gap-2"><button className="primary-button" type="button" onClick={() => switchView("applications")}>{language === "he" ? "המשך למעקב המשרות" : "Continue tracking jobs"}<ArrowRight className="h-4 w-4" /></button>{contacts.length > 0 && <button className="secondary-button" type="button" onClick={() => switchView("networking")}>{language === "he" ? `קשרים מקצועיים (${contacts.length})` : `Professional contacts (${contacts.length})`}</button>}</div>
          </section>}
          {applications.length === 0 && contacts.length > 0 && <section aria-label={language === "he" ? "המשך קשרים מקצועיים" : "Resume your professional connections"} className="mb-4 rounded-2xl border border-sky-400/25 bg-sky-500/10 p-4 sm:p-5">
            <p className="text-xs font-semibold text-sky-300">{language === "he" ? "ממשיכים מהנקודה שבה עצרתם" : "Pick up where you left off"}</p>
            <h2 className="mt-2 text-lg font-semibold text-slate-100">{language === "he" ? "הקשרים המקצועיים שלכם מחכים" : "Your professional connections are waiting"}</h2>
            <p className="mt-1 text-sm text-slate-300">{language === "he" ? `שמרתם ${contacts.length} אנשי קשר. חזרו לרשת הקשרים כדי לבחור למי לפנות או עם מי להמשיך שיחה.` : `You saved ${contacts.length} contacts. Return to your network to choose who to reach out to or follow up with.`}</p>
            <button className="primary-button mt-3" type="button" onClick={() => switchView("networking")}>{language === "he" ? "המשך לניהול קשרים" : "Continue networking"}<ArrowRight className="h-4 w-4" /></button>
          </section>}
          <div className="carvio-hero-top">
            <div className="dashboard-v2-greeting">
              <p>{greetingForHour(language, new Date().getHours())}{userProfile.name ? `, ${userProfile.name}` : ""}</p>
              <span>{language === "he" ? "זה מה שחשוב היום." : "Here’s what matters today."}</span>
            </div>
            <div className="hero-utility-actions">
              {!demoMode && <CloudAccount language={language} onRestore={restoreCloudWorkspace} onStatusChange={setCloudAccountStatus} workspace={cloudWorkspace} />}
              <button aria-label={`Switch to ${theme === "light" ? "dark" : "light"} mode`} className="hero-icon-button" onClick={() => selectTheme(theme === "light" ? "dark" : "light")} title={theme === "light" ? copy.dark : copy.light} type="button">{theme === "light" ? <Moon className="h-4 w-4" /> : <Sun className="h-4 w-4" />}</button>
              <div className="relative">
                <button aria-expanded={showAppearance} aria-haspopup="dialog" aria-label={language === "he" ? "צבעים ונגישות" : "Colors and accessibility"} className="hero-icon-button" onClick={() => setShowAppearance((current) => !current)} title={language === "he" ? "צבעים ונגישות" : "Colors & accessibility"} type="button"><Palette className="h-4 w-4" /></button>
                {showAppearance && <div aria-label={language === "he" ? "בחירת פלטת צבעים" : "Choose a color palette"} className="appearance-menu" role="dialog"><p className="text-sm font-semibold">{copy.choosePalette}</p><div className="mt-3 grid grid-cols-2 gap-2">{([{ value: "dark", label: copy.darkForest, colors: ["#07110d", "#166534", "#14b8a6"] }, { value: "light", label: copy.cleanLight, colors: ["#ffffff", "#e0f2fe", "#059669"] }, { value: "ocean", label: copy.deepOcean, colors: ["#071827", "#075985", "#22d3ee"] }, { value: "plum", label: copy.warmPlum, colors: ["#0f172a", "#0f766e", "#5eead4"] }] as { value: ColorTheme; label: string; colors: string[] }[]).map((option) => <button aria-pressed={theme === option.value} className={`palette-option ${theme === option.value ? "palette-option-active" : ""}`} key={option.value} onClick={() => { selectTheme(option.value); setShowAppearance(false); }} type="button"><span className="flex" aria-hidden="true">{option.colors.map((color) => <span className="h-5 w-5 border border-white/20 first:rounded-s-full last:rounded-e-full" key={color} style={{ backgroundColor: color }} />)}</span><span>{option.label}</span></button>)}</div></div>}
              </div>
            </div>
          </div>
          {renderNextStepArea(workspace, "workspace")}
          {returningVisit && (applications.length > 0 || contacts.length > 0) && <section className="returning-user-card" aria-label={language === "he" ? "המשך מהביקור הקודם" : "Continue from your last visit"}><div><span>{language === "he" ? "טוב שחזרתם" : "Welcome back"}</span><strong>{language === "he" ? "יש לכם צעד ברור להמשך." : "A clear next step is ready."}</strong><small>{todayActionPresentation.headline}</small></div><button onClick={() => { emitProductEvent("return_card_continued", { screen: "home" }); setReturningVisit(false); executeTodayPrimaryAction(); }} type="button">{language === "he" ? "המשך מהמקום שבו עצרתי" : "Continue where I left off"}<ArrowUpRight className="h-4 w-4" /></button><button aria-label={language === "he" ? "סגירת הודעת החזרה" : "Dismiss welcome back message"} onClick={() => { emitProductEvent("return_card_dismissed", { screen: "home" }); setReturningVisit(false); }} type="button"><X className="h-4 w-4" /></button></section>}
          {weeklySavedOpportunities > 0 && <section className="search-return-capture" aria-label={language === "he" ? "התקדמות בשבעת הימים האחרונים" : "Progress in the last seven days"}><strong>{language === "he" ? "התקדמתם השבוע" : "Your progress this week"}</strong><p>{language === "he" ? `נשמרו ${weeklySavedOpportunities} הזדמנויות בשבעת הימים האחרונים. זה צעד ממשי בתהליך.` : `${weeklySavedOpportunities} opportunities recorded in the last seven days. That's real progress.`}</p><small>{language === "he" ? "מבוסס על תאריכי המשרות השמורות בלבד, לא על הגשות שבוצעו." : "Based on saved job dates only, not submitted applications."}</small><button type="button" className="secondary-button" onClick={() => switchView("search")}>{language === "he" ? "למצוא את ההזדמנות הבאה" : "Find your next opportunity"}<ArrowUpRight className="h-4 w-4" /></button></section>}
          {(applications.length > 0 || contacts.length > 0) && <section className="dashboard-v2-today" aria-labelledby="dashboard-v2-today-title">
            <button className="text-button" type="button" onClick={() => navigateToSection("preferences")}>{language === "he" ? "שינוי המטרה" : "Change goal"}</button>
            <div className="dashboard-v2-today-layout">
              <div className="dashboard-v2-today-content">
                <p className="dashboard-v2-label"><Zap className="h-4 w-4" />{language === "he" ? "10 דקות להתקדמות · הפעולה הבאה" : "10-minute momentum · Next move"}</p>
                <div className="dashboard-v2-today-copy">
                  <span>{nextBestActions[0]?.kind || todayFocus.eyebrow}</span>
                  <h1 id="dashboard-v2-today-title">{todayActionPresentation.headline}</h1>
                  <p>{todayActionPresentation.reason}</p>
                  {nextBestActions[0] && <button aria-expanded={showTodayExplanation} className="recommendation-why-trigger" onClick={() => openRecommendationExplanation(nextBestActions[0], "overview")} type="button"><CircleHelp className="h-4 w-4" />{language === "he" ? "למה זו הפעולה הבאה?" : "Why is this the next action?"}<ChevronDown className={`h-4 w-4 transition ${showTodayExplanation ? "rotate-180" : ""}`} /></button>}
                </div>
                {nextBestActions[0] && showTodayExplanation && (() => { const explanation = recommendationExplanation(nextBestActions[0], language); return <section className="recommendation-explanation" aria-label={language === "he" ? "הסבר להמלצה" : "Recommendation explanation"}><div><strong>{language === "he" ? "למה עכשיו" : "Why now"}</strong><p>{explanation.reason}</p></div><div><strong>{language === "he" ? "מבוסס על" : "Based on"}</strong><p>{explanation.basedOn}</p></div><div><strong>{language === "he" ? "מה זה יכול לקדם" : "What this may improve"}</strong><p>{explanation.expected}</p></div><footer><span>{language === "he" ? "ההמלצה מבוססת רק על המידע ששמרתם ב־Carvio." : "This recommendation uses only information saved in Carvio."}</span><div><button onClick={() => markRecommendationHelpful(nextBestActions[0])} type="button"><CheckCircle2 className="h-4 w-4" />{language === "he" ? "רלוונטי" : "Relevant"}</button><button onClick={dismissTodayRecommendation} type="button">{language === "he" ? "לא רלוונטי" : "Not relevant"}</button>{(primaryActionApplication || primaryActionContact) && <button onClick={() => { if (primaryActionApplication) snoozeApplication(primaryActionApplication, 2); else if (primaryActionContact) snoozeContactAction(primaryActionContact, 2); setShowTodayExplanation(false); }} type="button"><Clock3 className="h-4 w-4" />{language === "he" ? "להזכיר בעוד יומיים" : "Remind me in 2 days"}</button>}</div></footer></section>; })()}
                <div className="dashboard-v2-today-actions">
                  <button className="dashboard-v2-primary" onClick={executeTodayPrimaryAction} type="button">{todayActionPresentation.cta}<ArrowUpRight className="h-4 w-4" /></button>
                  {!applications.length && !contacts.length && userProfile.usageIntent === "active_search" && <button type="button" onClick={() => switchView("search")}>{language === "he" ? "חיפוש משרות ממוקד" : "Run a focused job search"}</button>}
                  {primaryActionApplication && todayActionPresentation.canComplete && <button onClick={() => completeApplicationAction(primaryActionApplication)} type="button"><CheckCircle2 className="h-4 w-4" />{language === "he" ? "בוצע" : "Done"}</button>}
                  {primaryActionContact?.nextAction.trim() && <button onClick={() => completeContactAction(primaryActionContact)} type="button"><CheckCircle2 className="h-4 w-4" />{language === "he" ? "בוצע" : "Done"}</button>}
                  {(primaryActionApplication || primaryActionContact) && <div className="dashboard-v2-overflow" ref={todayOverflowRef}>
                    <button aria-expanded={showTodayOverflow} aria-haspopup="menu" aria-label={language === "he" ? "פעולות נוספות להמלצה" : "More recommendation actions"} className="dashboard-v2-more" onClick={() => setShowTodayOverflow((current) => !current)} type="button">•••</button>
                    {showTodayOverflow && <div className="dashboard-v2-overflow-menu" role="menu">
                      <button role="menuitem" type="button" onClick={dismissTodayRecommendation}>{language === "he" ? "ההמלצה לא מתאימה לי" : "Dismiss recommendation"}</button>
                      {primaryActionContact && <button role="menuitem" type="button" onClick={() => snoozeContactAction(primaryActionContact, 2)}>{language === "he" ? "דחייה ביומיים" : "Snooze 2 days"}</button>}
                      {primaryActionApplication && nextBestActions[0]?.intent !== "recover" && <button onClick={() => { snoozeApplication(primaryActionApplication, 2); setShowTodayOverflow(false); }} role="menuitem" type="button"><Clock3 className="h-4 w-4" />{language === "he" ? "דחייה ביומיים" : "Snooze 2 days"}</button>}
                      {primaryActionApplication && nextBestActions[0]?.intent !== "recover" && <button onClick={() => { snoozeApplication(primaryActionApplication, 7); setShowTodayOverflow(false); }} role="menuitem" type="button"><Clock3 className="h-4 w-4" />{language === "he" ? "דחייה בשבוע" : "Snooze 1 week"}</button>}
                      {primaryActionApplication && <button onClick={() => { setWorkspaceApplicationId(primaryActionApplication.id); setShowTodayOverflow(false); }} role="menuitem" type="button"><BriefcaseBusiness className="h-4 w-4" />{language === "he" ? "פתיחת סביבת המועמדות" : "Open workspace"}</button>}
                      {primaryActionApplication && <button onClick={() => { openEditApplication(primaryActionApplication); setShowTodayOverflow(false); }} role="menuitem" type="button"><Pencil className="h-4 w-4" />{language === "he" ? "עריכת המועמדות" : "Edit application"}</button>}
                      {primaryActionContact && <button onClick={() => { setContactQuery(primaryActionContact.name); switchView("networking"); setShowTodayOverflow(false); }} role="menuitem" type="button"><MessagesSquare className="h-4 w-4" />{language === "he" ? "פתיחת השיחה" : "Open conversation"}</button>}
                      {primaryActionContact && <button onClick={() => { openEditContact(primaryActionContact); setShowTodayOverflow(false); }} role="menuitem" type="button"><Pencil className="h-4 w-4" />{language === "he" ? "עריכת איש הקשר" : "Edit contact"}</button>}
                    </div>}
                  </div>}
                </div>
                {nextBestActions.length > 1 && <button className="dashboard-v2-attention-link" onClick={() => document.getElementById("dashboard-attention")?.scrollIntoView({ behavior: window.matchMedia("(prefers-reduced-motion: reduce)").matches ? "auto" : "smooth", block: "center" })} type="button">{language === "he" ? `${nextBestActions.length - 1} פריטים נוספים דורשים תשומת לב` : `${nextBestActions.length - 1} other ${nextBestActions.length === 2 ? "item needs" : "items need"} attention`}<ArrowDown className="h-4 w-4" /></button>}
              </div>
              <figure aria-hidden="true" className="dashboard-v2-today-visual"><Image alt="" fill priority sizes="(max-width: 700px) calc(100vw - 3rem), 320px" src="/carvio-next-action-recovery-v1.jpg" /></figure>
            </div>
          </section>}

          {(applications.length > 0 || contacts.length > 0) && <>
          <section className="dashboard-v2-section dashboard-v2-attention" id="dashboard-attention" aria-labelledby="dashboard-attention-title">
            <div className="dashboard-v2-section-heading"><div><p className="dashboard-v2-label"><CircleAlert className="h-4 w-4" />{language === "he" ? "דורש תשומת לב" : "Needs attention"}</p><h2 id="dashboard-attention-title">{language === "he" ? "דברים שלא כדאי שייפלו בין הכיסאות" : "Keep these from falling through the cracks"}</h2></div><div className="dashboard-v2-heading-actions">{staleApplications.length > 1 && <button onClick={() => setShowStaleReview(true)} type="button"><ListChecks className="h-4 w-4" />{language === "he" ? `סקירת ${staleApplications.length} פריטים ישנים` : `Review ${staleApplications.length} old items`}</button>}{attentionPresentations.length > 3 && <button onClick={viewAllAttention} type="button">{language === "he" ? `לכל ${attentionPresentations.length} הפריטים` : `View all ${attentionPresentations.length}`}<ArrowUpRight className="h-4 w-4" /></button>}</div></div>
            {attentionPresentations.length > 0 ? <div className="dashboard-v2-attention-list">{attentionPresentations.slice(0, 3).map((item) => {
              const AttentionIcon = item.icon === "meeting" ? CalendarClock : item.icon === "contact" ? Users2 : item.icon === "plan" ? Target : item.icon === "recover" ? HeartHandshake : item.icon === "overdue" ? Clock3 : BriefcaseBusiness;
              return <article className="dashboard-v2-attention-row" key={item.action.id}>
                <span className={`dashboard-v2-attention-icon dashboard-v2-attention-icon-${item.tone}`}><AttentionIcon className="h-4 w-4" /></span>
                <span className="dashboard-v2-attention-copy"><strong>{item.headline}</strong><em>{item.reason}</em></span>
                <span className="dashboard-v2-attention-controls">{item.urgency && <small className={`dashboard-v2-urgency dashboard-v2-urgency-${item.tone}`}>{item.urgency}</small>}<button onClick={() => executeAttentionAction(item.action)} type="button">{item.cta}<ChevronRight className="h-3.5 w-3.5" /></button></span>
              </article>;
            })}</div> : <div className="dashboard-v2-empty"><CheckCircle2 className="h-5 w-5" /><span><strong>{language === "he" ? "שום דבר נוסף לא דורש תשומת לב" : "Nothing else needs attention"}</strong><small>{language === "he" ? "הכול ברור לעת עתה." : "You’re clear for now."}</small></span></div>}
          </section>

          <section className={`dashboard-v2-section dashboard-v2-progress ${searchProgress.isEmpty ? "dashboard-v2-progress-empty" : ""}`} aria-labelledby="dashboard-progress-title">
            <div className="dashboard-v2-section-heading"><div><p className="dashboard-v2-label"><TrendingUp className="h-4 w-4" />{language === "he" ? "התקדמות בחיפוש" : "Search progress"}</p><h2 id="dashboard-progress-title">{searchProgress.isEmpty ? (language === "he" ? "ההתקדמות מתחילה כאן" : "Progress starts here") : (language === "he" ? "החיפוש שלך בתנועה" : "Your search is moving")}</h2></div><button onClick={() => switchView("more")} type="button">{language === "he" ? "לצפייה בתובנות" : "View insights"}<ArrowUpRight className="h-4 w-4" /></button></div>
            <div className="dashboard-v2-progress-flow" style={userProfile.usageIntent && userProfile.usageIntent !== "unspecified" ? { display: "none" } : undefined} aria-label={language === "he" ? "מסלול ההתקדמות בחיפוש" : "Job search progress flow"}>
              <span><strong>{searchProgress.activeOpportunities}</strong><small>{language === "he" ? "הזדמנויות פעילות" : "active opportunities"}</small></span><ArrowRight className="h-4 w-4" />
              <span><strong>{searchProgress.conversations}</strong><small>{language === "he" ? "שיחות שתועדו" : "conversations"}</small></span><ArrowRight className="h-4 w-4" />
              <span><strong>{searchProgress.interviews}</strong><small>{language === "he" ? "הגיעו לראיון" : "reached interview"}</small></span>
            </div>
            <p className="dashboard-v2-weekly"><TrendingUp className="h-4 w-4" />{userProfile.usageIntent === "better_role" ? `${language === "he" ? "תפקיד יעד" : "Target role"}: ${userProfile.targetRole || "—"} · ${userProfile.nonNegotiables || (language === "he" ? "הגדירו מה חשוב לכם" : "Define your priorities")}` : userProfile.usageIntent === "networking_focus" ? `${contacts.length} ${language === "he" ? "אנשי קשר" : "contacts"} · ${searchProgress.conversations} ${language === "he" ? "שיחות שתועדו" : "recorded conversations"}` : userProfile.usageIntent === "market_exploration" ? `${goalStats.roles} ${language === "he" ? "תפקידים" : "roles"} · ${goalStats.locations} ${language === "he" ? "מיקומים" : "locations"} · ${goalStats.companyRanges} ${language === "he" ? "טווחי שכר חברה שתועדו, ללא אימות" : "recorded company ranges, unverified"}${goalStats.recurringSkills.length ? ` · ${goalStats.recurringSkills.map(item => `${item.skill} (${item.count})`).join(", ")}` : ""}` : userProfile.usageIntent === "active_search" ? `${goalStats.assessed} ${language === "he" ? "נבחנו" : "assessed"} · ${goalStats.submitted} ${language === "he" ? "הוגשו" : "submitted"} · ${searchProgress.conversations} ${language === "he" ? "שיחות" : "conversations"} · ${searchProgress.interviews} ${language === "he" ? "ראיונות" : "interviews"}` : searchProgress.statement}</p>
          </section>
          <InsightsTeaser language={language} data={analytics.conversionFunnel} onOpen={() => switchView("more")} />
          </>}
        </header>
  );
}
