import { PublicLandingShell } from "@/components/public-landing-shell";
import { RadarAttribution } from "@/components/radar-attribution";
import Image from "next/image";
import { useSignedInWorkspace } from "@/components/workspace-access";
import { useSyncExternalStore } from 'react';
import { ArrowUp, BarChart3, BriefcaseBusiness, CheckCircle2, House, Plus, Search, Settings, Users2, X, Wrench } from "lucide-react";

import { ApplicationDetails, InterviewPreparationDialog } from "./ApplicationDetails";
import { ApplicationEditor, QuickUpdate, SmartCapture } from "./ApplicationEditor";
import { Applications } from "./Applications";
import { CareerToolPicker, CareerTools } from "./CareerTools";
import { ContactEditor, FeedbackCard, FeedbackDialog } from "./ContactAndFeedback";
import { Dashboard, Landing } from "./Dashboard";
import { Insights, RecoveryDialog } from "./Insights";
import { JobSearch, SearchTaskDialog, renderJobRadar } from "./JobSearch";
import { Networking } from "./Networking";
import { CommandBar, FirstSavedApplication, QuickActions } from "./QuickActions";
import { DeleteLocalDataDialog, Reports, TrustCenter } from "./Reports";
import { LanguageSwitcher, renderFirstSaveInvite, renderMobileNavigation } from "./SharedViews";
import { useWorkspace } from "./useWorkspace";
import { AppView, LANGUAGE_KEY, isActiveApplicationStatus } from "./WorkspaceModel";
import { WritingTools } from "./WritingTools";

function alternateNavigation() {
  if (process.env.NEXT_PUBLIC_CARVIO_NAV_COMPARE !== "true") return false;
  const variant = new URLSearchParams(window.location.search).get("nav");
  if (variant === "five" || variant === "six") return variant === "five";
  try { return sessionStorage.getItem("carvio.qa-nav") === "five"; } catch { return false; }
}
const noNavSubscription = () => () => {};

