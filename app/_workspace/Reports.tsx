import type { ReactNode } from "react";
import { AnalyticsCard, BarRows, InsightsProfileCards, HE_CHART_LABELS } from "@/components/insights-charts";
import { UsageIntentPicker } from "@/components/usage-intent-picker";
import { sourceOutcomes } from "@/lib/decision-support";
import { ArrowUpRight, ChevronDown, Cloud, Download, MessageCircleMore, Palette, Plus, RotateCcw, ShieldCheck, Trash2, TrendingUp, UploadCloud, Zap } from "lucide-react";

import { Modal, OpportunityMatrix, RadarChart } from "./SharedViews";
import { ApplicationStatus, ColorTheme, isActiveApplicationStatus } from "./WorkspaceModel";
import type { WorkspaceProps } from "./useWorkspace";

type ReportsProps = WorkspaceProps<
  | "activeView"
  | "analytics"
  | "applications"
  | "cloudAccountStatus"
  | "contacts"
  | "copy"
  | "demoMode"
  | "executeTodayPrimaryAction"
  | "expandedTools"
  | "insightPanel"
  | "language"
  | "mobileInsightCategory"
  | "openCloudAccount"
  | "productMetrics"
  | "resetDemoData"
  | "selectTheme"
  | "selectUsageGoal"
  | "setExpandedTools"
  | "setFeedbackError"
  | "setMobileInsightCategory"
  | "setShowAppearance"
  | "setShowFeedbackModal"
  | "setShowQuickAdd"
  | "setShowTrustCenter"
  | "setWorkspaceApplicationId"
  | "showAppearance"
  | "statusLabel"
  | "switchView"
  | "theme"
  | "todayActionPresentation"
  | "userProfile"
  | "weeklyMomentum"
> & { jobRadarEl: ReactNode };

