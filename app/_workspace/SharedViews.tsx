import Image from "next/image";
import { localizedSearchFilter, type JobSearchSource } from "@/lib/job-search";
import { ReactNode, useEffect, useId, useRef } from "react";
import { ArrowUpRight, BarChart3, Bell, BriefcaseBusiness, CalendarPlus, CalendarClock, CheckCircle2, Copy, Cloud, Download, House, Languages, Menu, Pencil, Plus, Search, Settings, Users2, X, Wrench } from "lucide-react";
import { AUTH_RETURN_KEY } from "@/lib/auth-return";
import { WelcomeAccountAccess } from "@/components/cloud-account";

import { APPLICATIONS_KEY, AppView, Application, ApplicationStatus, Language, SEARCH_PROFILE_KEY, TrafficLight, applicationCalendarEvent, downloadICS, formatDate, googleCalendarUrl, outlookCalendarUrl, priorities, trafficLightMeta, trafficLights, workspaceStorage } from "./WorkspaceModel";
import type { WorkspaceProps } from "./useWorkspace";

const activeModalLayers = new Set<HTMLElement>();

let modalBodyOverflow = "";

export function Modal({
  title,
  description,
  onClose,
  closeLabel = "Close modal",
  wide = false,
  children,
}: {
  title: string;
  description?: string;
  onClose: () => void;
  closeLabel?: string;
  wide?: boolean;
  children: ReactNode;
}) {
  const titleId = useId();
  const descriptionId = useId();
  const modalRef = useRef<HTMLElement>(null);
  const onCloseRef = useRef(onClose);

  useEffect(() => {
    onCloseRef.current = onClose;
  }, [onClose]);

  useEffect(() => {
    const layer = modalRef.current;
    if (!layer) return;
    if (!activeModalLayers.size) modalBodyOverflow = document.body.style.overflow;
    activeModalLayers.add(layer);
    const isTopLayer = () => Array.from(document.querySelectorAll<HTMLElement>(".modal-overlay [role='dialog']")).filter(item => activeModalLayers.has(item)).at(-1) === layer;
    const previouslyFocused = document.activeElement as HTMLElement | null;
    const focusableSelector = "button, input, select, textarea, [tabindex]:not([tabindex='-1'])";
    const focusTimer = window.setTimeout(() => {
      if (!isTopLayer()) return;
      const preferred = modalRef.current?.querySelector<HTMLElement>("[autofocus]");
      const first = modalRef.current?.querySelector<HTMLElement>(focusableSelector);
      (preferred || first)?.focus();
    }, 0);
    const onKeyDown = (event: KeyboardEvent) => {
      if (!isTopLayer() || event.defaultPrevented) return;
      if (event.key === "Escape") { event.preventDefault(); onCloseRef.current(); }
      if (event.key === "Tab" && modalRef.current) {
        const focusable = Array.from(modalRef.current.querySelectorAll<HTMLElement>(focusableSelector));
        const first = focusable[0];
        const last = focusable.at(-1);
        if (event.shiftKey && document.activeElement === first) {
          event.preventDefault();
          last?.focus();
        } else if (!event.shiftKey && document.activeElement === last) {
          event.preventDefault();
          first?.focus();
        }
      }
    };
    document.addEventListener("keydown", onKeyDown);
    document.body.style.overflow = "hidden";
    return () => {
      window.clearTimeout(focusTimer);
      document.removeEventListener("keydown", onKeyDown);
      activeModalLayers.delete(layer);
      if (!activeModalLayers.size) document.body.style.overflow = modalBodyOverflow;
      const remaining = Array.from(document.querySelectorAll<HTMLElement>(".modal-overlay [role='dialog']")).filter(item => activeModalLayers.has(item)).at(-1);
      if (previouslyFocused?.isConnected && (!remaining || remaining.contains(previouslyFocused))) previouslyFocused.focus();
    };
  }, []);

  return (
    <div
      className="modal-overlay fixed inset-0 z-50 flex items-end justify-center bg-slate-950/80 p-0 backdrop-blur-sm sm:items-center sm:p-4"
      role="presentation"
      onMouseDown={(event) => {
        if (event.target === event.currentTarget) onClose();
      }}
    >
      <section
        aria-describedby={description ? descriptionId : undefined}
        aria-labelledby={titleId}
        aria-modal="true"
        className={`modal-dialog-shell w-full rounded-t-3xl border border-white/10 bg-slate-900 shadow-2xl sm:rounded-3xl ${wide ? "sm:max-w-4xl" : "sm:max-w-xl"}`}
        role="dialog"
        ref={modalRef}
      >
        <div className="modal-dialog-header flex items-start justify-between gap-4">
          <div>
            <h2 className="text-xl font-semibold" id={titleId}>{title}</h2>
            {description && <p className="mt-1 text-sm text-slate-400" id={descriptionId}>{description}</p>}
          </div>
          <button aria-label={closeLabel} className="icon-button" onClick={onClose} type="button">
            <X className="h-5 w-5" />
          </button>
        </div>
        <div className="modal-dialog-body">{children}</div>
      </section>
    </div>
  );
}