export function WorkspaceShell() {
  const workspace = useWorkspace();
  const signedIn = useSignedInWorkspace();
  const fiveNav = useSyncExternalStore(noNavSubscription, alternateNavigation, () => false);
  const {
    activeView,
    applications,
    copy,
    demoMode,
    firstUseSaved,
    hydrated,
    insightPanel,
    language,
    navigateToSection,
    notice,
    offerClosureUndo,
    screenIllustration,
    searchDraftChanged,
    setNotice,
    setOfferClosureUndo,
    setShowCommandBar,
    setShowQuickAdd,
    setShowSmartCapture,
    showBackToTop,
    showLanding,
    showSearchResults,
    showSmartCapture,
    switchView,
    theme,
    undoOfferClosure,
  } = workspace;

  if (!hydrated) {
    return <PublicLandingShell />;
  }

  const firstSaveInvite = renderFirstSaveInvite(workspace);
  if (showLanding) return <Landing workspace={workspace} fiveNav={fiveNav} signedIn={signedIn} />;

  const onInsights = activeView === "more" && insightPanel === "analytics";
  const jobRadarEl = renderJobRadar(workspace);

  return (
    <main className={`carvio-shell min-h-screen px-4 py-6 text-slate-100 sm:px-6 sm:py-8 lg:px-8 ${theme === "light" ? "carvio-light" : theme === "ocean" ? "carvio-ocean" : theme === "plum" ? "carvio-plum" : ""}`} dir={language === "he" ? "rtl" : "ltr"}>
      <div className="carvio-language-bar carvio-workspace-language" dir="ltr"><LanguageSwitcher workspace={workspace} /></div>
      <a href={`/find?lang=${language}`} className="carvio-public-search-shortcut mx-auto mb-3 inline-flex min-h-11 items-center gap-2 rounded-full border border-teal-700 bg-teal-700 px-5 py-2 text-sm font-extrabold text-white shadow-lg transition hover:bg-teal-800"><Search className="h-4 w-4" />{language === "he" ? "חיפוש המשרות החדש ✦" : "New job search ✦"}</a>
      <FirstSavedApplication workspace={workspace} firstSaveInvite={firstSaveInvite} />
      {!demoMode && <RadarAttribution workspace/>}
      {!demoMode && !onInsights && activeView !== "networking" && <div id="workspace-radar">{jobRadarEl}</div>}
      {!showSmartCapture&&!firstUseSaved&&firstSaveInvite}
      <div className="calm-content mx-auto flex max-w-7xl flex-col gap-8">
        {demoMode && <aside className="demo-mode-banner" role="status"><strong>{language === "he" ? "מצב דמו · נתונים פיקטיביים בלבד" : "Demo mode · fictional data only"}</strong><p>{language === "he" ? "נתוני הדמו נשארים בסיור. סביבת העבודה האישית נשמרת במכשיר הזה, ואפשר להתחבר בה כדי לסנכרן." : "Demo changes stay in this session. Your personal workspace is saved on this device. Sign in there to sync across devices."}</p><button className="secondary-button" type="button" onClick={() => { window.localStorage.setItem(LANGUAGE_KEY, JSON.stringify(language)); window.location.assign("/?workspace=1"); }}>{language === "he" ? "פתיחת סביבת עבודה במכשיר הזה" : "Open workspace on this device"}</button></aside>}
        <nav aria-label={language === "he" ? "ניווט ראשי ב־Carvio" : "Carvio main navigation"} className="calm-desktop-nav">
          {([
            ["home", House, copy.overview],
            ["applications", BriefcaseBusiness, copy.applications],
            ["search", Search, copy.search],
            ["networking", Users2, copy.networking],
            ["tools", Wrench, copy.tools],
            ["more", BarChart3, copy.insights],
          ] as [AppView, typeof House, string][]).map(([view, Icon, label]) => <button aria-current={activeView === view ? "page" : undefined} className={`calm-nav-button ${view === "applications" ? "calm-nav-applications" : ""} ${activeView === view ? "calm-nav-button-active" : ""}`} key={view} onClick={() => switchView(view)} type="button"><Icon className="h-4 w-4" /><span>{label}</span>{view === "applications" && <small>{applications.filter((item) => isActiveApplicationStatus(item.status)).length}</small>}</button>)}
          <button aria-label={language === "he" ? "חיפוש או מעבר מהיר, קיצור מקשים Command K" : "Search or jump, keyboard shortcut Command K"} className="nav-command-trigger" onClick={() => setShowCommandBar(true)} type="button"><Search className="h-4 w-4" /><span>{language === "he" ? "חיפוש או מעבר מהיר…" : "Search or jump…"}</span><kbd>⌘K</kbd></button>
          <button aria-label={language === "he" ? "הגדרות וגיבוי" : "Settings and backup"} title={language === "he" ? "הגדרות וגיבוי" : "Settings and backup"} className="icon-button shrink-0" onClick={() => navigateToSection("preferences")} type="button"><Settings className="h-5 w-5" /></button>
        </nav>

        <Dashboard workspace={workspace} />

        {activeView !== "home" && <section className={`calm-page-header ${activeView === "applications" ? "applications-v2-page-header" : ""}`}><div><p className="eyebrow text-cyan-300">Carvio</p><h1 className="text-2xl font-semibold">{activeView === "search" ? copy.search : activeView === "applications" ? copy.applications : activeView === "networking" ? copy.networking : activeView === "tools" ? copy.careerTools : insightPanel === "preferences" ? (language === "he" ? "הגדרות וגיבוי" : "Settings and backup") : copy.support}</h1><p className="mt-1 text-sm text-slate-400">{activeView === "search" ? (language === "he" ? "בחרו תפקיד ומיקום, הפעילו חיפוש ופתחו את התוצאות במקור." : "Choose a role and location, run the search, then open results at the source.") : activeView === "applications" ? (language === "he" ? "דעו מה פעיל, למה מחכים ומה דורש מכם פעולה." : "Know what’s active, what’s waiting, and what needs you next.") : activeView === "networking" ? copy.networkingIntro : activeView === "tools" ? copy.toolsIntro : insightPanel === "preferences" ? (language === "he" ? "שפה, תצוגה והמידע שלכם—במקום אחד." : "Language, appearance and your data, in one place.") : copy.supportIntro}</p></div><figure className={`screen-illustration screen-illustration-${activeView}`}><Image alt={screenIllustration.alt} fill sizes="(max-width: 767px) 104px, 216px" src={screenIllustration.src} /></figure>{activeView === "search" ? (!showSearchResults || searchDraftChanged) && <button className="primary-button" onClick={() => setShowSmartCapture(true)} type="button"><Plus className="h-4 w-4" />{language === "he" ? "שמירת משרה מקישור" : "Save a job from a link"}</button> : activeView !== "applications" && activeView !== "networking" ? <button className="icon-button" onClick={() => setShowQuickAdd(true)} type="button" aria-label={language === "he" ? "הוספה מהירה" : "Quick add"}><Plus className="h-5 w-5" /></button> : null}</section>}

        <Insights workspace={workspace} />

        <Applications workspace={workspace} />

        <Networking workspace={workspace} />

        <CareerToolPicker workspace={workspace} />

        <WritingTools workspace={workspace} />

        <CareerTools workspace={workspace} />

        <JobSearch workspace={workspace} />

        <Reports workspace={workspace} jobRadarEl={jobRadarEl} />

        <FeedbackCard workspace={workspace} />
      </div>

      {renderMobileNavigation(workspace, false, fiveNav)}

      {notice && <div aria-atomic="true" aria-live="polite" className="toast" role="status"><CheckCircle2 className="h-5 w-5 shrink-0 text-emerald-300" /><span>{notice}</span>{offerClosureUndo && <button className="toast-undo" onClick={undoOfferClosure} type="button">{language === "he" ? "ביטול" : "Undo"}</button>}<button aria-label={language === "he" ? "סגירת ההודעה" : "Dismiss notification"} className="ml-1 rounded-full p-1 text-slate-400 transition hover:bg-white/10 hover:text-white" onClick={() => { setNotice(""); setOfferClosureUndo(null); }} type="button"><X className="h-4 w-4" /></button></div>}

      <button aria-label={language === "he" ? "חזרה לראש העמוד ולהגדרות" : "Back to top and settings"} className={`back-to-top ${showBackToTop ? "back-to-top-visible" : ""}`} onClick={() => window.scrollTo({ top: 0, behavior: window.matchMedia("(prefers-reduced-motion: reduce)").matches ? "auto" : "smooth" })} tabIndex={showBackToTop ? 0 : -1} type="button"><ArrowUp className="h-5 w-5" /><span>{language === "he" ? "למעלה" : "Top"}</span></button>

      <TrustCenter workspace={workspace} />

      <QuickActions workspace={workspace} />
      <SmartCapture workspace={workspace} firstSaveInvite={firstSaveInvite} />

      <QuickUpdate workspace={workspace} />

      <InterviewPreparationDialog workspace={workspace} />

      <ApplicationDetails workspace={workspace} />

      <CommandBar workspace={workspace} />

      <SearchTaskDialog workspace={workspace} />

      <ApplicationEditor workspace={workspace} />

      <DeleteLocalDataDialog workspace={workspace} />

      <ContactEditor workspace={workspace} />

      <RecoveryDialog workspace={workspace} />

      <FeedbackDialog workspace={workspace} />
    </main>
  );
}