export function Reports({ workspace, jobRadarEl }: ReportsProps) {
  const {
    activeView,
    analytics,
    applications,
    cloudAccountStatus,
    contacts,
    copy,
    demoMode,
    executeTodayPrimaryAction,
    expandedTools,
    insightPanel,
    language,
    mobileInsightCategory,
    openCloudAccount,
    productMetrics,
    resetDemoData,
    selectTheme,
    selectUsageGoal,
    setExpandedTools,
    setFeedbackError,
    setMobileInsightCategory,
    setShowAppearance,
    setShowFeedbackModal,
    setShowQuickAdd,
    setShowTrustCenter,
    setWorkspaceApplicationId,
    showAppearance,
    statusLabel,
    switchView,
    theme,
    todayActionPresentation,
    userProfile,
    weeklyMomentum,
  } = workspace;
  const hl = <T extends { label: string }>(data: T[]): T[] => language === "he" ? data.map((item) => ({ ...item, label: HE_CHART_LABELS[item.label] ?? item.label })) : data;

  return (
    <>
      <section className={`calm-view panel ${activeView !== "more" || insightPanel !== "analytics" ? "calm-view-hidden" : ""}`} id="analytics">
          <details className="panel"><summary>{language === "he" ? "מדידת שימוש מקומית ושקופה" : "Transparent local usage measurement"}</summary><p>{language === "he" ? "נמדדות רק פעולות שתועדו מאז הפעלת המדידה במכשיר. אין תוכן קורות חיים או הודעות באירועים. זו אינה תמונת פעילות מלאה של החשבון." : "Only events recorded since instrumentation on this device are measured. Events contain no CV or message content. This is not a complete account activity history."}</p><p>{productMetrics.activatedSessions}/{productMetrics.sessions} {language === "he" ? "ביקורים מתועדים כללו פעולה משמעותית" : "recorded sessions included a meaningful action"}</p><p>{language === "he" ? "זמן לפעולה הראשונה בביקור המתועד הראשון:" : "Time to first meaningful action in the first recorded session:"} {productMetrics.firstMeaningfulSeconds === null ? "—" : `${Math.round(productMetrics.firstMeaningfulSeconds)}s`}</p><p>{language === "he" ? "פעולה משמעותית נוספת בין יום לשבעה ימים:" : "Another meaningful action between 1 and 7 days:"} {productMetrics.returnedWithinSevenDays === null ? (language === "he" ? "טרם הושלם חלון המדידה" : "observation window incomplete") : productMetrics.returnedWithinSevenDays ? (language === "he" ? "תועדה" : "recorded") : (language === "he" ? "לא תועדה" : "not recorded")}</p><p>{language === "he" ? "השלמות מתוך החלטות המלצה שתועדו (הושלם או הוסתר):" : "Completions among recorded recommendation decisions (completed or dismissed):"} {productMetrics.completed}/{productMetrics.completed + productMetrics.dismissed}{productMetrics.decisionRate === null ? "" : ` · ${Math.round(productMetrics.decisionRate * 100)}%`}</p></details>
          {applications.length > 0 && <details className="panel"><summary>{language === "he" ? "תוצאות לפי מקור בחיפוש שתיעדתם" : "Source outcomes in your tracked search"}</summary><p>{language === "he" ? "נדרשות לפחות 5 הגשות למקור להצגת שיעור ראיונות. הנתונים מתארים רק את מה שתיעדתם, לא את איכות המקור באופן כללי." : "Interview rates require at least 5 submitted applications per source. These describe your recorded search, not source quality in general."}</p>{sourceOutcomes(applications).map(row => <div key={row.source}><strong>{row.source}</strong><p>{row.opportunities} {language === "he" ? "הזדמנויות" : "opportunities"} · {row.submitted} {language === "he" ? "הוגשו" : "submitted"} · {row.interviews} {language === "he" ? "הגיעו לראיון" : "reached interview"}{row.rate !== null ? ` · ${Math.round(row.rate * 100)}% (${row.interviews}/${row.submitted})` : (language === "he" ? " · המדגם קטן מדי לחישוב שיעור" : " · sample too small for a rate")}</p></div>)}</details>}
          <div className="insights-command">
            <div className="insights-command-copy">
              <p className="eyebrow flex items-center gap-2 text-teal-700"><TrendingUp className="h-4 w-4" /> {language === "he" ? "תמונת מצב" : "Search snapshot"}</p>
              <h2>{language === "he" ? "איך מתקדם החיפוש?" : "How is your search going?"}</h2>
              <p>{language === "he" ? "המצב הנוכחי והצעד הבא, על סמך מה שתיעדתם." : "Your current position and next move, based on what you recorded."}</p>
            </div>
            <div className="insights-command-focus">
              <span>{language === "he" ? "הפעולה החשובה עכשיו" : "Most important now"}</span>
              <strong>{todayActionPresentation.headline}</strong>
              <small>{todayActionPresentation.reason}</small>
              <button className="primary-button" onClick={executeTodayPrimaryAction} type="button"><Zap className="h-4 w-4" />{todayActionPresentation.cta}</button>
              <div><i style={{ width: `${weeklyMomentum.progress}%` }} /></div>
              <p>{language === "he" ? `${weeklyMomentum.total} מתוך ${weeklyMomentum.goal} פעולות משמעותיות ב־7 הימים האחרונים` : `${weeklyMomentum.total} of ${weeklyMomentum.goal} meaningful moves in the last 7 days`}</p>
            </div>
          </div>
          <div className="insights-kpi-grid">
            {[
              { label: language === "he" ? "משרות שנשמרו" : "Saved roles", value: applications.filter((item) => item.status === "Considering").length, icon: "🔖" },
              { label: language === "he" ? "מועמדויות פעילות" : "Active applications", value: applications.filter((item) => isActiveApplicationStatus(item.status)).length, icon: "💼" },
              { label: language === "he" ? "בראיון כרגע" : "Interviewing now", value: applications.filter((item) => item.status === "Interview").length, icon: "🎙️" },
              { label: language === "he" ? "הצעות" : "Offers", value: applications.filter((item) => item.status === "Offer").length, icon: "✨" },
              { label: language === "he" ? "פעולות באיחור" : "Overdue actions", value: analytics.followUps[0].value, icon: "⏰" },
              { label: language === "he" ? "קשרים מקצועיים" : "Network contacts", value: contacts.length, icon: "🤝" },
            ].map((item) => <div className="insights-kpi" key={item.label}><span>{item.icon}</span><strong>{item.value}</strong><small>{item.label}</small></div>)}
          </div>
          {applications.length === 0 && <section className="insights-sample" aria-label={language === "he" ? "מצב דוגמה" : "Sample mode"}>
            <p className="insights-sample-label">{language === "he" ? "מצב דוגמה · ככה זה נראה אחרי 5 הגשות" : "Sample mode · this is how it looks after 5 applications"}</p>
            <BarRows data={[{ label: language === "he" ? "הוגשו" : "Applied", value: 3 }, { label: language === "he" ? "בראיון" : "Interview", value: 1 }, { label: language === "he" ? "הצעה" : "Offer", value: 1 }]} colors={["#38bdf8", "#0f766e", "#34d399"]} />
            <p className="insights-sample-note">{language === "he" ? "הנתונים כאן הם דוגמה בלבד. התובנות האמיתיות שלכם יופיעו ברגע שתוסיפו הגשה." : "These numbers are a sample only. Your real insights appear as soon as you add an application."}</p>
            <button className="primary-button" onClick={() => setShowQuickAdd(true)} type="button"><Plus className="h-4 w-4" />{language === "he" ? "הוסיפו את ההגשה הראשונה" : "Add your first application"}</button>
          </section>}
          {!demoMode && jobRadarEl}
          <div className="section-heading analytics-section-heading">
            <div><p className="eyebrow text-cyan-300">{language === "he" ? "ניתוח מעמיק" : "Deeper analysis"}</p><h3 className="section-title">{language === "he" ? "כל גרף מוביל לתובנה ולפעולה" : "Every chart leads to an insight and action"}</h3></div>
            <div className="flex flex-wrap items-center gap-2"><span className="rounded-full border border-teal-700/20 bg-teal-700/10 px-3 py-1 text-xs text-teal-700">{language === "he" ? "חי · מבוסס על המכשיר הזה" : "Live · based on this device"}</span><button aria-expanded={expandedTools.analytics} className="secondary-button" onClick={() => setExpandedTools((current) => ({ ...current, analytics: !current.analytics }))} type="button">{expandedTools.analytics ? (language === "he" ? "הסתרת הגרפים" : "Hide charts") : (language === "he" ? "הצגת כל הניתוחים" : "Explore analytics")}<ChevronDown className={`h-4 w-4 transition ${expandedTools.analytics ? "rotate-180" : ""}`} /></button></div>
          </div>
          {expandedTools.analytics && <div className="mobile-insight-tabs" role="tablist" aria-label={language === "he" ? "קטגוריית תובנות" : "Insight category"}>
            {([["pipeline", language === "he" ? "משפך" : "Pipeline"], ["activity", language === "he" ? "פעילות" : "Activity"], ["networking", language === "he" ? "קשרים" : "Network"]] as const).map(([value, label]) => <button aria-selected={mobileInsightCategory === value} key={value} onClick={() => setMobileInsightCategory(value)} role="tab" type="button">{label}</button>)}
          </div>}
          {expandedTools.analytics && (
          <div className={`analytics-grid mobile-insights-${mobileInsightCategory} mt-6`}>
            <AnalyticsCard
              he={language === "he"}
              title={language === "he" ? "משפך ההתקדמות" : "Progression funnel"}
              subtitle={language === "he" ? "איפה כל מועמדות נמצאת כרגע, מהשמירה ועד ההצעה" : "Where every application sits, from saved to offer"}
              icon={<TrendingUp className="h-5 w-5" />}
              onAction={() => switchView("applications")}
              actionLabel={language === "he" ? "פתיחת המועמדויות" : "Review applications"}
              insight={applications.length
                ? (language === "he"
                  ? `${analytics.conversionFunnel[1].value} מתוך ${analytics.conversionFunnel[0].value} מועמדויות הגיעו לראיון, ו־${analytics.conversionFunnel[2].value} להצעה. השלב הגדול ביותר: ${statusLabel(analytics.pipeline.reduce((best, item) => item.value > best.value ? item : best, analytics.pipeline[0]).label as ApplicationStatus)}.`
                  : `${analytics.conversionFunnel[1].value} of ${analytics.conversionFunnel[0].value} applications reached interview, and ${analytics.conversionFunnel[2].value} reached offer. Largest stage: ${analytics.pipeline.reduce((best, item) => item.value > best.value ? item : best, analytics.pipeline[0]).label}.`)
                : (language === "he" ? "המשפך ייבנה אוטומטית כאשר תוסיפו מועמדויות." : "Add applications to reveal your pipeline shape.")}
              recommendation={applications.some((item) => item.status === "Follow-up due")
                ? (language === "he" ? "התחילו במעקבים לפני שמוסיפים הגשות חדשות." : "Start with follow-ups before adding more applications.")
                : analytics.conversionFunnel[0].value >= 5 && analytics.conversionFunnel[1].value === 0
                  ? (language === "he" ? "כדאי לעצור הגשות בכמות ולחדד התאמה, קורות חיים ופנייה ישירה לפני הסבב הבא." : "Pause volume applications and sharpen fit, résumé positioning, and direct outreach before the next batch.")
                  : (language === "he" ? "התמקדו בהעלאת המועמדויות החזקות ביותר שלב אחד קדימה." : "Focus on moving the strongest active applications one stage forward.")}
            >
              <BarRows data={analytics.pipeline.map((item) => ({ ...item, label: statusLabel(item.label as ApplicationStatus) }))} colors={["#22d3ee", "#38bdf8", "#0f766e", "#34d399", "#14b8a6", "#fbbf24", "#fb7185", "#94a3b8"]} />
            </AnalyticsCard>
            <InsightsProfileCards analytics={analytics} applicationCount={applications.length} language={language} />
            <AnalyticsCard
              he={language === "he"}
              title={language === "he" ? "בריאות שלבי התהליך" : "Process-stage health"}
              onAction={() => switchView("applications")}
              actionLabel={language === "he" ? "פתיחת המועמדויות" : "Review applications"}
              subtitle={language === "he" ? "מה קורה בתוך כל ראיון ושלב" : "What is happening inside every interview and stage"}
              icon={<span className="text-lg">🚦</span>}
              insight={analytics.stageSignals.reduce((sum, item) => sum + item.value, 0)
                ? (language === "he"
                  ? `${hl(analytics.stageSignals).find((item) => item.value === Math.max(...analytics.stageSignals.map((signal) => signal.value)))?.label} הוא הסימון הנפוץ ביותר בשלבים שתועדו.`
                  : `${analytics.stageSignals.find((item) => item.value === Math.max(...analytics.stageSignals.map((signal) => signal.value)))?.label} is the most common signal across recorded stages.`)
                : (language === "he" ? "עדיין לא תועדו שלבי תהליך. הם יופיעו כאן מיד לאחר ההוספה." : "No process stages have been recorded yet. They will appear here as soon as you add them.")}
              recommendation={analytics.stageSignals.find((item) => item.label === "Waiting")?.value
                ? (language === "he" ? "עברו על השלבים הצהובים והגדירו לכל אחד מועד ברור לבדיקת סטטוס." : "Review waiting stages and give each one a clear date for checking the status.")
                : (language === "he" ? "סמנו כל שלב מיד לאחר שיחה כדי לקבל תמונה אמינה של התהליך." : "Mark every stage after each conversation to keep the journey accurate.")}
            >
              <RadarChart data={hl(analytics.stageSignals)} />
            </AnalyticsCard>
            <AnalyticsCard
              he={language === "he"}
              title={language === "he" ? "מטריצת איכות הזדמנויות" : "Opportunity quality matrix"}
              onAction={() => { const opportunity = analytics.highFitWaiting || analytics.highFitOpportunities[0]; if (opportunity) setWorkspaceApplicationId(opportunity.id); else switchView("applications"); }}
              actionLabel={language === "he" ? "בדיקת ההזדמנות" : "Review opportunity"}
              subtitle={language === "he" ? "התאמה מול התקדמות — כדי לדעת היכן להשקיע" : "Fit versus progress—so you know where to invest"}
              icon={<span className="text-lg">🎯</span>}
              insight={analytics.highFitOpportunities.length
                ? (language === "he"
                  ? `${analytics.highFitOpportunities[0].company} היא כרגע ההזדמנות החזקה ביותר: התאמה גבוהה והתקדמות של ממש.`
                  : `${analytics.highFitOpportunities[0].company} is currently your strongest opportunity: high fit with meaningful progress.`)
                : (language === "he" ? "עדיין אין הזדמנות פעילה שסומנה כהתאמה גבוהה." : "No active opportunity is marked as high fit yet.")}
              recommendation={analytics.highFitWaiting
                ? (language === "he"
                  ? `תנו עדיפות ל־${analytics.highFitWaiting.company}: זו משרה בהתאמה גבוהה שממתינה לפעולה או לעדכון.`
                  : `Prioritize ${analytics.highFitWaiting.company}: it is a high-fit role waiting for an action or update.`)
                : analytics.highFitOpportunities.length
                  ? (language === "he"
                    ? `הקדישו את זמן ההכנה הבא ל־${analytics.highFitOpportunities[0].company} לפני הוספת מועמדויות חדשות.`
                    : `Use your next preparation block for ${analytics.highFitOpportunities[0].company} before adding more applications.`)
                  : (language === "he" ? "סמנו רמת התאמה בכל משרה כדי שהמערכת תוכל לתעדף עבורכם." : "Set a fit level on each role so Carvio can prioritize your effort.")}
            >
              <OpportunityMatrix data={analytics.opportunityMatrix} language={language} />
            </AnalyticsCard>
          </div>
          )}
        </section>
      <section className={`calm-view panel ${activeView !== "more" || insightPanel !== "preferences" ? "calm-view-hidden" : ""}`} id="preferences">
          {!demoMode && <button className="account-sync-card" onClick={() => openCloudAccount("settings")} type="button">
            <span className="account-sync-icon"><Cloud className="h-5 w-5" /></span>
            <span>
              <strong>{language === "he" ? "חשבון וסנכרון בענן" : "Account and cloud sync"}</strong>
              <small>{cloudAccountStatus.email
                ? (language === "he" ? `מחוברים: ${cloudAccountStatus.email}${cloudAccountStatus.autoSync ? " · סנכרון אוטומטי פעיל" : ""}` : `Signed in: ${cloudAccountStatus.email}${cloudAccountStatus.autoSync ? " · Automatic sync on" : ""}`)
                : (language === "he" ? "התחברות במייל לגיבוי ושחזור בין מכשירים" : "Sign in with email to back up and restore across devices")}</small>
            </span>
            <ArrowUpRight className="h-5 w-5" />
          </button>}
          <UsageIntentPicker intent={userProfile.usageIntent} language={language} onChange={selectUsageGoal} />
          <div className="section-heading"><div><p className="eyebrow text-cyan-300">{copy.preferences}</p><h2 className="section-title">{copy.preferencesTitle}</h2></div><span className="text-3xl" aria-hidden="true">⚙️</span></div>
          <div className="mt-5 grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
            <button className="calm-setting-button" onClick={() => setShowAppearance(!showAppearance)} type="button"><Palette className="h-5 w-5 text-cyan-300" /><span><strong>{copy.appearance}</strong><small>{copy.appearanceHelp}</small></span></button>
            <button className="calm-setting-button" onClick={() => setShowTrustCenter(true)} type="button"><ShieldCheck className="h-5 w-5 text-emerald-300" /><span><strong>{copy.privacy}</strong><small>{copy.privacyHelp}</small></span></button>
            <button className="calm-setting-button" onClick={() => { setFeedbackError(""); setShowFeedbackModal(true); }} type="button"><MessageCircleMore className="h-5 w-5 text-amber-300" /><span><strong>{copy.pilotFeedback}</strong><small>{copy.pilotFeedbackHelp}</small></span></button>
            <button className="calm-setting-button" onClick={resetDemoData} type="button"><RotateCcw className="h-5 w-5 text-rose-300" /><span><strong>{copy.resetDemo}</strong><small>{language === "he" ? "חזרה בטוחה לנתוני ההדגמה" : "Safely restore the original demo data"}</small></span></button>
          </div>
          {showAppearance && <div className="appearance-menu calm-appearance-menu"><p className="mb-3 text-xs font-semibold uppercase tracking-wider text-slate-400">{copy.choosePalette}</p><div className="grid gap-2 sm:grid-cols-2">{([
            { value: "dark", label: copy.darkForest, colors: ["#07110d", "#166534", "#14b8a6"] },
            { value: "light", label: copy.cleanLight, colors: ["#ffffff", "#e0f2fe", "#059669"] },
            { value: "ocean", label: copy.deepOcean, colors: ["#071827", "#075985", "#22d3ee"] },
            { value: "plum", label: copy.warmPlum, colors: ["#0f172a", "#0f766e", "#5eead4"] },
          ] as { value: ColorTheme; label: string; colors: string[] }[]).map((option) => <button aria-pressed={theme === option.value} className={`palette-option ${theme === option.value ? "palette-option-active" : ""}`} key={option.value} onClick={() => { selectTheme(option.value); setShowAppearance(false); }} type="button"><span className="flex" aria-hidden="true">{option.colors.map((color) => <span className="h-5 w-5 border border-white/20 first:rounded-s-full last:rounded-e-full" key={color} style={{ backgroundColor: color }} />)}</span><span>{option.label}</span></button>)}</div></div>}
        </section>
    </>
  );
}