export function SearchFilterNotice({ source, language, onCopy }: { source: JobSearchSource; language: Language; onCopy?: () => void }) {
  return <aside className="search-mapping-summary" aria-label={language === "he" ? "מסננים בקישור LinkedIn" : "Filters in the LinkedIn link"}>
    {source.notApplied.length > 0 && <div className="search-unapplied" role="status"><strong>{language === "he" ? "לא יופעלו בקישור הזה:" : "Not applied in this link:"}</strong><ul>{source.notApplied.map((item) => <li key={item}>{item}</li>)}</ul></div>}
    {onCopy && <p className="search-source-limit">{language === "he" ? "לאחר הפתיחה בדקו את העיר והמסננים ב־LinkedIn. אם הם השתנו, בחרו אותם מחדש שם. CARVIO אינו יכול לאמת שהמקור הפעיל אותם." : "After opening, check the city and filters on LinkedIn. If they changed, select them again there. CARVIO cannot verify that the source applied them."}</p>}
    <details><summary>{language === "he" ? "מה נשלח בקישור?" : "What is sent in the link?"}</summary><ul>{source.applied.map((item) => <li key={item}>{item}</li>)}</ul><p>{language === "he" ? "מילות החיפוש שנשלחות:" : "Keywords sent:"}</p><code className="search-request-keywords" dir="auto">{source.query}</code>{onCopy && <button type="button" className="secondary-button search-copy-keywords" onClick={onCopy}><Copy className="h-4 w-4" />{language === "he" ? "העתקת מילות החיפוש" : "Copy search keywords"}</button>}<p>{language === "he" ? "אלה מילות חיפוש, לא אימות של תוצאות. יש לבחור את מסנני המיקום וההעסקה באתר המקור." : "These are keywords, not verified results. Set location and employment filters at the source."}</p></details>
  </aside>;
}

export function Field({ label, children }: { label: string; children: ReactNode }) {
  return (
    <label className="block text-sm font-medium text-slate-200">
      {label}
      <span className="mt-2 block">{children}</span>
    </label>
  );
}

