import { InsightsTeaser } from "@/components/insights-teaser";
import { recommendationExplanation, recommendationKey } from "@/lib/recommendations";
import { scheduledTimestamp } from "@/lib/schedule";
import { Fragment } from "react";
import { ArrowUpRight, BriefcaseBusiness, CalendarClock, CheckCircle2, ChevronDown, ChevronRight, CircleHelp, Clock3, Plus, Search, SlidersHorizontal, WandSparkles } from "lucide-react";

import { EmptyState } from "./SharedViews";
import { ApplicationMeetingFilter, ApplicationSort, ApplicationStatus, ApplicationViewMode, applicationStatuses, daysPast, formatDate, isClosedApplicationStatus, isPast, isSubmittedApplicationStatus, statusStyles, trafficLightMeta } from "./WorkspaceModel";
import { SILENCE_REMINDER_DAYS, silenceDays } from "@/lib/silence-clock";
import type { WorkspaceProps } from "./useWorkspace";

type ApplicationsProps = WorkspaceProps<
  | "activeApplicationCount"
  | "activeView"
  | "analytics"
  | "applicationAgendaPast"
  | "applicationAgendaUpcoming"
  | "applicationFocusActions"
  | "applicationMeetingFilter"
  | "applicationQuery"
  | "applications"
  | "applicationScope"
  | "applicationSort"
  | "applicationStageFilter"
  | "applicationViewMode"
  | "closedApplicationCount"
  | "copy"
  | "executeNextBestAction"
  | "focusExplanationId"
  | "language"
  | "markRecommendationHelpful"
  | "openNewApplication"
  | "openOutreachForApplication"
  | "openQuickAdd"
  | "openRecommendationExplanation"
  | "recordActionEvent"
  | "setApplicationMeetingFilter"
  | "setApplicationQuery"
  | "setApplicationScope"
  | "setApplicationSort"
  | "setApplicationStageFilter"
  | "setApplicationViewMode"
  | "setFocusExplanationId"
  | "setShowApplicationFilters"
  | "setShowApplicationHistory"
  | "setShowSmartCapture"
  | "setUserProfile"
  | "setWorkspaceApplicationId"
  | "showApplicationFilters"
  | "showApplicationHistory"
  | "statusLabel"
  | "switchView"
  | "updateApplicationStatus"
  | "visibleApplications"
>;