type TrustCenterProps = WorkspaceProps<
  | "demoMode"
  | "exportCarvioData"
  | "importCarvioData"
  | "language"
  | "setShowDeleteLocalConfirm"
  | "setShowTrustCenter"
  | "showTrustCenter"
>;

export function TrustCenter({ workspace }: TrustCenterProps) {
  const {
    demoMode,
    exportCarvioData,
    importCarvioData,
    language,
    setShowDeleteLocalConfirm,
    setShowTrustCenter,
    showTrustCenter,
  } = workspace;
  return (
    showTrustCenter && (
        <Modal title={language === "he" ? "גיבוי ופרטיות" : "Backup and privacy"} description={demoMode ? (language === "he" ? "זהו גיבוי של נתוני הדמו בלבד, בנפרד מהסביבה האישית." : "This backs up demo data only, separate from your personal workspace.") : (language === "he" ? "הורידו עותק של המידע שלכם או שחזרו קובץ גיבוי קודם." : "Download a copy of your data or restore a previous backup file.")} closeLabel={language === "he" ? "סגירת החלון" : "Close modal"} onClose={() => setShowTrustCenter(false)}>
          <div className="space-y-4">
            <div className="trust-status"><ShieldCheck className="h-7 w-7 shrink-0 text-emerald-300" /><div><p className="font-semibold">{language === "he" ? "המידע נשמר קודם במכשיר הזה" : "Your data is saved on this device first"}</p><p className="mt-1 text-sm leading-6 text-slate-400">{language === "he" ? "לאחר התחברות, המידע מסתנכרן עם אותו חשבון בין מכשירים, באופן אוטומטי. בדקו שחיווי הענן מציג שהמידע סונכרן. הסנכרון עשוי לכלול תוכן ששמרתם בקורות החיים." : "After sign-in, your workspace syncs across devices using the same account automatically. Check that the cloud indicator confirms it is synced. Sync may include saved CV text."}</p></div></div>
            <div className="grid gap-3 sm:grid-cols-2"><button className="secondary-button min-h-14" onClick={exportCarvioData} type="button"><Download className="h-5 w-5" />{language === "he" ? "הורדת קובץ גיבוי" : "Download backup file"}</button><label className="secondary-button min-h-14"><UploadCloud className="h-5 w-5" />{language === "he" ? "שחזור מקובץ גיבוי" : "Restore from backup file"}<input accept="application/json,.json" className="sr-only" onChange={(event) => { void importCarvioData(event); }} type="file" /></label></div>
            <div className="rounded-2xl border border-amber-400/15 bg-amber-400/5 p-4 text-sm leading-6 text-slate-400">{language === "he" ? "קובץ הגיבוי עשוי לכלול קורות חיים ומידע אישי. שמרו אותו במקום בטוח. ניקוי נתוני הדפדפן עלול למחוק מידע מקומי; שחזור מקובץ מחליף את המשרות ואנשי הקשר בסביבה הנוכחית." : "Backups may contain CV text and personal information. Keep them safe. Clearing browser data can remove local information; restoring a file replaces applications and contacts in this workspace."}</div>
            <div className="border-t border-white/10 pt-4"><button className="text-button text-rose-300 hover:text-rose-200" onClick={() => setShowDeleteLocalConfirm(true)} type="button"><Trash2 className="h-4 w-4" />{language === "he" ? "מחיקת נתוני חיפוש העבודה מהמכשיר הזה" : "Delete job-search data from this device"}</button></div>
          </div>
        </Modal>
      )
  );
}