export function ApplicationCalendarMenu({ application, language, onClose, onEdit }: { application: Application; language: Language; onClose: () => void; onEdit: () => void }) {
  const event = applicationCalendarEvent(application, language);
  return <div aria-label={language === "he" ? `אפשרויות יומן עבור ${application.role}` : `Calendar options for ${application.role}`} className="focus-calendar-menu application-calendar-menu" role="dialog">
    <div><CalendarClock className="h-5 w-5" /><span><strong>{event ? event.title : (language === "he" ? "לא נשמר מועד במועמדות הזו" : "No dated stage or meeting yet")}</strong><small>{event ? `${event.isPast ? (language === "he" ? "המועד האחרון שעבר · " : "Most recent past event · ") : ""}${formatDate(language, event.dateTime, !event.allDay)}` : (language === "he" ? "הוסיפו תאריך לשלב או תאריך ושעה לפגישה כדי ליצור אירוע מדויק." : "Add a stage date or meeting date and time to create an accurate event.")}</small></span></div>
    {event ? <div className="focus-calendar-options">
      <a href={googleCalendarUrl(event.title, event.dateTime, event.details, event.location)} onClick={onClose} rel="noreferrer" target="_blank"><CalendarPlus className="h-4 w-4" /><span><strong>Google Calendar</strong><small>{language === "he" ? "פתיחה ביומן Google" : "Open in Google Calendar"}</small></span><ArrowUpRight className="h-4 w-4" /></a>
      <a href={outlookCalendarUrl(event.title, event.dateTime, event.details, event.location)} onClick={onClose} rel="noreferrer" target="_blank"><CalendarPlus className="h-4 w-4" /><span><strong>Outlook Calendar</strong><small>{language === "he" ? "פתיחה ביומן Outlook באינטרנט" : "Open in Outlook on the web"}</small></span><ArrowUpRight className="h-4 w-4" /></a>
      <button onClick={() => { downloadICS(event.title, event.dateTime, event.details, event.location); onClose(); }} type="button"><Download className="h-4 w-4" /><span><strong>{language === "he" ? "הורדת קובץ ‎.ics" : "Download .ics"}</strong><small>{language === "he" ? "עבור Apple, Samsung ואפליקציות יומן" : "For Apple, Samsung, and calendar apps"}</small></span></button>
    </div> : <button className="focus-calendar-edit" onClick={onEdit} type="button"><Pencil className="h-4 w-4" />{language === "he" ? "עריכת המועמדות והוספת מועד" : "Edit application and add a date"}</button>}
  </div>;
}