export function Applications({ workspace }: ApplicationsProps) {
  const {
    activeApplicationCount,
    activeView,
    analytics,
    applicationAgendaPast,
    applicationAgendaUpcoming,
    applicationFocusActions,
    applicationMeetingFilter,
    applicationQuery,
    applications,
    applicationScope,
    applicationSort,
    applicationStageFilter,
    applicationViewMode,
    closedApplicationCount,
    copy,
    executeNextBestAction,
    focusExplanationId,
    language,
    markRecommendationHelpful,
    openNewApplication,
    openOutreachForApplication,
    openQuickAdd,
    openRecommendationExplanation,
    recordActionEvent,
    setApplicationMeetingFilter,
    setApplicationQuery,
    setApplicationScope,
    setApplicationSort,
    setApplicationStageFilter,
    setApplicationViewMode,
    setFocusExplanationId,
    setShowApplicationFilters,
    setShowApplicationHistory,
    setShowSmartCapture,
    setUserProfile,
    setWorkspaceApplicationId,
    showApplicationFilters,
    showApplicationHistory,
    statusLabel,
    switchView,
    updateApplicationStatus,
    visibleApplications,
  } = workspace;

  // The silence line is the same on the mobile card and in the table row: one number and one action.
  const silenceLine = (application: (typeof visibleApplications)[number]) => {
    const days = silenceDays(application);
    if (days === null || days < SILENCE_REMINDER_DAYS || isClosedApplicationStatus(application.status) || !isSubmittedApplicationStatus(application.status)) return null;
    return <p data-application-silence={days} style={{ display: "flex", flexWrap: "wrap", alignItems: "center", gap: 8, margin: "0 0 6px", fontSize: 12, fontWeight: 700, color: "#0f766e" }}>
      <span>{language === "he" ? `יום ${days} בלי תשובה` : `Day ${days} with no reply`}</span>
      <button type="button" data-send-reminder onClick={() => openOutreachForApplication(application)} style={{ minHeight: 32, padding: "0 10px", borderRadius: 999, border: "1px solid #99f6e4", background: "#f0fdfa", fontSize: 12, fontWeight: 700, color: "#0f766e", cursor: "pointer" }}>{language === "he" ? "שלח תזכורת" : "Send a reminder"}</button>
    </p>;
  };
  return (
    <section className={`calm-view applications-v2 ${activeView !== "applications" ? "calm-view-hidden" : ""}`}>
          <InsightsTeaser compact language={language} data={analytics.conversionFunnel} onOpen={() => switchView("more")} />
          <div className="panel application-table-panel xl:col-span-2" id="applications">
            <div className="section-heading">
              <div><p className="eyebrow text-emerald-300">{copy.applicationsEyebrow}</p><h2 className="section-title">{copy.activeOpportunities}</h2><p className="applications-v2-section-copy">{language === "he" ? "סרקו את ההזדמנויות ובחרו את הצעד הבא בלי לנהל גיליון." : "Scan your opportunities and choose the next move without managing a spreadsheet."}</p></div>
              <div className="application-heading-actions">
                <button className="primary-button" data-add-application onClick={openQuickAdd} type="button"><Plus className="h-4 w-4" /> {copy.addApplication}</button>
                <button className="secondary-button" onClick={openNewApplication} type="button">{language === "he" ? "טופס מלא" : "Full form"}</button>
                <button className="applications-v2-smart-capture" onClick={() => setShowSmartCapture(true)} type="button"><WandSparkles className="h-4 w-4" /> {language === "he" ? "לכידה מקישור" : "Capture from link"}</button>
              </div>
            </div>
            {applicationScope === "active" && applicationFocusActions.length > 0 && <section className="applications-focus-strip" aria-label={language === "he" ? "הפעולות החשובות עכשיו" : "Focus now"}><header><span>{language === "he" ? "מיקוד עכשיו" : "Focus now"}</span><strong>{language === "he" ? "עד שלוש פעולות שיקדמו את החיפוש" : "Up to three moves that keep momentum"}</strong></header><div>{applicationFocusActions.map((action, index) => { const explanation = recommendationExplanation(action, language); const expanded = focusExplanationId === action.id; return <article className="application-focus-card" key={action.id}><button className="application-focus-primary" onClick={() => executeNextBestAction(action)} type="button"><span>{String(index + 1).padStart(2, "0")}</span><span><strong>{action.label}</strong><small>{action.detail}</small></span><ArrowUpRight className="h-4 w-4" /></button><button aria-expanded={expanded} className="application-focus-why" onClick={() => openRecommendationExplanation(action, "focus")} type="button"><CircleHelp className="h-3.5 w-3.5" />{language === "he" ? "למה עכשיו?" : "Why now?"}</button>{expanded && <div className="application-focus-explanation"><p>{explanation.basedOn}</p><small>{explanation.expected}</small><div><button onClick={() => markRecommendationHelpful(action)} type="button">{language === "he" ? "רלוונטי" : "Relevant"}</button><button onClick={() => { recordActionEvent("recommendation_dismissed", action.applicationId || "workspace"); setUserProfile((current) => ({ ...current, dismissedRecommendations: [...(current.dismissedRecommendations || []).slice(-99), { key: recommendationKey(action), reason: "focus_not_relevant" }] })); setFocusExplanationId(null); }} type="button">{language === "he" ? "לא רלוונטי" : "Not relevant"}</button></div></div>}</article>; })}</div></section>}
            <div className="application-scope-switcher" role="group" aria-label={language === "he" ? "מועמדויות פעילות או סגורות" : "Active or closed applications"}><button aria-pressed={applicationScope === "active"} onClick={() => { setApplicationScope("active"); setApplicationStageFilter("all"); }} type="button">{language === "he" ? "פעילות" : "Active"}<span>{activeApplicationCount}</span></button><button aria-pressed={applicationScope === "closed"} onClick={() => { setApplicationScope("closed"); setApplicationStageFilter("all"); }} type="button">{language === "he" ? "סגורות" : "Closed"}<span>{closedApplicationCount}</span></button></div>
            <div className="application-view-switcher" role="group" aria-label={language === "he" ? "בחירת תצוגה" : "Choose application view"}>
              {([
                ["table", "☷", language === "he" ? "רשימה" : "List"],
                ["kanban", "▤", "Kanban"],
                ["calendar", "▦", language === "he" ? "יומן" : "Calendar"],
              ] as [ApplicationViewMode, string, string][]).map(([mode, icon, label]) => <button aria-pressed={applicationViewMode === mode} className={applicationViewMode === mode ? "application-view-active" : ""} key={mode} onClick={() => setApplicationViewMode(mode)} type="button"><span>{icon}</span>{label}</button>)}
            </div>
            {applications.length > 0 && (
              <div className={`application-toolbar ${showApplicationFilters ? "mobile-filters-expanded" : ""}`} aria-label={language === "he" ? "סינון ומיון מועמדויות" : "Filter and sort applications"}>
                <label className="application-search">
                  <Search aria-hidden="true" className="h-4 w-4" />
                  <span className="sr-only">{language === "he" ? "חיפוש מועמדות" : "Search applications"}</span>
                  <input
                    onChange={(event) => setApplicationQuery(event.target.value)}
                    placeholder={language === "he" ? "חיפוש חברה, תפקיד או מיקום…" : "Search company, role or location…"}
                    type="search"
                    value={applicationQuery}
                  />
                </label>
                <button aria-expanded={showApplicationFilters} className="application-filter-toggle" onClick={() => setShowApplicationFilters((current) => !current)} type="button"><SlidersHorizontal className="h-4 w-4" />{language === "he" ? "סינון ומיון" : "Filter & sort"}<ChevronDown className={`h-4 w-4 transition ${showApplicationFilters ? "rotate-180" : ""}`} /></button>
                <div className={`application-advanced-filters ${showApplicationFilters ? "is-open" : ""}`}><select aria-label={language === "he" ? "סינון לפי שלב" : "Filter by stage"} className="application-filter" onChange={(event) => setApplicationStageFilter(event.target.value as "all" | ApplicationStatus)} value={applicationStageFilter}>
                  <option value="all">{language === "he" ? "כל השלבים" : "All stages"}</option>
                  {applicationStatuses.filter((status) => applicationScope === "closed" ? isClosedApplicationStatus(status) : !isClosedApplicationStatus(status)).map((status) => <option key={status} value={status}>{statusLabel(status)}</option>)}
                </select>
                <select aria-label={language === "he" ? "סינון לפי פגישה" : "Filter by meeting"} className="application-filter" onChange={(event) => setApplicationMeetingFilter(event.target.value as ApplicationMeetingFilter)} value={applicationMeetingFilter}>
                  <option value="all">{language === "he" ? "כל הפגישות" : "All meetings"}</option>
                  <option value="upcoming">{language === "he" ? "פגישות קרובות" : "Upcoming"}</option>
                  <option value="past">{language === "he" ? "פגישות שהסתיימו" : "Past meetings"}</option>
                  <option value="unscheduled">{language === "he" ? "ללא מועד" : "No meeting date"}</option>
                </select>
                <label className="application-sort-control">
                  <span>{language === "he" ? "מיון לפי" : "Sort by"}</span>
                  <select aria-label={language === "he" ? "מיון מועמדויות" : "Sort applications"} className="application-filter" onChange={(event) => setApplicationSort(event.target.value as ApplicationSort)} value={applicationSort}>
                    <option value="meeting-soonest">{language === "he" ? "הפגישה הקרובה ביותר" : "Meeting: soonest first"}</option>
                    <option value="meeting-latest">{language === "he" ? "הפגישה הרחוקה ביותר" : "Meeting: latest first"}</option>
                    <option value="applied-newest">{language === "he" ? "הגשה חדשה תחילה" : "Applied: newest first"}</option>
                    <option value="applied-oldest">{language === "he" ? "הגשה ישנה תחילה" : "Applied: oldest first"}</option>
                    <option value="company-az">{language === "he" ? "שם חברה א׳–ת׳" : "Company A–Z"}</option>
                    <option value="role-az">{language === "he" ? "שם תפקיד א׳–ת׳" : "Role A–Z"}</option>
                    <option value="stage">{language === "he" ? "שלב בתהליך" : "Pipeline stage"}</option>
                    <option value="priority">{language === "he" ? "עדיפות גבוהה תחילה" : "Priority: high first"}</option>
                  </select>
                </label></div>
                <span className="application-results-count">{language === "he" ? `${visibleApplications.length} מתוך ${applications.length}` : `${visibleApplications.length} of ${applications.length}`}</span>
              </div>
            )}
            <div className="mt-5">
              {applications.length === 0 ? (
                <EmptyState icon={<BriefcaseBusiness className="h-6 w-6" />} title={language === "he" ? "עדיין אין מועמדויות" : "No applications yet"} text={language === "he" ? "הוסיפו את ההזדמנות הראשונה והתחילו לנהל את התהליך במקום אחד." : "Add your first opportunity to start tracking your pipeline."} action={copy.addApplication} onAction={openQuickAdd} art={{ src: "/carvio-application-timeline-v1.jpg", alt: language === "he" ? "איור של מועמדויות לאורך מסלול ברור" : "Illustration of applications along a clear path" }} />
              ) : visibleApplications.length === 0 ? (
                <div className="application-no-results">
                  <Search className="h-5 w-5" />
                  <div><p className="font-semibold">{language === "he" ? "לא נמצאו תוצאות" : "No matching applications"}</p><p>{language === "he" ? "נסו לשנות את החיפוש או את הסינון." : "Try changing the search or filters."}</p></div>
                  <button className="text-button" onClick={() => { setApplicationQuery(""); setApplicationStageFilter("all"); setApplicationMeetingFilter("all"); }} type="button">{language === "he" ? "ניקוי סינון" : "Clear filters"}</button>
                </div>
              ) : (
                <>
                <div className="mobile-record-list">
                  {visibleApplications.map((application) => {
                    return <article className="mobile-record-card" key={application.id}>
                      <div className="mobile-record-head">
                        <span aria-hidden="true" className={`application-company-logo ${application.logoUrl ? "application-company-logo-image" : ""}`} style={application.logoUrl ? { backgroundImage: `url("${application.logoUrl}")` } : undefined}>{application.logoUrl ? "" : application.company.slice(0, 1).toUpperCase()}</span>
                        <div><strong>{application.role}</strong><small>{application.company}{application.location ? ` · ${application.location}` : ""}</small></div>
                        <span className={`mobile-signal mobile-signal-${application.trafficLight}`} aria-label={application.trafficLight} />
                      </div>
                      <div className="mobile-record-meta"><span className={statusStyles[application.status]}>{statusLabel(application.status)}</span><span>{application.eventDateTime ? `📅 ${formatDate(language, application.eventDateTime, true)}` : (application.nextStepDue ? `⏱ ${formatDate(language, application.nextStepDue)}` : (language === "he" ? "ללא מועד" : "No date"))}</span></div>
                      <p className="mobile-record-next"><small>{language === "he" ? "הצעד הבא" : "Next move"}</small><strong>{application.nextStep || (language === "he" ? "לא הוגדר" : "Not set")}</strong></p>
                      {silenceLine(application)}
                      <div className="mobile-record-actions">
                        <button className="mobile-workspace-trigger" onClick={() => setWorkspaceApplicationId(application.id)} type="button"><BriefcaseBusiness className="h-4 w-4" />{language === "he" ? "פתיחת המועמדות" : "Open application"}<ArrowUpRight className="h-4 w-4" /></button>
                      </div>
                    </article>;
                  })}
                </div>
                <div className={`application-table-shell desktop-record-table ${applicationViewMode !== "table" ? "application-desktop-view-hidden" : ""}`}>
                  <div className="application-table-scroll">
                    <table className="application-table">
                      <thead>
                        <tr>
                          <th>{language === "he" ? "הזדמנות" : "Opportunity"}</th>
                          <th>{language === "he" ? "שלב" : "Stage"}</th>
                          <th>{language === "he" ? "הפעולה הבאה" : "Next action"}</th>
                          <th>{language === "he" ? "המועד החשוב" : "Key timing"}</th>
                          <th className="application-actions-heading">{language === "he" ? "פעולות" : "Actions"}</th>
                        </tr>
                      </thead>
                      <tbody>
                        {visibleApplications.map((application) => {
                          const hasUpcomingEvent = Boolean(application.eventDateTime && !isPast(application.eventDateTime));
                          return (
                            <Fragment key={application.id}>
                              <tr className="application-table-row">
                                <td className="application-company-cell"><span aria-hidden="true" className={`application-company-logo ${application.logoUrl ? "application-company-logo-image" : ""}`} style={application.logoUrl ? { backgroundImage: `url("${application.logoUrl}")` } : undefined}>{application.logoUrl ? "" : application.company.slice(0, 1).toUpperCase()}</span><span className="applications-v2-opportunity"><strong>{application.company}</strong><small>{application.role}</small></span></td>
                                <td>
                                  <select aria-label={`${language === "he" ? "סטטוס עבור" : "Status for"} ${application.role}`} className={`status-select application-table-status ${statusStyles[application.status]}`} onChange={(event) => updateApplicationStatus(application, event.target.value as ApplicationStatus)} value={application.status}>
                                    {applicationStatuses.filter((status) => status !== "Follow-up due" || application.status === status).map((status) => <option key={status} value={status}>{statusLabel(status)}</option>)}
                                  </select>
                                </td>
                                <td>{silenceLine(application)}<span className="applications-v2-next-action"><strong>{application.nextStep || (language === "he" ? "לא הוגדרה פעולה" : "No next action set")}</strong>{application.nextStepDue && <small className={daysPast(application.nextStepDue) > 0 && daysPast(application.nextStepDue) <= 21 ? "is-overdue" : ""}>{daysPast(application.nextStepDue) > 21 ? (language === "he" ? "נדרש עדכון" : "Review status") : isPast(application.nextStepDue) ? (language === "he" ? "באיחור" : "Overdue") : (language === "he" ? "מתוכנן" : "Planned")}</small>}</span></td>
                                <td>{hasUpcomingEvent ? <span className="application-meeting-cell"><CalendarClock className="h-4 w-4" /><span><strong>{application.eventType || (language === "he" ? "פגישה קרובה" : "Upcoming meeting")}</strong><small>{formatDate(language, application.eventDateTime, true)}</small></span></span> : application.nextStepDue ? <span className={`application-meeting-cell ${daysPast(application.nextStepDue) > 21 ? "application-timing-muted" : ""}`}><Clock3 className="h-4 w-4" /><span><strong>{daysPast(application.nextStepDue) > 21 ? (language === "he" ? "בדיקת סטטוס" : "Status check") : isPast(application.nextStepDue) ? (language === "he" ? "דורש טיפול" : "Needs attention") : (language === "he" ? "תאריך יעד" : "Due date")}</strong><small>{formatDate(language, application.nextStepDue)}</small></span></span> : application.eventDateTime ? <span className="application-meeting-cell application-timing-muted"><Clock3 className="h-4 w-4" /><span><strong>{language === "he" ? "אירוע שהסתיים" : "Past event"}</strong><small>{formatDate(language, application.eventDateTime, true)}</small></span></span> : application.appliedDate ? <span className="application-meeting-cell application-timing-muted"><span><strong>{language === "he" ? "נוסף למעקב" : "Tracked"}</strong><small>{formatDate(language, application.appliedDate)}</small></span></span> : <span className="application-timing-empty">{language === "he" ? "ללא מועד" : "No date"}</span>}</td>
                                <td className="application-row-actions">
                                  <button className="applications-v2-open-button" onClick={() => setWorkspaceApplicationId(application.id)} type="button">{language === "he" ? "פתיחה" : "Open"}<ArrowUpRight className="h-4 w-4" /></button>
                                </td>
                              </tr>
                            </Fragment>
                          );
                        })}
                      </tbody>
                    </table>
                  </div>
                  <p className="application-table-hint"><span>↔</span>{language === "he" ? "בטלפון ניתן להחליק לצדדים כדי לראות את כל העמודות." : "On mobile, swipe sideways to see every column."}</p>
                </div>
                <div className={`application-kanban desktop-record-table ${applicationViewMode !== "kanban" ? "application-desktop-view-hidden" : ""}`}>
                  {applicationStatuses.filter((status) => visibleApplications.some((application) => application.status === status)).map((status) => <section className="kanban-column" key={status}><header><strong>{statusLabel(status)}</strong><span>{visibleApplications.filter((item) => item.status === status).length}</span></header><div>{visibleApplications.filter((item) => item.status === status).map((application) => <article className="kanban-card" key={application.id}><div><span aria-hidden="true" className={`application-company-logo ${application.logoUrl ? "application-company-logo-image" : ""}`} style={application.logoUrl ? { backgroundImage: `url("${application.logoUrl}")` } : undefined}>{application.logoUrl ? "" : application.company.slice(0, 1)}</span><span><strong>{application.role}</strong><small>{application.company}</small></span></div><p>{application.nextStep || (language === "he" ? "אין צעד הבא" : "No next step")}</p><footer><i className={trafficLightMeta[application.trafficLight].dot} /><button onClick={() => setWorkspaceApplicationId(application.id)} type="button">{language === "he" ? "פתיחה" : "Open"}<ArrowUpRight className="h-3.5 w-3.5" /></button></footer></article>)}</div></section>)}
                </div>
                <div className={`application-calendar desktop-record-table ${applicationViewMode !== "calendar" ? "application-desktop-view-hidden" : ""}`}>
                  <header><div><CalendarClock className="h-5 w-5" /><span><strong>{language === "he" ? "הבא בתהליך" : "Next up"}</strong><small>{language === "he" ? "פגישות ופעולות עתידיות, לפי סדר" : "Upcoming meetings and actions, in order"}</small></span></div>{applicationAgendaPast.length > 0 && <button aria-expanded={showApplicationHistory} onClick={() => setShowApplicationHistory((current) => !current)} type="button">{showApplicationHistory ? (language === "he" ? "הסתרת עבר" : "Hide history") : (language === "he" ? `הצגת עבר (${applicationAgendaPast.length})` : `Show history (${applicationAgendaPast.length})`)}</button>}</header>
                  <div>{applicationAgendaUpcoming.length ? applicationAgendaUpcoming.map((application) => <button className="calendar-agenda-row" key={application.agendaKey} onClick={() => setWorkspaceApplicationId(application.id)} type="button"><time><strong>{new Date(scheduledTimestamp(application.eventDateTime || application.nextStepDue)).toLocaleDateString(language === "he" ? "he-IL" : "en-US", { day: "2-digit" })}</strong><span>{new Date(scheduledTimestamp(application.eventDateTime || application.nextStepDue)).toLocaleDateString(language === "he" ? "he-IL" : "en-US", { month: "short" })}</span></time><i className={trafficLightMeta[application.trafficLight].dot} /><span><strong>{application.eventType || application.nextStep || statusLabel(application.status)}</strong><small>{application.role} · {application.company}</small></span><ChevronRight className="h-4 w-4" /></button>) : <div className="application-agenda-empty"><CheckCircle2 className="h-5 w-5" /><span><strong>{language === "he" ? "אין מועדים קרובים" : "No upcoming dates"}</strong><small>{language === "he" ? "אפשר להוסיף מועד מתוך סביבת המועמדות." : "Add a date from the application workspace."}</small></span></div>}{showApplicationHistory && applicationAgendaPast.length > 0 && <section className="application-agenda-history"><h4>{language === "he" ? "אירועים שהסתיימו" : "Past events"}</h4>{applicationAgendaPast.map((application) => <button className="calendar-agenda-row" key={`past-${application.agendaKey}`} onClick={() => setWorkspaceApplicationId(application.id)} type="button"><time><strong>{new Date(scheduledTimestamp(application.eventDateTime || application.nextStepDue)).toLocaleDateString(language === "he" ? "he-IL" : "en-US", { day: "2-digit" })}</strong><span>{new Date(scheduledTimestamp(application.eventDateTime || application.nextStepDue)).toLocaleDateString(language === "he" ? "he-IL" : "en-US", { month: "short" })}</span></time><i className={trafficLightMeta[application.trafficLight].dot} /><span><strong>{application.eventType || application.nextStep || statusLabel(application.status)}</strong><small>{application.role} · {application.company}</small></span><ChevronRight className="h-4 w-4" /></button>)}</section>}</div>
                </div></>
              )}
            </div>
          </div>

        </section>
  );
}