type DeleteLocalDataDialogProps = WorkspaceProps<
  | "deleteAllLocalData"
  | "language"
  | "setShowDeleteLocalConfirm"
  | "showDeleteLocalConfirm"
>;

export function DeleteLocalDataDialog({ workspace }: DeleteLocalDataDialogProps) {
  const {
    deleteAllLocalData,
    language,
    setShowDeleteLocalConfirm,
    showDeleteLocalConfirm,
  } = workspace;
  return (
    showDeleteLocalConfirm && (
        <Modal
          title={language === "he" ? "מחיקת נתוני חיפוש העבודה?" : "Delete job-search data?"}
          description={language === "he" ? "הפעולה מוחקת את הנתונים השמורים בדפדפן ובסביבת העבודה המקומית הזו." : "This removes the data stored in this browser and local workspace."}
          closeLabel={language === "he" ? "ביטול וסגירה" : "Cancel and close"}
          onClose={() => setShowDeleteLocalConfirm(false)}
        >
          <div className="space-y-4">
            <div className="rounded-2xl border border-rose-400/20 bg-rose-400/10 p-4 text-sm leading-6 text-slate-300">
              <strong className="text-rose-200">{language === "he" ? "יימחקו מהמכשיר הזה:" : "Deleted from this device:"}</strong>
              <p>{language === "he" ? "מועמדויות, אנשי קשר, קורות חיים שמורים, פרופיל חיפוש, היסטוריית פעולות, משימות, check-in ומשוב מקומי." : "Applications, contacts, saved resumes, search profile, action history, tasks, check-ins, and local feedback."}</p>
            </div>
            <p className="text-sm leading-6 text-slate-400">{language === "he" ? "העדפות שפה וערכת צבעים יישמרו. הסנכרון יושהה עד לפתיחה הבאה. גיבוי ענן קיים לא יימחק, וייטען אוטומטית בפתיחה הבאה אם אתם מחוברים לחשבון." : "Language and color preferences stay. Sync pauses until the next visit. An existing cloud backup is not deleted and loads automatically on your next visit while signed in."}</p>
            <p className="text-sm font-semibold text-slate-200">{language === "he" ? "לא ניתן לבטל את המחיקה. מומלץ להוריד גיבוי לפני ההמשך." : "This cannot be undone. Download a backup before continuing if you may need it."}</p>
            <div className="modal-actions"><button autoFocus className="secondary-button" onClick={() => setShowDeleteLocalConfirm(false)} type="button">{language === "he" ? "ביטול" : "Cancel"}</button><button className="primary-button bg-rose-500 hover:bg-rose-400" onClick={deleteAllLocalData} type="button"><Trash2 className="h-4 w-4" />{language === "he" ? "מחיקת הנתונים המקומיים" : "Delete local data"}</button></div>
          </div>
        </Modal>
      )
  );
}