export function EmptyState({ icon, title, text, action, onAction, art }: { icon: ReactNode; title: string; text: string; action: string; onAction: () => void; art?: { src: string; alt: string } }) {
  return (
    <div className="rounded-2xl border border-dashed border-white/15 bg-[radial-gradient(circle_at_top,_rgba(34,211,238,0.08),_transparent_60%)] px-5 py-12 text-center">
      {art ? <figure className="carvio-art carvio-art-empty"><Image alt={art.alt} height={192} loading="lazy" sizes="144px" src={art.src} width={192} /></figure> : <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-2xl border border-cyan-400/15 bg-cyan-400/10 text-cyan-300 shadow-lg shadow-cyan-950/30">{icon}</div>}
      <h3 className="mt-4 font-semibold">{title}</h3><p className="mx-auto mt-1 max-w-sm text-sm text-slate-400">{text}</p>
      <button className="primary-button mt-5" onClick={onAction} type="button"><Plus className="h-4 w-4" />{action}</button>
    </div>
  );
}

export function TrafficLightPicker({ label, value, language, onChange }: { label: string; value: TrafficLight; language: Language; onChange: (value: TrafficLight) => void }) {
  return (
    <fieldset className="traffic-picker">
      <legend className="text-sm font-medium text-slate-200">{label}</legend>
      <div className="traffic-options">
        {trafficLights.map((trafficLight) => {
          const meta = trafficLightMeta[trafficLight];
          const translatedLabel = language === "he" ? ({ none: "ללא סטטוס", green: "מתקדם", yellow: "ממתין", red: "חסום או נסגר" } as Record<TrafficLight, string>)[trafficLight] : meta.label;
          return <button aria-label={`${label}: ${translatedLabel}`} aria-pressed={value === trafficLight} className={`traffic-option traffic-option-${trafficLight} ${value === trafficLight ? "traffic-option-selected" : ""}`} key={trafficLight} onClick={() => onChange(trafficLight)} type="button"><span className={`traffic-dot ${meta.dot}`} /><span>{translatedLabel}</span>{value === trafficLight && <CheckCircle2 aria-hidden="true" className="traffic-check h-4 w-4" />}</button>;
        })}
      </div>
      <p aria-live="polite" className="traffic-selection-note">{language === "he" ? "נבחר:" : "Selected:"} <strong>{language === "he" ? ({ none: "ללא סטטוס", green: "מתקדם", yellow: "ממתין", red: "חסום או נסגר" } as Record<TrafficLight, string>)[value] : trafficLightMeta[value].label}</strong></p>
    </fieldset>
  );
}

export function RadarChart({ data }: { data: { label: string; value: number }[] }) {
  const size = 240;
  const center = size / 2;
  const radius = 78;
  const max = Math.max(1, ...data.map((item) => item.value));
  const point = (index: number, scale: number) => {
    const angle = -Math.PI / 2 + index * Math.PI * 2 / data.length;
    return `${center + Math.cos(angle) * radius * scale},${center + Math.sin(angle) * radius * scale}`;
  };
  const polygon = data.map((item, index) => point(index, item.value / max)).join(" ");
  return <div className="flex min-h-48 flex-col items-center gap-3">
    <svg aria-label="Process-stage health radar chart" className="w-full max-w-xs overflow-visible" role="img" viewBox={`0 0 ${size} ${size}`}>
      {[0.33, 0.66, 1].map((scale) => <polygon fill="none" key={scale} points={data.map((_, index) => point(index, scale)).join(" ")} stroke="rgba(148,163,184,.22)" strokeWidth="1" />)}
      {data.map((_, index) => <line key={index} stroke="rgba(148,163,184,.18)" x1={center} x2={point(index, 1).split(",")[0]} y1={center} y2={point(index, 1).split(",")[1]} />)}
      <polygon fill="rgba(34,211,238,.22)" points={polygon} stroke="#22d3ee" strokeLinejoin="round" strokeWidth="2.5" />
      {data.map((item, index) => {
        const [x, y] = point(index, item.value / max).split(",");
        const [labelX, labelY] = point(index, 1.23).split(",");
        return <g key={item.label}><circle cx={x} cy={y} fill="#5eead4" r="4" /><text fill="currentColor" fontSize="9" textAnchor="middle" x={labelX} y={labelY}>{item.label}</text></g>;
      })}
    </svg>
  </div>;
}

export function OpportunityMatrix({ data, language }: {
  data: {
    id: string;
    company: string;
    role: string;
    fit: number;
    progression: number;
    priority: (typeof priorities)[number];
    trafficLight: TrafficLight;
    status: ApplicationStatus;
    overdue: boolean;
  }[];
  language: Language;
}) {
  const colors: Record<TrafficLight, string> = {
    none: "#94a3b8",
    green: "#34d399",
    yellow: "#fbbf24",
    red: "#fb7185",
  };
  const fitLabels = language === "he" ? ["נמוכה", "בינונית", "גבוהה"] : ["Low", "Medium", "High"];
  const progressLabels = language === "he" ? ["נרשמה", "מעקב", "ראיון", "הצעה"] : ["Tracked", "Follow-up", "Interview", "Offer"];
  const xFor = (fit: number) => 72 + (fit - 1) * 108;
  const yFor = (progression: number) => 198 - (progression - 1) * 48;

  if (!data.length) {
    return <div className="flex h-48 items-center justify-center rounded-2xl border border-dashed border-white/10 px-6 text-center text-sm text-slate-500">{language === "he" ? "הוסיפו מועמדויות ורמת התאמה כדי לבנות את המטריצה." : "Add applications and fit levels to build your matrix."}</div>;
  }

  return <div className="min-h-48">
    <svg aria-label={language === "he" ? "מטריצת איכות הזדמנויות" : "Opportunity quality matrix"} className="w-full overflow-visible" role="img" viewBox="0 0 360 255">
      <defs>
        <linearGradient id="matrixOpportunityZone" x1="0" x2="1" y1="1" y2="0">
          <stop offset="0%" stopColor="#22d3ee" stopOpacity="0.02" />
          <stop offset="100%" stopColor="#34d399" stopOpacity="0.20" />
        </linearGradient>
      </defs>
      <rect fill="url(#matrixOpportunityZone)" height="174" rx="14" width="292" x="46" y="24" />
      {[1, 2, 3].map((fit) => <line key={`fit-${fit}`} stroke="rgba(148,163,184,.16)" x1={xFor(fit)} x2={xFor(fit)} y1="24" y2="198" />)}
      {[1, 2, 3, 4].map((progression) => <line key={`progress-${progression}`} stroke="rgba(148,163,184,.16)" x1="46" x2="338" y1={yFor(progression)} y2={yFor(progression)} />)}
      <text fill="currentColor" fontSize="9" textAnchor="middle" x="192" y="245">{language === "he" ? "רמת התאמה למשרה" : "Role fit"}</text>
      {fitLabels.map((label, index) => <text fill="currentColor" fontSize="8" key={label} opacity=".72" textAnchor="middle" x={xFor(index + 1)} y="218">{label}</text>)}
      <text fill="currentColor" fontSize="9" textAnchor="middle" transform="rotate(-90 12 111)" x="12" y="111">{language === "he" ? "התקדמות בתהליך" : "Pipeline progress"}</text>
      {progressLabels.map((label, index) => <text fill="currentColor" fontSize="7.5" key={label} opacity=".68" textAnchor="end" x="40" y={yFor(index + 1) + 3}>{label}</text>)}
      {data.map((item, index) => {
        const sameCellIndex = data.slice(0, index).filter((other) => other.fit === item.fit && other.progression === item.progression).length;
        const jitterX = sameCellIndex % 2 === 0 ? sameCellIndex * 7 : -sameCellIndex * 7;
        const jitterY = sameCellIndex * -5;
        const x = xFor(item.fit) + jitterX;
        const y = yFor(item.progression) + jitterY;
        const radius = item.priority === "High" ? 13 : item.priority === "Medium" ? 10.5 : 8.5;
        const accessibleLabel = `${item.company}, ${item.role}, ${item.status}, ${localizedSearchFilter(item.priority, language)} fit, ${trafficLightMeta[item.trafficLight].label}`;
        return <g aria-label={accessibleLabel} key={item.id} role="group">
          <title>{accessibleLabel}</title>
          {item.overdue && <circle cx={x} cy={y} fill="none" r={radius + 4} stroke="#fb7185" strokeDasharray="3 3" strokeWidth="1.5" />}
          <circle className="transition-all duration-300 hover:opacity-80" cx={x} cy={y} fill={colors[item.trafficLight]} fillOpacity=".92" r={radius} stroke="rgba(255,255,255,.82)" strokeWidth="1.5" />
          <text fill="#07131f" fontSize={radius > 10 ? "7" : "6"} fontWeight="800" textAnchor="middle" x={x} y={y + 2.4}>{item.company.slice(0, 2).toUpperCase()}</text>
        </g>;
      })}
    </svg>
    <div className="mt-2 flex flex-wrap items-center justify-center gap-x-4 gap-y-2 text-[11px] text-slate-500">
      {(["green", "yellow", "red", "none"] as TrafficLight[]).map((signal) => <span className="flex items-center gap-1.5" key={signal}><i className="h-2.5 w-2.5 rounded-full" style={{ backgroundColor: colors[signal] }} />{language === "he" ? ({ green: "מתקדם", yellow: "ממתין", red: "חסום/נסגר", none: "ללא סימון" } as Record<TrafficLight, string>)[signal] : trafficLightMeta[signal].label}</span>)}
      <span>{language === "he" ? "עיגול גדול = התאמה גבוהה" : "Larger circle = higher fit"}</span>
      <span>{language === "he" ? "מסגרת מקווקוות = פעולה באיחור" : "Dashed ring = overdue action"}</span>
    </div>
  </div>;
}

function FunnelChart({ data }: { data: { label: string; value: number }[] }) {
  const max = Math.max(1, ...data.map((item) => item.value));
  const colors = ["linear-gradient(90deg,#22d3ee,#38bdf8)", "linear-gradient(90deg,#0f766e,#0f766e)", "linear-gradient(90deg,#10b981,#5eead4)"];
  return <div className="flex min-h-48 flex-col items-center justify-center gap-3">
    {data.map((item, index) => {
      const relative = item.value / max;
      const width = item.value ? Math.max(42, 100 - index * 23, relative * 100) : Math.max(34, 100 - index * 23);
      return <div className="flex w-full flex-col items-center" key={item.label}>
        <div className="flex min-h-12 items-center justify-between gap-4 rounded-xl px-4 text-white shadow-lg transition-all duration-500" style={{ background: colors[index], opacity: item.value ? 1 : 0.32, width: `${width}%` }}>
          <span className="truncate text-sm font-medium">{item.label}</span><strong className="text-lg">{item.value}</strong>
        </div>
        {index < data.length - 1 && <span aria-hidden="true" className="my-0.5 text-slate-500">↓</span>}
      </div>;
    })}
  </div>;
}

type RenderFirstSaveInviteProps = WorkspaceProps<
  | "applications"
  | "cloudAccountStatus"
  | "firstSaveInviteId"
  | "language"
  | "saveInviteCount"
  | "searchProfile"
  | "setFirstSaveInviteId"
>;

export function renderFirstSaveInvite(workspace: RenderFirstSaveInviteProps["workspace"], postSave = false) {
  const {
    applications,
    cloudAccountStatus,
    firstSaveInviteId,
    language,
    saveInviteCount,
    searchProfile,
    setFirstSaveInviteId,
  } = workspace;
  return firstSaveInviteId&&!cloudAccountStatus.email?<section className={`${postSave ? "mt-3 bg-white" : "my-4 bg-[#f0fdfa]"} rounded-2xl border border-teal-200 p-4 text-[#134e4a]`} aria-label={language==="he"?"שמירה וחזרה מכל מכשיר":"Save and return from any device"}>
    <h3 className="font-bold">{postSave ? (language === "he" ? "לחזור למשרה מכל מכשיר" : "Access this job on any device") : saveInviteCount>=2?(language==="he"?"2 מועמדויות שמורות רק בטלפון הזה. לשמור אותן בחשבון?":"2 applications are saved only on this device. Save them to an account?"):(language==="he"?"המשרה נשמרה במכשיר הזה. רוצה לחזור אליה מכל מכשיר?":"Your job is saved on this device. Want to return from any device?")}</h3>
    <p className={postSave ? "mt-1 text-sm" : undefined}>{postSave ? (language === "he" ? "אפשר לפתוח חשבון או להתחבר לחשבון קיים. בלי חשבון, המשרה נשארת בדפדפן הזה." : "Create an account or sign in. Without an account, this job stays in this browser.") : (language==="he"?"התחברו כדי לסנכרן את המשרה. בלי חשבון, היא והמשרות שכבר שמרתם נשארות בדפדפן הזה.":"Sign in to sync this job. Without an account, your saved jobs stay in this browser.")}</p>
    <WelcomeAccountAccess language={language} showEmailInitially={postSave} onContinueLocal={()=>setFirstSaveInviteId(null)} onBeforeSignIn={()=>{
      try{workspaceStorage().setItem(APPLICATIONS_KEY,JSON.stringify(applications));workspaceStorage().setItem(SEARCH_PROFILE_KEY,JSON.stringify(searchProfile));if(workspaceStorage().getItem(APPLICATIONS_KEY)!==JSON.stringify(applications))return false;localStorage.setItem(AUTH_RETURN_KEY,JSON.stringify({applicationId:firstSaveInviteId,language,expiresAt:Date.now()+86400000}));return true;}catch{return false;}
    }}/>
  </section>:null;
}

type RenderMobileNavigationProps = WorkspaceProps<
  | "activeView"
  | "cloudAccountStatus"
  | "copy"
  | "demoMode"
  | "enterWorkspace"
  | "insightPanel"
  | "language"
  | "navigateToSection"
  | "openCloudAccount"
  | "setActiveView"
  | "setInsightPanel"
  | "setShowCommandBar"
  | "setShowMobileMore"
  | "setShowQuickAdd"
  | "showMobileMore"
  | "switchView"
>;

export function renderMobileNavigation(workspace: RenderMobileNavigationProps["workspace"], isLanding: boolean, fiveNav = false) {
  const {
    activeView,
    cloudAccountStatus,
    copy,
    demoMode,
    enterWorkspace,
    insightPanel,
    language,
    navigateToSection,
    openCloudAccount,
    setActiveView,
    setInsightPanel,
    setShowCommandBar,
    setShowMobileMore,
    setShowQuickAdd,
    showMobileMore,
    switchView,
  } = workspace;

  const openMobileView = (view: AppView) => {
    if (fiveNav) { try { sessionStorage.setItem("carvio.qa-nav", "five"); } catch { /* optional comparison continuity */ } }
    else { try { sessionStorage.removeItem("carvio.qa-nav"); } catch { /* optional comparison continuity */ } }
    if (fiveNav && isLanding && view === "home") { window.scrollTo({ top: 0 }); return; }
    if (fiveNav && isLanding && view === "search") { document.querySelector<HTMLInputElement>('[data-home-public-search] input[name="q"]')?.focus(); return; }
    if (isLanding) enterWorkspace();
    switchView(view);
  };
  const openInsights = () => { if (isLanding) enterWorkspace(); setShowMobileMore(false); setActiveView("more"); setInsightPanel("analytics"); window.scrollTo({ top: 0 }); };
  const openAlerts = () => {
    setShowMobileMore(false);
    if (isLanding) {
      const summary = document.querySelector<HTMLElement>("#job-alerts summary");
      if (!summary) { window.location.assign(`/radar/preferences?lang=${language}`); return; }
      const disclosure = summary.closest("details");
      if (disclosure) disclosure.open = true;
      summary.focus({ preventScroll: true });
      document.getElementById("job-alerts")?.scrollIntoView({ block: "start" });
      return;
    }
    if (demoMode) { window.location.assign(`/?lang=${language}&nav=five#job-alerts`); return; }
    const scrollToRadar = () => { const target = document.getElementById("workspace-radar"); if (target) { target.scrollIntoView({ block: "start" }); target.querySelector<HTMLElement>("button, a")?.focus({ preventScroll: true }); } };
    if (!document.getElementById("workspace-radar")) { switchView("home"); requestAnimationFrame(() => requestAnimationFrame(scrollToRadar)); }
    else scrollToRadar();
  };
  return (
    <>
    <nav aria-label={language === "he" ? "ניווט במובייל" : "Mobile navigation"} className="calm-mobile-nav" data-nav-variant={fiveNav ? "five" : "six"}>
      {([
        ["home", House, isLanding ? (language === "he" ? "בית" : "Home") : copy.overview],
        ["search", Search, isLanding ? (language === "he" ? "חיפוש" : "Search") : copy.search],
        ["applications", BriefcaseBusiness, copy.applications],
        ["networking", Users2, copy.networking],
                ] as [AppView, typeof House, string][]).filter(([view]) => !fiveNav || view !== "networking").map(([view, Icon, label]) => <button aria-current={(isLanding ? view === "home" : activeView === view) ? "page" : undefined} className={`${view === "applications" ? "calm-mobile-applications" : ""} ${(isLanding ? view === "home" : activeView === view) ? "calm-mobile-tab-active" : ""}`} key={view} onClick={() => openMobileView(view)} type="button"><Icon className="h-5 w-5" /><span>{label}</span></button>)}
      {fiveNav ? <button type="button" data-nav-alerts onClick={openAlerts}><Bell className="h-5 w-5" aria-hidden="true" /><span>{language === "he" ? "התראות" : "Alerts"}</span></button> : <button aria-current={!isLanding && !showMobileMore && activeView === "more" && insightPanel === "analytics" ? "page" : undefined} className={!isLanding && !showMobileMore && activeView === "more" && insightPanel === "analytics" ? "calm-mobile-tab-active" : ""} data-insights-tab onClick={openInsights} type="button"><BarChart3 className="h-5 w-5" /><span>{language === "he" ? "תובנות" : "Insights"}</span></button>}
      <button aria-expanded={showMobileMore} className={showMobileMore || (!isLanding && (activeView === "tools" || (activeView === "more" && insightPanel !== "analytics"))) ? "calm-mobile-tab-active" : ""} onClick={() => { try { if (fiveNav) sessionStorage.setItem("carvio.qa-nav", "five"); else sessionStorage.removeItem("carvio.qa-nav"); } catch { /* optional */ } setShowMobileMore((current) => !current); }} type="button"><Menu className="h-5 w-5" /><span>{language === "he" ? "עוד" : "More"}</span></button>

    </nav>
    {showMobileMore && <div className="mobile-more-menu"><button onClick={() => { if (isLanding) enterWorkspace(); setShowMobileMore(false); setShowQuickAdd(true); }} type="button"><Plus className="h-5 w-5" /><span><strong>{language === "he" ? "הוספה מהירה" : "Quick add"}</strong></span></button><button onClick={() => { if (isLanding) enterWorkspace(); setShowMobileMore(false); setShowCommandBar(true); }} type="button"><Search className="h-5 w-5" /><span><strong>{language === "he" ? "חיפוש או מעבר מהיר" : "Search or jump"}</strong><small>{language === "he" ? "חיפוש בכל סביבת העבודה" : "Search across your workspace"}</small></span></button><button onClick={() => openMobileView("tools")} type="button"><Wrench className="h-5 w-5" /><span><strong>{copy.tools}</strong><small>{language === "he" ? "הודעות, פוסטים וקורות חיים" : "Messages, posts and CV"}</small></span></button>{fiveNav && <button onClick={() => { setShowMobileMore(false); openMobileView("networking"); }} type="button"><Users2 className="h-5 w-5" aria-hidden="true" /><span><strong>{copy.networking}</strong></span></button>}<button onClick={fiveNav ? openInsights : () => openMobileView("more")} type="button"><BarChart3 className="h-5 w-5" /><span><strong>{copy.insights}</strong><small>{language === "he" ? "תובנות והפעולה הבאה" : "Insights and next actions"}</small></span></button>{!demoMode && <button onClick={() => { if (isLanding) enterWorkspace(); openCloudAccount("mobile_more"); }} type="button"><Cloud className="h-5 w-5" /><span><strong>{language === "he" ? "חשבון וסנכרון בענן" : "Account and cloud sync"}</strong><small>{cloudAccountStatus.email ? (language === "he" ? `מחוברים: ${cloudAccountStatus.email}` : `Signed in: ${cloudAccountStatus.email}`) : (language === "he" ? "כניסה במייל וגיבוי בין מכשירים" : "Email sign-in and cross-device backup")}</small></span></button>}<button onClick={() => { if (isLanding) enterWorkspace(); navigateToSection("preferences"); }} type="button"><Settings className="h-5 w-5" /><span><strong>{language === "he" ? "הגדרות וגיבוי" : "Settings and backup"}</strong><small>{language === "he" ? "שפה, תצוגה והמידע שלכם" : "Language, appearance and your data"}</small></span></button></div>}

    </>
  );
}

export function LanguageSwitcher({ workspace, publicLanding = false }: WorkspaceProps<"language" | "setLanguage"> & { publicLanding?: boolean }) {
  const { language, setLanguage } = workspace;
  return (
    <button
      aria-label={publicLanding ? (language === "en" ? "עברית" : "English") : language === "en" ? "Switch language to Hebrew" : "החלפת שפה לאנגלית"}
      className="carvio-language-switch"
      onClick={() => setLanguage(language === "en" ? "he" : "en")}
      type="button"
    >
      <Languages aria-hidden="true" className={publicLanding ? "h-3.5 w-3.5" : "h-4 w-4"} />
      <span aria-hidden={publicLanding && language === "en" || undefined} data-current={language === "en"} lang="en">English</span>
      <span aria-hidden={publicLanding && language === "he" || undefined} data-current={language === "he"} lang="he">עברית</span>
    </button>
  );
}
