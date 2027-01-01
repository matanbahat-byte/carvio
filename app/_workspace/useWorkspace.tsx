import { workspaceSearchTransport } from "@/lib/workspace-search-transport";
import { browserAllowsAdvancedSearch } from "@/lib/search-analytics-transport";
import { homeNextSteps } from "@/lib/home-next-steps";
import { CV_INDEXED_JOB_ID, CV_JOB_ENTRY_KEY, readCvJobEntry, type CvJobEntry } from "@/lib/cv-job-entry";
import type { Availability, VerifiedJobDetails } from "@/lib/job-availability";
import { validApplicationLinks } from "@/lib/backup-links";
import { networkingOutreachAction } from "@/lib/networking-outreach";
import { linkedOutreachContact } from "@/lib/contact-links";
import { messageProvenance, type MessageProvenance } from "@/lib/message-provenance";
import { matchCvLines } from "@/lib/cv-grounding";
import { savedCareerMessageFields } from "@/lib/career-message-context";
import { interviewSuggestions, appendInterviewSuggestion, initialInterviewPreparation } from "@/lib/interview-preparation";
import { buildInterviewQuickBrief, type InterviewKind } from "@/lib/interview-quick-brief";
import { relinkEvidence, evidenceForRequirements, firstApplicationEvidence } from "@/lib/evidence-links";
import { messageFollowUpTarget, followUpDate, captureReviewAction, captureStageChange } from "@/lib/message-follow-up";
import { rankNextActions, recommendationKey, staleReviewAge, type NextBestAction } from "@/lib/recommendations";
import { applyReadiness, type ApplyReadinessTarget } from "@/lib/apply-readiness";
import { firstJobDecisionComplete, nextActionDueTomorrow } from "@/lib/activation";
import { completionLoopOptions } from "@/lib/completion-loop";
import { localProductMetrics, goalMetrics, isCompatibleRecord, messageSubject, generateOutreachMessage, normalizeUsageIntent, goalAction, hasPersonalAnchor, linkContactIds, privateEventProperties, type ProductEventName, type MessageProfile } from "@/lib/decision-support";
import { applicationContextTool } from "@/lib/application-context-tool";
import { readCvDraft, writeCvDraft, replaceCvDraft, emptyCvDraft, type CvDraft } from "@/lib/cv-draft";
import { cleanResumeDraft } from "@/lib/resume-review";
import { readPublicSearchHandoff, changeSearchRole, emptySearchProfile, sanitizeSearchProfile, normalizedSearchProfile, migrateSearchProfile, nextSearchDateWindow, skillSuggestionsForRole, localizedSearchFilter, companyJobSearchRoute, jobSearchSources, searchProfileChanged, broadenSearchProfile, patchSearchProfile, captureJobLink, jobLinkIdentity, savedJobListingUrl, type SearchProfile, type SearchOutcome } from "@/lib/job-search";
import { agendaEntries, scheduledTimestamp } from "@/lib/schedule";
import { meaningfulMomentum } from "@/lib/ux-context";
import { clearLocalWorkspaceData } from "@/lib/local-data";
import { emitProductEvent, isReturningVisit, localDateKey } from "@/lib/product-analytics";
import { cleanJobDescription } from "@/lib/job-description";
import { hasSavedJobText, withFetchedJobDescription } from "@/lib/saved-job-description";
import { extractJobRequirements, splitRequirementText, uniqueRequirements, requirementCategory } from "@/lib/job-requirements";
import { ChangeEvent, FormEvent, useCallback, useEffect, useEffectEvent, useMemo, useRef, useState } from "react";
import { AUTH_RETURN_KEY, parseAuthReturn } from "@/lib/auth-return";
import { type CloudAccountStatus, type CloudWorkspacePayload } from "@/components/cloud-account";

import { ACTION_EVENTS_KEY, APPLICATIONS_KEY, ActionEvent, AppView, Application, ApplicationDraft, ApplicationMeetingFilter, ApplicationSort, ApplicationStatus, ApplicationViewMode, CHECKIN_KEY, CONTACTS_KEY, CareerTool, ColorTheme, Contact, ContactDraft, ContactMeetingFilter, ContactSort, DailyMood, FEEDBACK_KEY, Feedback, InterviewPreparation, JobInboxItem, LANDING_KEY, LANGUAGE_KEY, Language, MessageContext, PILOT_FEEDBACK_EMAIL, PROFILE_KEY, PostProfile, ProcessStage, QuickUpdateDraft, RECOVERY_KEY, RESUMES_KEY, ReadinessTarget, RecoveryEntry, RecoveryNeed, RequirementEvidence, ResumeFile, SEARCH_PROFILE_KEY, SEARCH_TASKS_KEY, SearchTask, SocialPlatform, THEME_EXPLICIT_KEY, THEME_KEY, TrafficLight, UserProfile, WORKSPACE_LAST_VISIT_KEY, applicationStatuses, daysPast, demoApplications, demoContacts, demoProfile, demoResume, displayApplicationAction, emptyApplication, emptyContact, emptyMessageProfile, emptyPostProfile, emptyUserProfile, extractResumeText, formatDate, generateSocialPost, isActiveApplicationStatus, isClosedApplicationStatus, isPast, isSubmittedApplicationStatus, jobReadinessChecklist, landingVisibleForUrl, makeId, negotiationStatusLabel, negotiationTopicLabel, normalizeApplication, normalizeContact, offerDecisionLabel, offerReadiness, parseSalaryExpectation, pilotQuestions, priorities, readStored, relativeDemoApplications, syncRequirementEvidence, trafficLightMeta, uiCopy, workspaceStorage } from "./WorkspaceModel";

export function useWorkspace() {
  const [demoMode, setDemoMode] = useState(false);
  const [searchTasks, setSearchTasks] = useState<SearchTask[]>([]);
  const [showSearchTaskModal, setShowSearchTaskModal] = useState(false);
  const [searchTaskDraft, setSearchTaskDraft] = useState({ role: "", location: "", action: "", due: "" });
  const [hydrated, setHydrated] = useState(false);
  const [showLanding, setShowLanding] = useState(false);
  const [landingIntent, setLandingIntent] = useState<"search" | "track">("search");
  const [applications, setApplications] = useState<Application[]>([]);
  const [contacts, setContacts] = useState<Contact[]>([]);
  const [applicationDraft, setApplicationDraft] = useState<ApplicationDraft>(emptyApplication);
  const [contactDraft, setContactDraft] = useState<ContactDraft>(emptyContact);
  const [editingApplicationId, setEditingApplicationId] = useState<string | null>(null);
  const [editingContactId, setEditingContactId] = useState<string | null>(null);
  const [showApplicationModal, setShowApplicationModal] = useState(false);
  const [applicationValidationAttempted, setApplicationValidationAttempted] = useState(false);
  const [quickUpdateId, setQuickUpdateId] = useState<string | null>(null);
  const [quickUpdateDraft, setQuickUpdateDraft] = useState<QuickUpdateDraft | null>(null);
  const [timelineDraft, setTimelineDraft] = useState({ name: "Recruiter screen", dateTime: "", trafficLight: "none" as TrafficLight, note: "", nextTask: "" });
  const [showContactModal, setShowContactModal] = useState(false);
  const [showFeedbackModal, setShowFeedbackModal] = useState(false);
  const [feedbackError, setFeedbackError] = useState("");
  const [resumes, setResumes] = useState<ResumeFile[]>([]);
  const [selectedResumeId, setSelectedResumeId] = useState<string | null>(null);
  const [resumeText, setResumeText] = useState("");
  const [rewriteState, setRewriteState] = useState<CvDraft>(emptyCvDraft);
  const rewriteDraft = rewriteState.current;
  const [rewriteReady, setRewriteReady] = useState(false);
  const [rewriteStorageError, setRewriteStorageError] = useState(false);
  const [interviewPrepDraft, setInterviewPrepDraft] = useState("");
  const [interviewPrepApplicationId, setInterviewPrepApplicationId] = useState<string | null>(null);
  // Where the preparation was opened from: closing returns there (Tools/home stay put; an application workspace reopens).
  const [interviewPrepFromWorkspace, setInterviewPrepFromWorkspace] = useState(false);
  const [interviewPreparationDraft, setInterviewPreparationDraft] = useState<InterviewPreparation>(emptyApplication.interviewPreparation);
  const [offerDecisionDraft, setOfferDecisionDraft] = useState("");
  const [offerDecisionApplicationId, setOfferDecisionApplicationId] = useState("");
  const [searchProfile, setSearchProfile] = useState<SearchProfile>(emptySearchProfile);
  const [submittedSearchProfile, setSubmittedSearchProfile] = useState<SearchProfile | null>(null);
  const [openedSearchSource, setOpenedSearchSource] = useState("");
  const [searchOutcome, setSearchOutcome] = useState<SearchOutcome>("unreviewed");
  const [lastCapturedApplicationId, setLastCapturedApplicationId] = useState<string | null>(null);
  const [showSearchResults, setShowSearchResults] = useState(false);
  const [showAdvancedSearch, setShowAdvancedSearch] = useState(false);
  const [messageProfile, setMessageProfile] = useState<MessageProfile>(emptyMessageProfile);
  const [messageContext, setMessageContext] = useState<MessageContext | null>(null);
  const [generatedMessage, setGeneratedMessage] = useState("");
  const [outreachAi, setOutreachAi] = useState<{ status: "idle" | "busy" | "error"; error?: string; suggestion?: { subject: string; body: string; mode: "polish" | "shorter" } }>({ status: "idle" });
  const [draftProvenance, setDraftProvenance] = useState<MessageProvenance | null>(null);
  const [draftManuallyEdited, setDraftManuallyEdited] = useState(false);
  const [messageSubjectDraft, setMessageSubjectDraft] = useState("");
  const [showEmailHandoff, setShowEmailHandoff] = useState(false);
  const [pendingFollowUp, setPendingFollowUp] = useState<{ target: { kind: "contact" | "application"; id: string }; action: string; due: string; existing: string; existingDue: string; label: string } | null>(null);
  const [nextActionLoop, setNextActionLoop] = useState<{ applicationId: string; completedAction: string; nextAction: string; due: string } | null>(null);
  const [postProfile, setPostProfile] = useState<PostProfile>(emptyPostProfile);
  const [generatedPost, setGeneratedPost] = useState("");
  const [recoveryEntries, setRecoveryEntries] = useState<RecoveryEntry[]>([]);
  const [recoveryApplication, setRecoveryApplication] = useState<Application | null>(null);
  const [recoveryNeed, setRecoveryNeed] = useState<RecoveryNeed>("I need a moment");
  const [notice, setNotice] = useState("");
  const [offerClosureUndo, setOfferClosureUndo] = useState<Application | null>(null);
  const [theme, setTheme] = useState<ColorTheme>("light");
  const [showAppearance, setShowAppearance] = useState(false);
  const [showBackToTop, setShowBackToTop] = useState(false);
  const [language, setLanguage] = useState<Language>("en");
  const [resumeProcessing, setResumeProcessing] = useState(false);
  const [contactNameError, setContactNameError] = useState("");
  const [expandedTools, setExpandedTools] = useState({ studio: false, social: false, cv: false, interview: false, offer: false, search: true, analytics: true });
  const [userProfile, setUserProfile] = useState<UserProfile>(emptyUserProfile);
  const [showTrustCenter, setShowTrustCenter] = useState(false);
  const [showDeleteLocalConfirm, setShowDeleteLocalConfirm] = useState(false);
  const [returningVisit, setReturningVisit] = useState(false);
  const [dailyMood, setDailyMood] = useState<DailyMood>("");
  const [activeView, setActiveView] = useState<AppView>("home");
  const [showQuickAdd, setShowQuickAdd] = useState(false);
  const [showApplicationDetails, setShowApplicationDetails] = useState(false);
  const [showContactDetails, setShowContactDetails] = useState(false);
  const [applicationQuery, setApplicationQuery] = useState("");
  const [applicationStageFilter, setApplicationStageFilter] = useState<"all" | ApplicationStatus>("all");
  const [applicationMeetingFilter, setApplicationMeetingFilter] = useState<ApplicationMeetingFilter>("all");
  const [applicationSort, setApplicationSort] = useState<ApplicationSort>("meeting-soonest");
  const [contactQuery, setContactQuery] = useState("");
  const [contactHealthFilter, setContactHealthFilter] = useState<"all" | TrafficLight>("all");
  const [contactMeetingFilter, setContactMeetingFilter] = useState<ContactMeetingFilter>("all");
  const [contactSort, setContactSort] = useState<ContactSort>("next-action");
  const [expandedContactId, setExpandedContactId] = useState<string | null>(null);
  const [showMobileMore, setShowMobileMore] = useState(false);
  const [cloudAccountStatus, setCloudAccountStatus] = useState<CloudAccountStatus>({
    configured: false,
    email: "",
    syncState: "idle",
    remoteExists: null,
    autoSync: false,
  });
  const [showApplicationFilters, setShowApplicationFilters] = useState(false);
  const [showContactFilters, setShowContactFilters] = useState(false);
  const [searchStep, setSearchStep] = useState<1 | 2 | 3>(1);
  const [mobileInsightCategory, setMobileInsightCategory] = useState<"pipeline" | "activity" | "networking">("pipeline");
  const [insightPanel, setInsightPanel] = useState<"analytics" | "reset" | "preferences" | "feedback">("analytics");
  const [applicationViewMode, setApplicationViewMode] = useState<ApplicationViewMode>("table");
  const [applicationScope, setApplicationScope] = useState<"active" | "closed">("active");
  const [showApplicationHistory, setShowApplicationHistory] = useState(false);
  const [showSmartCapture, setShowSmartCapture] = useState(false);
  const [showGoalTarget, setShowGoalTarget] = useState(false);
  const [cvEvidenceApplicationId, setCvEvidenceApplicationId] = useState("");
  const [smartCaptureStep, setSmartCaptureStep] = useState<"quick" | "link" | "review" | "success">("link");
  const [firstSaveInviteId,setFirstSaveInviteId]=useState<string|null>(null);
  const [saveInviteCount,setSaveInviteCount]=useState(1);
  const secondSaveNudgeDue=(count:number)=>{if(count!==1)return false;try{return localStorage.getItem("carvio.second-save-nudge.v1")!=="1";}catch{return false;}};
  const [smartCaptureSavedId, setSmartCaptureSavedId] = useState<string | null>(null);
  const [smartCaptureUrl, setSmartCaptureUrl] = useState("");
  const [smartCaptureText, setSmartCaptureText] = useState("");
  const [smartCaptureError, setSmartCaptureError] = useState("");
  const captureEditedFields = useRef(new Set<keyof VerifiedJobDetails>());
  const applyVerifiedCaptureDetails = useCallback((url: string, details: VerifiedJobDetails) => {
    setApplicationDraft(current => {
      if (current.jobUrl !== url) return current;
      const edited = captureEditedFields.current;
      const requirements = extractJobRequirements(current.jobDescription.trim() || details.jobDescription || "");
      return {
        ...current,
        role: edited.has("role") ? current.role : details.role || current.role,
        company: edited.has("company") ? current.company : details.company || current.company,
        location: edited.has("location") ? current.location : details.location || current.location,
        jobDescription: current.jobDescription.trim() ? current.jobDescription : details.jobDescription || current.jobDescription,
        requirements: current.requirements || requirements.join("\n"),
        requirementEvidence: current.requirementEvidence.length ? current.requirementEvidence : requirements.map(requirement => ({ requirement, evidence: "", category: requirementCategory(requirement) })),
      };
    });
  }, []);

  const [workspaceApplicationId, setWorkspaceApplicationId] = useState<string | null>(null);
  const [showCommandBar, setShowCommandBar] = useState(false);
  const [commandQuery, setCommandQuery] = useState("");
  const [hiddenJobIds, setHiddenJobIds] = useState<string[]>([]);
  const [activeCalendarMenu, setActiveCalendarMenu] = useState<string | null>(null);
  const [showTodayOverflow, setShowTodayOverflow] = useState(false);
  const [showTodayExplanation, setShowTodayExplanation] = useState(false);
  const [showStaleReview, setShowStaleReview] = useState(false);
  const [focusExplanationId, setFocusExplanationId] = useState<string | null>(null);
  const [actionEvents, setActionEvents] = useState<ActionEvent[]>([]);
  const publicHandoffRef = useRef<ReturnType<typeof readPublicSearchHandoff>>(null);
  const productSessionRef = useRef("");
  const lastProductEventRef = useRef<{ name: ProductEventName; targetId: string } | null>(null);
  const returnCardTrackedRef = useRef(false);
  const messageDraftRef = useRef<HTMLTextAreaElement | null>(null);
  const applicationMessageDrafts = useRef(new Map<string, { profile: MessageProfile; context: MessageContext; body: string; subject: string; provenance: MessageProvenance | null; edited: boolean }>());
  const todayOverflowRef = useRef<HTMLDivElement | null>(null);

  useEffect(()=>{
    if(!hydrated||!cloudAccountStatus.email||demoMode)return;
    const timer = window.setTimeout(() => {
      try{const pending=parseAuthReturn(localStorage.getItem(AUTH_RETURN_KEY));if(!pending)return;
        if(applications.some(app=>app.id===pending.applicationId)){setLanguage(pending.language);setActiveView("applications");setWorkspaceApplicationId(pending.applicationId);setShowSmartCapture(false);setFirstSaveInviteId(null);localStorage.removeItem(AUTH_RETURN_KEY);}
      }catch{/* Storage failure must not block an existing session. */}
    }, 0);
    return () => window.clearTimeout(timer);
  },[hydrated,cloudAccountStatus.email,applications,demoMode]);

  const openCloudAccount = useCallback((entryPoint: "mobile_more" | "settings") => {
    setShowMobileMore(false);
    window.dispatchEvent(new CustomEvent("carvio:open-cloud-account", { detail: { entryPoint } }));
  }, []);

  useEffect(() => {
    if (!activeCalendarMenu) return;
    const closeCalendarMenu = (event: KeyboardEvent) => {
      if (event.key === "Escape") setActiveCalendarMenu(null);
    };
    document.addEventListener("keydown", closeCalendarMenu);
    return () => document.removeEventListener("keydown", closeCalendarMenu);
  }, [activeCalendarMenu]);

  useEffect(() => {
    if (!showTodayOverflow) return;
    const closeTodayOverflow = (event: MouseEvent | KeyboardEvent) => {
      if (event instanceof KeyboardEvent && event.key === "Escape") {
        setShowTodayOverflow(false);
        return;
      }
      if (event instanceof MouseEvent && todayOverflowRef.current && !todayOverflowRef.current.contains(event.target as Node)) setShowTodayOverflow(false);
    };
    document.addEventListener("mousedown", closeTodayOverflow);
    document.addEventListener("keydown", closeTodayOverflow);
    return () => {
      document.removeEventListener("mousedown", closeTodayOverflow);
      document.removeEventListener("keydown", closeTodayOverflow);
    };
  }, [showTodayOverflow]);

  useEffect(() => {
    const timeout = window.setTimeout(() => {
      const isDemo = new URLSearchParams(window.location.search).get("demo") === "1";
      setDemoMode(isDemo);
      setApplications(readStored<Partial<Application>[]>(APPLICATIONS_KEY, isDemo ? relativeDemoApplications() : []).map(normalizeApplication));
      setContacts(readStored<(Partial<Contact> & { companyRole?: string })[]>(CONTACTS_KEY, isDemo ? demoContacts.map((item) => ({ ...item, nextActionDue: "", eventDateTime: "", lastContactDate: "" })) : []).map(normalizeContact));
      const restoredResumes = readStored<ResumeFile[]>(RESUMES_KEY, isDemo ? [demoResume] : []);
      setResumes(restoredResumes);
      const cvStorage = isDemo ? window.sessionStorage : window.localStorage;
      let restoredId: string | null = null;
      try { restoredId = cvStorage.getItem("carvio.selected-resume.v1"); } catch { /* Optional selection must not block workspace hydration. */ }
      const restoredCv = restoredResumes.find(item => item.id === restoredId) || (restoredResumes.length === 1 ? restoredResumes[0] : undefined);
      if (restoredCv) {
        setSelectedResumeId(restoredCv.id);
        setResumeText(restoredCv.extractedText || "");
      }
      try {
        setRewriteState(readCvDraft(workspaceStorage()));
        setRewriteReady(true);
      } catch { setRewriteStorageError(true); }
      const restoredSearch = migrateSearchProfile(readStored<Partial<SearchProfile>>(SEARCH_PROFILE_KEY, emptySearchProfile));
      const incoming = new URLSearchParams(window.location.search);
      const handoff = readPublicSearchHandoff(incoming);
      publicHandoffRef.current = handoff;
      setSearchProfile(handoff?.profile || restoredSearch);
      if (incoming.get("view") === "insights") { setActiveView("more"); setInsightPanel("analytics"); }
      if (handoff) {
        setActiveView("search");
        for (const key of ["findRole", "findCountry", "findCity", "findLang", "findSearchedAt"]) incoming.delete(key);
        window.history.replaceState(window.history.state, "", `${window.location.pathname}?${incoming}${window.location.hash}`);
      }
      setRecoveryEntries(readStored<RecoveryEntry[]>(RECOVERY_KEY, []));
      const sessionKey = `carvio.product-session.${isDemo ? "demo" : "workspace"}`;
      const sessionId = window.sessionStorage.getItem(sessionKey) || makeId("session");
      window.sessionStorage.setItem(sessionKey, sessionId);
      productSessionRef.current = sessionId;
      const priorEvents = readStored<ActionEvent[]>(ACTION_EVENTS_KEY, []);
      setActionEvents(priorEvents.some(event => event.name === "session_started" && event.properties.sessionId === sessionId) ? priorEvents : [...priorEvents.slice(-499), { id: makeId("event"), name: "session_started", targetId: "workspace", occurredAt: new Date().toISOString(), properties: { sessionId } }]);
      setSearchTasks(readStored<SearchTask[]>(SEARCH_TASKS_KEY, []));
      // Each visit starts in the current light palette; legacy device settings cannot override it.
      setTheme("light");
      workspaceStorage().setItem(THEME_KEY, JSON.stringify("light"));
      workspaceStorage().setItem(THEME_EXPLICIT_KEY, JSON.stringify(false));
      setLanguage(handoff?.language || (() => { const q = new URLSearchParams(window.location.search).get("lang"); if (q === "he" || q === "en") return q as Language; let tz = ""; try { tz = Intl.DateTimeFormat().resolvedOptions().timeZone || ""; } catch { /* keep empty */ } return readStored<Language>(LANGUAGE_KEY, /^(he|iw)\b/i.test(navigator.language || "") || /(^|-)IL$/i.test(navigator.language || "") || tz === "Asia/Jerusalem" || tz === "Asia/Tel_Aviv" ? "he" : "en"); })());
      const savedProfile = { ...emptyUserProfile, ...readStored<Partial<UserProfile>>(PROFILE_KEY, new URLSearchParams(window.location.search).get("demo") === "1" ? { ...emptyUserProfile, ...demoProfile } : emptyUserProfile) };
      setUserProfile({ ...savedProfile, usageIntent: normalizeUsageIntent(savedProfile.usageIntent) });
      const checkIn = readStored<{ date: string; mood: DailyMood }>(CHECKIN_KEY, { date: "", mood: "" });
      setDailyMood(checkIn.date === new Date().toISOString().slice(0, 10) ? checkIn.mood : "");
      const today = localDateKey();
      const lastVisit = window.localStorage.getItem(WORKSPACE_LAST_VISIT_KEY);
      setReturningVisit(isReturningVisit(lastVisit, today));
      window.localStorage.setItem(WORKSPACE_LAST_VISIT_KEY, today);
      workspaceStorage().removeItem(LANDING_KEY);
      setShowLanding(landingVisibleForUrl(window.location.search));
      setLandingIntent(new URLSearchParams(window.location.search).get("start") === "track" ? "track" : "search");
      const captureRecovery = readStored<{draft: ApplicationDraft; url:string; text:string; step:"quick"|"link"|"review"|"success"; savedId:string|null; edited:(keyof VerifiedJobDetails)[]} | null>("carvio.capture-review.v1", null);
      if (captureRecovery && typeof captureRecovery.url === "string" && captureRecovery.draft && ["quick","link","review","success"].includes(captureRecovery.step)) {
        setApplicationDraft(captureRecovery.draft);
        setSmartCaptureUrl(captureRecovery.url);
        setSmartCaptureText(captureRecovery.text || "");
        setSmartCaptureStep(captureRecovery.step);
        setSmartCaptureSavedId(captureRecovery.savedId);
        captureEditedFields.current = new Set(captureRecovery.edited || []);
        setShowSmartCapture(true);
      }
      setHydrated(true);
    }, 0);
    return () => window.clearTimeout(timeout);
  }, []);

  useEffect(() => {
    const syncRoute = () => {
      setShowLanding(landingVisibleForUrl(window.location.search));
      setShowAppearance(false);
      setShowMobileMore(false);
      setActiveCalendarMenu(null);
      window.scrollTo({ top: 0 });
    };
    window.addEventListener("popstate", syncRoute);
    return () => window.removeEventListener("popstate", syncRoute);
  }, []);

  useEffect(() => {
    if (hydrated) workspaceStorage().setItem(APPLICATIONS_KEY, JSON.stringify(applications));
  }, [applications, hydrated]);

  useEffect(() => {
    if (hydrated) workspaceStorage().setItem(CONTACTS_KEY, JSON.stringify(contacts));
  }, [contacts, hydrated]);

  useEffect(() => {
    if (hydrated) workspaceStorage().setItem(SEARCH_TASKS_KEY, JSON.stringify(searchTasks));
  }, [searchTasks, hydrated]);

  useEffect(() => {
    if (hydrated) workspaceStorage().setItem(RESUMES_KEY, JSON.stringify(resumes));
  }, [resumes, hydrated]);

  useEffect(() => {
    if (!hydrated) return;
    try {
      if (selectedResumeId && resumes.some(item => item.id === selectedResumeId)) workspaceStorage().setItem("carvio.selected-resume.v1", selectedResumeId);
      else workspaceStorage().removeItem("carvio.selected-resume.v1");
    } catch { /* Selection persistence is optional; saved CVs remain intact. */ }
  }, [selectedResumeId, resumes, hydrated]);

  useEffect(() => {
    if (hydrated) workspaceStorage().setItem(SEARCH_PROFILE_KEY, JSON.stringify(searchProfile));
  }, [searchProfile, hydrated]);

  useEffect(() => {
    if (hydrated) workspaceStorage().setItem(RECOVERY_KEY, JSON.stringify(recoveryEntries));
  }, [recoveryEntries, hydrated]);

  useEffect(() => {
    if (hydrated) workspaceStorage().setItem(ACTION_EVENTS_KEY, JSON.stringify(actionEvents.slice(-500)));
  }, [actionEvents, hydrated]);

  useEffect(() => {
    if (!hydrated) return;
    workspaceStorage().setItem(THEME_KEY, JSON.stringify(theme));
    const isLight = theme === "light";
    const background = isLight ? "#ffffff" : "#08261f";
    document.documentElement.style.colorScheme = isLight ? "only light" : "dark";
    document.documentElement.style.setProperty("background", background, "important");
    document.documentElement.style.setProperty("background-color", background, "important");
    document.body.style.setProperty("background", background, "important");
    document.body.style.setProperty("background-color", background, "important");
    document.documentElement.classList.toggle("carvio-force-light", isLight);
    document.body.classList.toggle("carvio-force-light", isLight);
    document.documentElement.dataset.carvioTheme = theme;
    document.body.dataset.carvioTheme = theme;
    let colorScheme = document.querySelector<HTMLMetaElement>('meta[name="color-scheme"]');
    if (!colorScheme) {
      colorScheme = document.createElement("meta");
      colorScheme.name = "color-scheme";
      document.head.appendChild(colorScheme);
    }
    colorScheme.content = isLight ? "only light" : "dark light";
    let themeColor = document.querySelector<HTMLMetaElement>('meta[name="theme-color"]');
    if (!themeColor) {
      themeColor = document.createElement("meta");
      themeColor.name = "theme-color";
      document.head.appendChild(themeColor);
    }
    themeColor.content = background;
  }, [theme, hydrated]);

  useEffect(() => {
    const onScroll = () => setShowBackToTop(window.scrollY > 420);
    onScroll();
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => window.removeEventListener("scroll", onScroll);
  }, []);

  useEffect(() => {
    if (!hydrated) return;
    workspaceStorage().setItem(LANGUAGE_KEY, JSON.stringify(language));
    document.documentElement.lang = language;
    document.documentElement.dir = language === "he" ? "rtl" : "ltr";
  }, [language, hydrated]);

  useEffect(() => {
    if (hydrated) workspaceStorage().setItem(PROFILE_KEY, JSON.stringify(userProfile));
  }, [userProfile, hydrated]);

  useEffect(() => {
    if (!hydrated || showLanding) return;
    emitProductEvent("screen_viewed", { screen: activeView });
  }, [activeView, hydrated, showLanding]);

  useEffect(() => {
    if (!hydrated || !returningVisit || returnCardTrackedRef.current || (!applications.length && !contacts.length)) return;
    returnCardTrackedRef.current = true;
    emitProductEvent("return_card_viewed", { screen: "home" });
  }, [applications.length, contacts.length, hydrated, returningVisit]);

  useEffect(() => {
    if (hydrated && dailyMood) workspaceStorage().setItem(CHECKIN_KEY, JSON.stringify({ date: new Date().toISOString().slice(0, 10), mood: dailyMood }));
  }, [dailyMood, hydrated]);

  useEffect(() => {
    if (!notice) return;
    const timeout = window.setTimeout(() => { setNotice(""); setOfferClosureUndo(null); }, offerClosureUndo ? 9000 : 3500);
    return () => window.clearTimeout(timeout);
  }, [notice, offerClosureUndo]);

  useEffect(() => {
    const editor = messageDraftRef.current;
    if (!editor || !generatedMessage) return;
    const minimum = window.innerWidth < 768 ? 340 : 460;
    const maximum = window.innerWidth < 768 ? 620 : 760;
    editor.style.height = "auto";
    const nextHeight = Math.min(Math.max(editor.scrollHeight, minimum), maximum);
    editor.style.height = `${nextHeight}px`;
    editor.style.overflowY = editor.scrollHeight > maximum ? "auto" : "hidden";
  }, [generatedMessage, expandedTools.studio]);

  useEffect(() => {
    const onShortcut = (event: KeyboardEvent) => {
      const target = event.target as HTMLElement;
      if ((event.metaKey || event.ctrlKey) && event.key.toLowerCase() === "k") {
        event.preventDefault();
        setShowCommandBar(true);
        return;
      }
      if (event.metaKey || event.ctrlKey || event.altKey || target.matches("input, textarea, select") || showApplicationModal || showContactModal || showFeedbackModal || recoveryApplication) return;
      if (event.key.toLowerCase() === "a") openNewApplication();
      if (event.key.toLowerCase() === "c") openNewContact();
    };
    document.addEventListener("keydown", onShortcut);
    return () => document.removeEventListener("keydown", onShortcut);
  });

  const workspaceApplication = useMemo(
    () => applications.find((item) => item.id === workspaceApplicationId) || null,
    [applications, workspaceApplicationId],
  );
  const workspaceLinkedContacts = workspaceApplication ? contacts.filter(contact =>
    contact.linkedApplicationId === workspaceApplication.id || workspaceApplication.linkedContactIds?.includes(contact.id)
  ) : [];
  const workspaceLinkableContacts = workspaceApplication ? contacts.filter(contact => !workspaceLinkedContacts.includes(contact)) : [];
  const nextActionLoopApplication = nextActionLoop ? applications.find((item) => item.id === nextActionLoop.applicationId) || null : null;
  const nextActionLoopOptions = nextActionLoopApplication ? completionLoopOptions(nextActionLoopApplication.status, language) : [];
  const interviewPrepApplication = useMemo(
    () => applications.find((item) => item.id === interviewPrepApplicationId) || null,
    [applications, interviewPrepApplicationId],
  );
  const messageApplication = useMemo(
    () => applications.find((item) => item.id === messageContext?.applicationId) || null,
    [applications, messageContext?.applicationId],
  );
  const messageCoreFields = ([
    { key: "recipientName", source: "recipient", label: language === "he" ? "שם הנמען" : "Recipient name", placeholder: "Dana" },
    { key: "company", source: "company", label: language === "he" ? "חברה" : "Company", placeholder: language === "he" ? "שם החברה" : "Company name" },
    { key: "role", source: "role", label: language === "he" ? "תפקיד היעד" : "Target role", placeholder: language === "he" ? "שם התפקיד" : "Role title" },
    { key: "senderName", source: "sender", label: language === "he" ? "השם שלך" : "Your name", placeholder: language === "he" ? "השם שלך" : "Your name" },
    { key: "value", source: "value", label: language === "he" ? "הערך המקצועי הרלוונטי ביותר" : "Your strongest relevant value", placeholder: language === "he" ? "לדוגמה: הובלת משאבי אנוש גלובלית" : "e.g. global HR leadership" },
  ] as const).filter(field => !messageProfile.standaloneContact || (field.key !== "company" && field.key !== "role"));
  const messageFieldIsPrefilled = (source: string) => Boolean(messageContext?.loadedFields.some(field => source === "value" ? field === "evidence" || field === "career summary" : field === source));
  const workspaceTool = workspaceApplication ? applicationContextTool(workspaceApplication) : null;
  const workspaceReadiness = workspaceApplication ? jobReadinessChecklist(workspaceApplication, language) : null;
  const workspaceApplyReadiness = workspaceApplication && workspaceApplication.status === "Considering" ? applyReadiness(workspaceApplication, language) : null;
  const workspaceEvidence = workspaceApplication ? evidenceForRequirements(workspaceApplication.requirementEvidence, workspaceApplication.evidenceItems || [], workspaceApplication.id) : [];
  const workspaceOfferReadiness = workspaceApplication?.status === "Offer" ? offerReadiness(workspaceApplication, language) : null;
  const workspaceNegotiation = workspaceApplication && (workspaceApplication.offerDetails.decisionOutcome !== "Undecided" || workspaceApplication.status === "Offer") ? {
    active: workspaceApplication.offerDetails.negotiationTopics.filter((item) => item.status === "In discussion").length,
    resolved: workspaceApplication.offerDetails.negotiationTopics.filter((item) => item.status === "Agreed" || item.status === "Declined").length,
    tracked: workspaceApplication.offerDetails.negotiationTopics.filter((item) => item.status !== "Not discussed" || item.target.trim() || item.outcome.trim()).length,
  } : null;

  const actionApplication = useMemo(() => {
    const now = Date.now();
    const score = (item: Application) => {
      const eventAt = item.eventDateTime ? new Date(item.eventDateTime).getTime() : 0;
      const dueAt = item.nextStepDue ? new Date(/^\d{4}-\d{2}-\d{2}$/.test(item.nextStepDue) ? `${item.nextStepDue}T23:59:59` : item.nextStepDue).getTime() : 0;
      const activityAt = item.lastActivityAt || item.appliedDate;
      const staleDays = activityAt ? Math.max(0, (now - new Date(activityAt).getTime()) / 86400000) : 0;
      const hasContact = Boolean(item.contactName || item.linkedContactIds?.length || contacts.some((contact) => contact.linkedApplicationId === item.id || contact.company.trim().toLowerCase() === item.company.trim().toLowerCase()));
      if (isClosedApplicationStatus(item.status)) return item.status === "Rejected" ? 30 : 5;
      if (eventAt >= now && eventAt - now <= 72 * 60 * 60 * 1000) return 140 - ((eventAt - now) / 3600000);
      if (dueAt && dueAt < now) return 125 + Math.min(20, (now - dueAt) / 86400000);
      if (item.status === "Follow-up due") return 120;
      if (item.trafficLight === "yellow" && staleDays >= 10) return 95 + Math.min(15, staleDays / 2);
      if (item.priority === "High" && !hasContact && !["Accepted", "Rejected", "Withdrawn"].includes(item.status)) return 85;
      if (!item.nextStep.trim() && !["Accepted", "Rejected", "Withdrawn"].includes(item.status)) return 75;
      return 50;
    };
    return [...applications].sort((a, b) => score(b) - score(a))[0];
  }, [applications, contacts]);

  const searchProgress = useMemo(() => {
    const activeOpportunities = applications.filter((item) => isActiveApplicationStatus(item.status)).length;
    const conversations = contacts.filter((item) => item.lastContactDate || item.eventDateTime).length;
    const interviews = applications.filter((item) => item.status === "Interview" || item.status === "Offer" || item.processStages.some((stage) => /interview|ראיון|screen|portfolio|panel|שיחת סינון/i.test(stage.name))).length;
    const weekAgo = Date.now() - 7 * 24 * 60 * 60 * 1000;
    const meaningfulEntities = new Set<string>();
    applications.forEach((item) => {
      if (isSubmittedApplicationStatus(item.status) && item.appliedDate && !Number.isNaN(new Date(item.appliedDate).getTime()) && new Date(item.appliedDate).getTime() >= weekAgo) meaningfulEntities.add(`application-${item.id}`);
    });
    contacts.forEach((item) => {
      if (item.lastContactDate && !Number.isNaN(new Date(item.lastContactDate).getTime()) && new Date(item.lastContactDate).getTime() >= weekAgo) meaningfulEntities.add(`contact-${item.id}`);
    });
    actionEvents.forEach((event) => {
      if (Number.isNaN(new Date(event.occurredAt).getTime()) || new Date(event.occurredAt).getTime() < weekAgo) return;
      if (event.name === "application_created") {
        const application = applications.find((item) => item.id === event.targetId);
        if (application && isSubmittedApplicationStatus(application.status)) meaningfulEntities.add(`application-${event.targetId}`);
      }
      if (event.name === "application_action_completed") meaningfulEntities.add(`application-${event.targetId}`);
      if (event.name === "contact_created") meaningfulEntities.add(`contact-${event.targetId}`);
    });
    const meaningfulMoves = meaningfulEntities.size;
    const isEmpty = applications.length === 0 && contacts.length === 0;
    const statement = isEmpty
      ? (language === "he" ? "ההתקדמות תופיע כאן לאחר הוספת ההזדמנות או השיחה הראשונה." : "Progress will appear here after you add your first opportunity or conversation.")
      : meaningfulMoves > 0
        ? (language === "he" ? `${meaningfulMoves} ${meaningfulMoves === 1 ? "התקדמות משמעותית תועדה" : "התקדמויות משמעותיות תועדו"} השבוע` : `${meaningfulMoves} meaningful ${meaningfulMoves === 1 ? "move" : "moves"} recorded this week`)
        : interviews > 0
          ? (language === "he" ? `${interviews} תהליכים הגיעו לראיון לאורך החיפוש` : `${interviews} opportunities have reached interview during your search`)
          : activeOpportunities > 0
            ? (language === "he" ? `${activeOpportunities} ${activeOpportunities === 1 ? "הזדמנות פעילה מוכנה" : "הזדמנויות פעילות מוכנות"} לצעד הבא` : `${activeOpportunities} active ${activeOpportunities === 1 ? "opportunity is" : "opportunities are"} ready for a next move`)
            : (language === "he" ? "השיחות שתועדו ממשיכות לבנות את החיפוש." : "Your recorded conversations are continuing to build the search.");
    return { activeOpportunities, conversations, interviews, meaningfulMoves, isEmpty, statement };
  }, [actionEvents, applications, contacts, language]);

  const weeklyMomentum = useMemo(() => {
    const { total } = meaningfulMomentum(applications, contacts, actionEvents);
    const goal = Math.max(1, Number(userProfile.weeklyGoal) || 5);
    return { total, goal, progress: Math.min(100, (total / goal) * 100) };
  }, [actionEvents, applications, contacts, userProfile.weeklyGoal]);

  const homepageAction = useMemo(() => {
    if (!actionApplication) return { title: language === "he" ? "להוסיף את ההזדמנות הבאה" : "Add your next opportunity", support: language === "he" ? "הוסיפו מועמדות כדי ש־Carvio יוכל להציע את הצעד הבא המדויק ביותר." : "Add an application so Carvio can recommend the most useful next step.", urgency: "", target: "applications" };
    const application = actionApplication;
    const savedAction = application.nextStep.trim();
    const isPreparation = /^prep(?:are|aration)?\b/i.test(savedAction) || (application.status === "Interview" && !savedAction);
    const isFollowUp = /follow[ -]?up|check (?:for|in)|reconnect|send (?:a )?(?:note|message)/i.test(savedAction) || application.status === "Follow-up due";
    const eventName = application.eventType && !/^interview$/i.test(application.eventType) ? application.eventType.toLowerCase() : "interview";
    const title = isPreparation
      ? (language === "he" ? `להתכונן ל${eventName === "interview" ? "ראיון" : application.eventType} לתפקיד ${application.role} ב־${application.company}` : `Prepare for your ${application.role} ${eventName} at ${application.company}`)
      : isFollowUp
        ? (language === "he" ? `לשלוח הודעת המשך בנוגע לתפקיד ${application.role} ב־${application.company}` : `Send a follow-up for your ${application.role} application at ${application.company}`)
        : savedAction.length > 12
          ? `${savedAction}${language === "he" ? ` · ${application.company}` : ` — ${application.company}`}`
          : (language === "he" ? `לקדם את המועמדות לתפקיד ${application.role} ב־${application.company}` : `Move your ${application.role} application at ${application.company} forward`);
    const support = isPreparation
      ? (language === "he" ? "עברו על דרישות התפקיד, בחרו שתי דוגמאות רלוונטיות והכינו שאלות לשיחה." : "Review the role, choose two relevant examples, and prepare your questions for the conversation.")
      : isFollowUp
        ? (language === "he" ? "שלחו הודעה קצרה ואישית שמזכירה את השיחה או המועמדות ומציעה צעד הבא ברור." : "Send a short, personal note that references the application and suggests a clear next step.")
        : (language === "he" ? `השלימו את הצעד השמור עבור ${application.company} ועדכנו את התהליך לאחר מכן.` : `Complete the saved next step for ${application.company}, then update the application.`);
    const dueValue = application.nextStepDue || application.eventDateTime;
    const urgency = dueValue
      ? (isPast(dueValue)
          ? (language === "he" ? `באיחור · היה מיועד ל־${formatDate(language, dueValue, Boolean(application.eventDateTime))}` : `Overdue · was due ${formatDate(language, dueValue, Boolean(application.eventDateTime))}`)
          : (language === "he" ? `לביצוע עד ${formatDate(language, dueValue, Boolean(application.eventDateTime))}` : `Due ${formatDate(language, dueValue, Boolean(application.eventDateTime))}`))
      : "";
    return { title, support, urgency, target: "applications" };
  }, [actionApplication, language]);

  const homeSteps = useMemo(() => (hydrated && !demoMode ? homeNextSteps(applications, language) : []), [applications, language, hydrated, demoMode]);

  function enterWorkspace() {
    window.history.pushState({ carvioView: "workspace" }, "", demoMode ? "/?workspace=1&demo=1" : "/?workspace=1");
    setShowLanding(false);
    window.scrollTo({ top: 0, behavior: window.matchMedia("(prefers-reduced-motion: reduce)").matches ? "auto" : "smooth" });
  }

  function selectTheme(nextTheme: ColorTheme) {
    workspaceStorage().setItem(THEME_EXPLICIT_KEY, JSON.stringify(true));
    setTheme(nextTheme);
  }

  async function shareCarvio(method: "copy" | "whatsapp" | "native") {
    const url = window.location.origin;
    const text = language === "he"
      ? "מצאתי כלי שעוזר לנהל חיפוש עבודה, לקבל החלטות ולדעת מה הצעד הבא:"
      : "I found a tool that keeps a job search organized and makes the next move clear:";
    emitProductEvent("product_shared", { method });
    if (method === "whatsapp") {
      window.open(`https://wa.me/?text=${encodeURIComponent(`${text} ${url}`)}`, "_blank", "noopener,noreferrer");
      return;
    }
    if (method === "native" && navigator.share) {
      await navigator.share({ title: "Carvio", text, url }).catch(() => undefined);
      return;
    }
    await navigator.clipboard.writeText(url);
    setNotice(language === "he" ? "הקישור ל־CARVIO הועתק." : "CARVIO link copied.");
  }

  function navigateToSection(target: string) {
    setShowMobileMore(false);
    const tool = target === "message-studio" ? "studio" : target === "social-studio" ? "social" : target === "cv-lab" ? "cv" : target === "interview-prep" ? "interview" : target === "offer-decision" ? "offer" : target === "job-search" ? "search" : target === "analytics" ? "analytics" : null;
    const view: AppView = target === "job-search" ? "search" : target === "applications" ? "applications" : target === "networking" ? "networking" : tool && tool !== "analytics" ? "tools" : target === "dashboard" ? "home" : "more";
    setActiveView(view);
    if (view === "more") setInsightPanel(target === "carvio-reset" ? "reset" : target === "preferences" ? "preferences" : target === "pilot-feedback" ? "feedback" : "analytics");
    if (tool) setExpandedTools((current) => ({ ...current, [tool]: true }));
    window.setTimeout(() => document.getElementById(target)?.scrollIntoView({ behavior: window.matchMedia("(prefers-reduced-motion: reduce)").matches ? "auto" : "smooth", block: "start" }), 120);
  }

  function switchView(view: AppView) {
    setShowMobileMore(false);
    setActiveView(view);
    if (view === "more") {
      setInsightPanel("analytics");
    }
    window.scrollTo({ top: 0, behavior: window.matchMedia("(prefers-reduced-motion: reduce)").matches ? "auto" : "smooth" });
  }

  function openCareerTool(tool: CareerTool) {
    // 80/20: when exactly one active role is saved there is nothing to choose, so start from it (visible and editable).
    // With several roles the user picks one; an existing selection or draft always wins and is never overwritten.
    const eligibleApplications = applications.filter(item => !isClosedApplicationStatus(item.status));
    const onlyApplication = eligibleApplications.length === 1 ? eligibleApplications[0] : null;
    if (onlyApplication) {
      if (tool === "studio" && !messageContext?.applicationId && !generatedMessage && !messageProfile.recipientName && !messageProfile.company) {
        openOutreachForApplication(onlyApplication);
        return;
      }
      if (tool === "interview" && !interviewPrepApplicationId) {
        openInterviewPreparation(onlyApplication);
      }
      if (tool === "cv") {
        if (!cvEvidenceApplicationId) setCvEvidenceApplicationId(onlyApplication.id);
        if (!resumeText.trim() && !selectedResumeId) {
          const linked = onlyApplication.linkedResumeId ? resumes.find(item => item.id === onlyApplication.linkedResumeId) : undefined;
          const resumeToUse = linked || (resumes.length === 1 ? resumes[0] : undefined);
          if (resumeToUse?.extractedText) selectResume(resumeToUse);
        }
      }
    }
    // A single saved CV version is the obvious input: load it (editable) instead of asking to upload or paste again.
    if (tool === "cv" && !resumeText.trim() && !selectedResumeId && resumes.length === 1 && resumes[0].extractedText) selectResume(resumes[0]);
    if (tool === "studio" && !messageContext && !generatedMessage) {
      const saved = savedCareerMessageFields({ ...userProfile, targetRole: userProfile.targetRole || searchProfile.role });
      const loadedFields = [!messageProfile.senderName && saved.senderName && "sender", !messageProfile.role && saved.role && "role", !messageProfile.value && saved.value && "career summary"].filter(Boolean) as string[];
      setMessageProfile(current => ({ ...current, senderName: current.senderName || saved.senderName, role: current.role || saved.role, value: current.value || saved.value }));
      if (loadedFields.length) setMessageContext({ applicationLabel: "", contactLabel: "", loadedFields });
    }
    setExpandedTools((current) => ({
      ...current,
      studio: tool === "studio",
      social: tool === "social",
      cv: tool === "cv",
      interview: tool === "interview",
      offer: tool === "offer",
    }));
    window.setTimeout(() => document.getElementById(tool === "studio" ? "message-studio" : tool === "social" ? "social-studio" : tool === "cv" ? "cv-lab" : tool === "interview" ? "interview-prep" : "offer-decision")?.scrollIntoView({ behavior: window.matchMedia("(prefers-reduced-motion: reduce)").matches ? "auto" : "smooth", block: "start" }), 80);
  }

  const todayFocus = useMemo(() => {
    if (dailyMood === "difficult") {
      const rejected = applications.find((item) => item.status === "Rejected");
      return rejected ? { eyebrow: language === "he" ? "יום עדין יותר" : "A gentler day", title: language === "he" ? "לקחת רגע של Carvio Reset, בלי להכריח אופטימיות" : "Take a Carvio Reset—without forcing positivity", detail: language === "he" ? `${rejected.role} ב־${rejected.company}` : `${rejected.role} at ${rejected.company}`, target: "carvio-reset" } : { eyebrow: language === "he" ? "יום עדין יותר" : "A gentler day", title: language === "he" ? "לבחור פעולה קטנה אחת, ואז לעצור" : "Choose one small action, then stop", detail: language === "he" ? "ההרגשה שלך חשובה יותר מסיום הרשימה." : "Your wellbeing matters more than clearing a list.", target: "applications" };
    }
    if (dailyMood === "low") {
      const smallStep = contacts.find((item) => item.nextAction.trim()) || null;
      return smallStep ? { eyebrow: language === "he" ? "צעד קטן אחד" : "One small move", title: smallStep.nextAction, detail: `${smallStep.name}${smallStep.company ? ` · ${smallStep.company}` : ""}`, target: "networking" } : { eyebrow: language === "he" ? "צעד קטן אחד" : "One small move", title: language === "he" ? "לעבור על הזדמנות פעילה אחת" : "Review one active opportunity", detail: language === "he" ? "חמש דקות ממוקדות הן התקדמות משמעותית." : "Five focused minutes is meaningful progress.", target: "applications" };
    }
    const followUp = applications.find((item) => item.status === "Follow-up due" || isPast(item.nextStepDue));
    if (followUp) return { eyebrow: language === "he" ? "פעולת המשך לביצוע" : "Follow-up due", title: followUp.nextStep || (language === "he" ? `לחזור אל ${followUp.company}` : `Follow up with ${followUp.company}`), detail: language === "he" ? `${followUp.role} ב־${followUp.company}` : `${followUp.role} at ${followUp.company}`, target: "applications" };
    const missingStep = applications.find((item) => !["Accepted", "Rejected", "Withdrawn"].includes(item.status) && !item.nextStep.trim());
    if (missingStep) return { eyebrow: language === "he" ? "נדרש צעד הבא" : "Needs a next step", title: language === "he" ? `לתכנן את הצעד הבא עבור ${missingStep.company}` : `Plan the next move for ${missingStep.company}`, detail: missingStep.role, target: "applications" };
    const interview = applications.find((item) => item.status === "Interview");
    if (interview) return { eyebrow: language === "he" ? "הכנה לראיון" : "Interview preparation", title: interview.nextStep || (language === "he" ? `להתכונן ל־${interview.company}` : `Prepare for ${interview.company}`), detail: language === "he" ? `${interview.role} ב־${interview.company}` : `${interview.role} at ${interview.company}`, target: "applications" };
    const contact = contacts.find((item) => item.nextAction.trim());
    if (contact) return { eyebrow: language === "he" ? "הצעד הבא בנטוורקינג" : "Networking next step", title: contact.nextAction, detail: `${contact.name} · ${contact.role}${contact.company ? (language === "he" ? ` ב־${contact.company}` : ` at ${contact.company}`) : ""}`, target: "networking" };
    return { eyebrow: language === "he" ? "מתחילים את היום" : "Start your day", title: language === "he" ? "להוסיף את ההזדמנות הבאה" : "Add your next opportunity", detail: language === "he" ? "תהליך ברור מתחיל ממועמדות אחת." : "A clear pipeline starts with one application.", target: "applications" };
  }, [applications, contacts, dailyMood, language]);

  const nextBestActions = useMemo(() => rankNextActions({ applications, contacts, recoveryEntries, dailyMood, language, now: Date.now(), usageIntent: userProfile.usageIntent, dismissed: userProfile.dismissedRecommendations?.map(item => item.key), formatDate: (value, withTime) => formatDate(language, value, withTime) }), [applications, contacts, recoveryEntries, dailyMood, language, userProfile.usageIntent, userProfile.dismissedRecommendations]);
  const staleApplications = useMemo(() => {
    const now = Date.now();
    return applications.map((application) => ({ application, age: staleReviewAge(application, now) })).filter((item): item is { application: Application; age: number } => item.age !== null).sort((a, b) => b.age - a.age);
  }, [applications]);

  // Count only opportunities actually recorded this week; do not infer applications sent.
  const weeklySavedOpportunities = useMemo(() => {
    const weekAgo = Date.now() - 7 * 86400000;
    return applications.filter((item) => {
      const timestamp = Date.parse(item.capturedAt || "");
      return Number.isFinite(timestamp) && timestamp >= weekAgo && timestamp <= Date.now();
    }).length;
  }, [applications]);

  const primaryActionApplication = nextBestActions[0]?.applicationId
    ? applications.find((item) => item.id === nextBestActions[0].applicationId) || null
    : null;
  const primaryActionContact = nextBestActions[0]?.contactId
    ? contacts.find((item) => item.id === nextBestActions[0].contactId) || null
    : null;

  const todayActionPresentation = useMemo(() => {
    const action = nextBestActions[0];
    const joinContext = (...parts: string[]) => parts.filter((part) => part.trim()).join(language === "he" ? " ב־" : " at ");
    if (((!applications.length && !contacts.length) || action?.id === "healthy") && userProfile.usageIntent && userProfile.usageIntent !== "unspecified") return {
      headline: userProfile.usageIntent === "networking_focus" ? (language === "he" ? "התחילו מקשר מקצועי אחד" : "Start with one professional connection") : userProfile.usageIntent === "market_exploration" ? (language === "he" ? "בדקו את השוק בקצב שלכם" : "Explore the market at your own pace") : userProfile.usageIntent === "better_role" ? (language === "he" ? "גלו את ההזדמנות הבאה שלכם" : "Explore your next career move") : (language === "he" ? "מצאו משרה שכדאי להתקדם איתה" : "Find a role worth moving forward with"),
      reason: userProfile.usageIntent === "networking_focus" ? (language === "he" ? "אפשר להתחיל מאיש קשר, בלי להוסיף משרה." : "Start with a contact, without adding a job.") : (language === "he" ? "התחילו בתפקיד ומיקום. שמרו משרה רק לאחר שבדקתם אותה במקור." : "Start with a role and location. Save a job after reviewing it at the source."),
      cta: userProfile.usageIntent === "networking_focus" ? (language === "he" ? "הוספת קשר מועיל" : "Add one useful connection") : userProfile.usageIntent === "better_role" ? (language === "he" ? "הגדרת תפקיד יעד ומה חשוב לי" : "Define target role and priorities") : userProfile.usageIntent === "active_search" ? (language === "he" ? "הוספה או בחינת הזדמנות" : "Add or assess an opportunity") : (language === "he" ? "סריקת שוק ללא התחייבות" : "Run a low-commitment market scan"),
      canComplete: false,
    };
    if (!action || (!applications.length && !contacts.length)) return {
      headline: language === "he" ? "הוספת ההזדמנות הראשונה" : "Add your first opportunity",
      reason: language === "he" ? "שמרו משרה שמעניינת אתכם במקום אחד, הגדירו צעד הבא ועקבו אחר ההתקדמות. מתחילים רק מחברה ותפקיד." : "Keep an interesting job in one place, choose your next action and track progress. Start with just a company and role.",
      cta: language === "he" ? "הוספת הזדמנות" : "Add opportunity",
      canComplete: false,
    };
    if (primaryActionApplication) {
      const application = primaryActionApplication;
      const roleAtCompany = joinContext(application.role, application.company) || (language === "he" ? "המועמדות" : "your application");
      if (action.id.startsWith("app-event-")) return {
        headline: language === "he" ? `הכנה ל${application.eventType || "ראיון"} עבור ${roleAtCompany}` : `Prepare for your ${application.eventType?.toLowerCase() || "interview"} for ${roleAtCompany}`,
        reason: application.eventDateTime ? (language === "he" ? `המועד נקבע ל־${formatDate(language, application.eventDateTime, true)}. כדאי להשלים את ההכנה לפניו.` : `Scheduled for ${formatDate(language, application.eventDateTime, true)} · complete your preparation beforehand.`) : action.detail,
        cta: language === "he" ? "פתיחת ההכנה" : "Open preparation",
        canComplete: false,
      };
      if (action.id.startsWith("app-upcoming-") || action.id.startsWith("app-undated-")) return {
        headline: displayApplicationAction(application, language) || (language === "he" ? `הצעד הבא עבור ${roleAtCompany}` : `Next step for ${roleAtCompany}`),
        reason: application.nextStepDue ? (language === "he" ? `היעד נקבע ל־${formatDate(language, application.nextStepDue)}.` : `Due ${formatDate(language, application.nextStepDue)}.`) : action.detail,
        cta: language === "he" ? "פתיחת המועמדות" : "Open application",
        canComplete: true,
      };
      if (action.id.startsWith("app-review-")) return {
        headline: language === "he" ? `בדיקה או ארכוב של ${roleAtCompany}` : `Review or archive ${roleAtCompany}`,
        reason: action.detail,
        cta: language === "he" ? "בדיקת הסטטוס" : "Review status",
        canComplete: false,
      };
      if (action.id.startsWith("app-due-")) return {
        headline: displayApplicationAction(application, language).trim() || (language === "he" ? `הצעד הבא עבור ${roleAtCompany}` : `Next step for ${roleAtCompany}`),
        reason: language === "he" ? `${roleAtCompany} · הפעולה הייתה מיועדת ל־${formatDate(language, application.nextStepDue)}.` : `${roleAtCompany} · The action was due ${formatDate(language, application.nextStepDue)}.`,
        cta: language === "he" ? "פתיחת המשרה" : "Open opportunity",
        canComplete: true,
      };
      if (action.id.startsWith("app-wait-")) return {
        headline: language === "he" ? `ביצוע פעולת המשך עבור ${roleAtCompany}` : `Follow up on your ${roleAtCompany} application`,
        reason: application.nextStepDue ? (language === "he" ? `פעולת ההמשך הייתה מיועדת ל־${formatDate(language, application.nextStepDue)}.` : `The follow-up was due ${formatDate(language, application.nextStepDue)}.`) : action.detail,
        cta: language === "he" ? "כתיבת הודעת המשך" : "Send follow-up",
        canComplete: true,
      };
      if (action.id.startsWith("app-contact-")) return {
        headline: language === "he" ? `הוספת קשר רלוונטי עבור ${roleAtCompany}` : `Add a relevant contact for ${roleAtCompany}`,
        reason: language === "he" ? "להזדמנות בעדיפות גבוהה עדיין אין איש קשר מקושר." : "This high-priority opportunity does not have a linked contact yet.",
        cta: language === "he" ? "הוספת קשר" : "Add contact",
        canComplete: false,
      };
      if (action.id.startsWith("app-plan-")) return {
        headline: language === "he" ? `הגדרת הצעד הבא עבור ${roleAtCompany}` : `Define the next step for ${roleAtCompany}`,
        reason: action.detail,
        cta: language === "he" ? "הגדרת צעד הבא" : "Set next step",
        canComplete: false,
      };
      if (action.intent === "recover") return {
        headline: language === "he" ? `איפוס עדין לאחר התהליך עבור ${roleAtCompany}` : `Take a gentle reset after ${roleAtCompany}`,
        reason: action.detail,
        cta: language === "he" ? "פתיחת האיפוס" : "Open reset",
        canComplete: false,
      };
      return { headline: homepageAction.title, reason: action.detail || homepageAction.support, cta: language === "he" ? "בדיקת המועמדות" : "Review application", canComplete: true };
    }
    if (primaryActionContact) {
      const contactContext = [primaryActionContact.name, primaryActionContact.company].filter(Boolean).join(language === "he" ? " · " : " at ");
      return {
        headline: action.id.startsWith("contact-plan-") ? action.label : (language === "he" ? `חזרה אל ${contactContext}` : `Follow up with ${contactContext}`),
        reason: primaryActionContact.nextActionDue ? (language === "he" ? `פעולת הנטוורקינג הייתה מיועדת ל־${formatDate(language, primaryActionContact.nextActionDue)}.` : `The networking follow-up was due ${formatDate(language, primaryActionContact.nextActionDue)}.`) : action.detail,
        cta: language === "he" ? "פתיחת השיחה" : "Open conversation",
        canComplete: false,
      };
    }
    if (action.intent === "recover") return { headline: action.label, reason: action.detail, cta: language === "he" ? "פתיחת האיפוס" : "Open reset", canComplete: false };
    return { headline: action.label, reason: action.detail, cta: language === "he" ? "לבדיקת המועמדויות" : "Review applications", canComplete: false };
  }, [applications.length, contacts.length, homepageAction.support, homepageAction.title, language, nextBestActions, primaryActionApplication, primaryActionContact, userProfile.usageIntent]);

  const attentionPresentations = useMemo(() => nextBestActions.slice(1).map((action) => {
    const application = action.applicationId ? applications.find((item) => item.id === action.applicationId) || null : null;
    const contact = action.contactId ? contacts.find((item) => item.id === action.contactId) || null : null;
    const validDate = (value: string) => value && !Number.isNaN(new Date(/^\d{4}-\d{2}-\d{2}$/.test(value) ? `${value}T12:00:00` : value).getTime());
    const applicationContext = application
      ? [application.role.trim(), application.company.trim()].filter(Boolean).join(language === "he" ? " ב־" : " at ") || (language === "he" ? "המועמדות" : "the application")
      : "";
    if (application && action.id.startsWith("app-event-")) return {
      action,
      headline: language === "he" ? `הכנה ל${application.eventType || "ראיון"} עבור ${applicationContext}` : `Prepare for the ${application.eventType?.toLowerCase() || "interview"} for ${applicationContext}`,
      reason: language === "he" ? "כדאי להשלים את ההכנה לפני המפגש." : "Complete the preparation before the meeting.",
      urgency: validDate(application.eventDateTime) ? formatDate(language, application.eventDateTime, true) : "",
      tone: "soon",
      cta: language === "he" ? "פתיחת ההכנה" : "Prepare",
      icon: "meeting",
    };
    if (application && action.id.startsWith("app-upcoming-")) return {
      action,
      headline: displayApplicationAction(application, language) || (language === "he" ? `הצעד הבא עבור ${applicationContext}` : `Next step for ${applicationContext}`),
      reason: validDate(application.nextStepDue) ? (language === "he" ? `היעד נקבע ל־${formatDate(language, application.nextStepDue)}.` : `Due ${formatDate(language, application.nextStepDue)}.`) : action.detail,
      urgency: validDate(application.nextStepDue) ? formatDate(language, application.nextStepDue) : "",
      tone: "soon",
      cta: language === "he" ? "פתיחה" : "Open",
      icon: "meeting",
    };
    if (application && action.id.startsWith("app-review-")) return {
      action,
      headline: language === "he" ? `בדיקה או ארכוב של ${applicationContext}` : `Review or archive ${applicationContext}`,
      reason: action.detail,
      urgency: language === "he" ? "לא פעיל לאחרונה" : "Inactive",
      tone: "neutral",
      cta: language === "he" ? "בדיקת סטטוס" : "Review status",
      icon: "review",
    };
    if (application && action.id.startsWith("app-due-")) return {
      action,
      headline: displayApplicationAction(application, language).trim() || (language === "he" ? `הצעד הבא עבור ${applicationContext}` : `Next step for ${applicationContext}`),
      reason: validDate(application.nextStepDue) ? (language === "he" ? `${applicationContext} · הפעולה הייתה מיועדת ל־${formatDate(language, application.nextStepDue)}.` : `${applicationContext} · The action was due ${formatDate(language, application.nextStepDue)}.`) : action.detail,
      urgency: language === "he" ? "באיחור" : "Overdue",
      tone: "overdue",
      cta: language === "he" ? "פתיחת המשרה" : "Open opportunity",
      icon: "overdue",
    };
    if (application && action.id.startsWith("app-wait-")) {
      const activityDate = application.lastActivityAt || application.appliedDate;
      const staleDays = validDate(activityDate) ? Math.max(0, Math.floor((Date.now() - new Date(activityDate).getTime()) / 86400000)) : 0;
      return {
        action,
        headline: language === "he" ? `בדיקת התהליך עבור ${applicationContext}` : `Review ${applicationContext}`,
        reason: staleDays ? (language === "he" ? `לא תועדה פעילות כבר ${staleDays} ימים.` : `No activity has been recorded for ${staleDays} days.`) : (language === "he" ? "התהליך ממתין ללא תנועה מתועדת." : "The process is waiting without recorded activity."),
        urgency: staleDays ? (language === "he" ? `${staleDays} ימים` : `${staleDays} days`) : "",
        tone: "neutral",
        cta: language === "he" ? "בדיקה" : "Review",
        icon: "review",
      };
    }
    if (application && action.id.startsWith("app-contact-")) return {
      action,
      headline: language === "he" ? `הוספת קשר רלוונטי עבור ${applicationContext}` : `Add a relevant contact for ${applicationContext}`,
      reason: language === "he" ? "להזדמנות בעדיפות גבוהה עדיין אין איש קשר מקושר." : "This high-priority opportunity does not have a linked contact.",
      urgency: language === "he" ? "עדיפות גבוהה" : "High priority",
      tone: "neutral",
      cta: language === "he" ? "הוספת קשר" : "Add contact",
      icon: "contact",
    };
    if (application && action.id.startsWith("app-plan-")) return {
      action,
      headline: language === "he" ? `הגדרת הצעד הבא עבור ${applicationContext}` : `Define the next step for ${applicationContext}`,
      reason: action.detail,
      urgency: language === "he" ? "נדרש צעד הבא" : "Needs a next step",
      tone: "neutral",
      cta: language === "he" ? "הגדרת צעד" : "Set next step",
      icon: "plan",
    };
    if (contact) {
      const contactContext = [contact.name.trim(), contact.company.trim()].filter(Boolean).join(language === "he" ? " · " : " at ") || (language === "he" ? "איש הקשר" : "this contact");
      return {
        action,
        headline: language === "he" ? `חזרה אל ${contactContext}` : `Follow up with ${contactContext}`,
        reason: validDate(contact.nextActionDue) ? (language === "he" ? `פעולת הנטוורקינג הייתה מיועדת ל־${formatDate(language, contact.nextActionDue)}.` : `The networking follow-up was due ${formatDate(language, contact.nextActionDue)}.`) : (language === "he" ? "פעולת הנטוורקינג עדיין ממתינה." : "The networking follow-up is still waiting."),
        urgency: language === "he" ? "באיחור" : "Overdue",
        tone: "overdue",
        cta: language === "he" ? "פתיחת השיחה" : "Open conversation",
        icon: "contact",
      };
    }
    if (application && action.intent === "recover") return {
      action,
      headline: language === "he" ? `איפוס עדין לאחר התהליך עבור ${applicationContext}` : `Take a gentle reset after ${applicationContext}`,
      reason: action.detail,
      urgency: "",
      tone: "neutral",
      cta: language === "he" ? "פתיחת האיפוס" : "Open reset",
      icon: "recover",
    };
    return {
      action,
      headline: action.label,
      reason: action.detail,
      urgency: "",
      tone: "neutral",
      cta: language === "he" ? "פתיחה" : "Open",
      icon: "review",
    };
  }), [applications, contacts, language, nextBestActions]);

  const analytics = useMemo(() => {
    const pipeline = applicationStatuses.map((status) => ({ label: status, value: applications.filter((item) => item.status === status).length }));
    const signals = (["green", "yellow", "red"] as TrafficLight[]).map((signal) => ({ label: trafficLightMeta[signal].label, value: [...applications, ...contacts].filter((item) => item.trafficLight === signal).length, color: signal === "green" ? "#34d399" : signal === "yellow" ? "#fbbf24" : "#fb7185" }));
    const sources = Array.from(new Set(applications.map((item) => item.source || "Not specified"))).map((source) => ({ label: source, value: applications.filter((item) => (item.source || "Not specified") === source).length })).sort((a, b) => b.value - a.value).slice(0, 5);
    const appOverdue = applications.filter((item) => !isClosedApplicationStatus(item.status) && isPast(item.nextStepDue)).length;
    const contactOverdue = contacts.filter((item) => isPast(item.nextActionDue)).length;
    const upcoming = applications.filter((item) => !isClosedApplicationStatus(item.status) && item.nextStepDue && !isPast(item.nextStepDue)).length + contacts.filter((item) => item.nextActionDue && !isPast(item.nextActionDue)).length;
    const noDate = applications.filter((item) => isActiveApplicationStatus(item.status) && !item.nextStepDue).length + contacts.filter((item) => !item.nextActionDue).length;
    const prioritiesData = priorities.map((priority) => ({ label: priority, value: applications.filter((item) => item.priority === priority).length }));
    const workModelsData = ["Remote", "Hybrid", "On-site", "Not specified"].map((model) => ({ label: model, value: applications.filter((item) => (item.workModel || "Not specified") === model).length }));
    const networkingHealth = [
      { label: "Active next step", value: contacts.filter((item) => item.nextAction && item.nextActionDue && !isPast(item.nextActionDue)).length },
      { label: "Overdue", value: contacts.filter((item) => isPast(item.nextActionDue)).length },
      { label: "Needs a plan", value: contacts.filter((item) => !item.nextAction || !item.nextActionDue).length },
    ];
    const salaryGroups = Array.from(new Set(applications.filter((item) => parseSalaryExpectation(item.salary) !== null).map((item) => item.salaryCurrency))).map((currency) => {
      const values = applications.filter((item) => item.salaryCurrency === currency).map((item) => parseSalaryExpectation(item.salary)).filter((value): value is number => value !== null);
      return { label: currency, value: values.length ? Math.round(values.reduce((sum, value) => sum + value, 0) / values.length) : 0, count: values.length };
    });
    const stageSignals = (["green", "yellow", "red", "none"] as TrafficLight[]).map((signal) => ({
      label: signal === "none" ? "No signal" : trafficLightMeta[signal].label,
      value: applications.flatMap((item) => item.processStages || []).filter((stage) => stage.trafficLight === signal).length,
    }));
    const now = Date.now();
    const applicationAge = [
      { label: "Added in the last 7 days", value: applications.filter((item) => item.appliedDate && now - new Date(item.appliedDate).getTime() <= 7 * 86400000).length },
      { label: "8–30 days", value: applications.filter((item) => item.appliedDate && now - new Date(item.appliedDate).getTime() > 7 * 86400000 && now - new Date(item.appliedDate).getTime() <= 30 * 86400000).length },
      { label: "More than 30 days", value: applications.filter((item) => item.appliedDate && now - new Date(item.appliedDate).getTime() > 30 * 86400000).length },
      { label: "Date not recorded", value: applications.filter((item) => !item.appliedDate).length },
    ];
    const eventReadiness = [
      { label: "Upcoming event", value: applications.filter((item) => item.eventDateTime && new Date(item.eventDateTime).getTime() >= now).length },
      { label: "Past event", value: applications.filter((item) => item.eventDateTime && new Date(item.eventDateTime).getTime() < now).length },
      { label: "No event scheduled", value: applications.filter((item) => !item.eventDateTime && !["Accepted", "Rejected", "Withdrawn"].includes(item.status)).length },
    ];
    const opportunityMatrix = applications.map((item) => {
      const reachedInterview = item.processStages.some((stage) => /interview|ראיון|screen|portfolio|panel/i.test(stage.name));
      const progression = item.status === "Offer"
        ? 4
        : item.status === "Interview" || reachedInterview
          ? 3
          : item.status === "Follow-up due"
            ? 2
            : 1;
      return {
        id: item.id,
        company: item.company,
        role: item.role,
        fit: item.priority === "High" ? 3 : item.priority === "Medium" ? 2 : 1,
        progression,
        priority: item.priority,
        trafficLight: item.trafficLight,
        status: item.status,
        overdue: isPast(item.nextStepDue),
      };
    });
    const highFitOpportunities = opportunityMatrix
      .filter((item) => item.fit === 3 && isActiveApplicationStatus(item.status))
      .sort((a, b) => b.progression - a.progression);
    const highFitWaiting = highFitOpportunities.find((item) => item.trafficLight === "yellow" || item.overdue);
    const conversionFunnel = [
      { label: language === "he" ? "מועמדויות שהוגשו" : "Submitted applications", value: applications.filter((item) => isSubmittedApplicationStatus(item.status)).length },
      { label: language === "he" ? "הגיעו לראיון" : "Reached interview", value: searchProgress.interviews },
      { label: language === "he" ? "הצעות עבודה" : "Offers", value: applications.filter((item) => item.status === "Offer").length },
    ];
    return {
      pipeline,
      signals,
      sources,
      priorities: prioritiesData,
      workModels: workModelsData,
      networkingHealth,
      salaryGroups,
      stageSignals,
      applicationAge,
      eventReadiness,
      opportunityMatrix,
      highFitOpportunities,
      highFitWaiting,
      conversionFunnel,
      followUps: [{ label: "Overdue", value: appOverdue + contactOverdue }, { label: "Upcoming", value: upcoming }, { label: "No date", value: noDate }],
    };
  }, [applications, contacts, language, searchProgress.interviews]);

  const activeRecoveryEntry = recoveryApplication ? recoveryEntries.find((entry) => entry.applicationId === recoveryApplication.id) : undefined;
  const resolvedSearch = useMemo(() => normalizedSearchProfile(searchProfile), [searchProfile]);
  const submittedSearch = useMemo(
    () => submittedSearchProfile ? normalizedSearchProfile(submittedSearchProfile) : null,
    [submittedSearchProfile],
  );
  const submittedSearchSources = useMemo(
    () => submittedSearchProfile ? jobSearchSources(submittedSearchProfile, language) : [],
    [language, submittedSearchProfile],
  );
  const visibleSearchSkillSuggestions = useMemo(() => skillSuggestionsForRole(searchProfile.role), [searchProfile.role]);
  const searchPreflightWarning = useMemo(() => {
    if (searchProfile.seniority && searchProfile.datePosted !== "Any time") return language === "he" ? "שילוב של תפקיד, דרגה וחלון זמן קצר עלול להסתיר משרות רלוונטיות." : "Combining a role, seniority, and a short freshness window may hide relevant listings.";
    if (Number(searchProfile.radius) <= 10) return language === "he" ? "רדיוס קטן עלול להסתיר משרות באזור המטרופוליני הקרוב." : "A small radius may hide roles in the nearby metro area.";
    return "";
  }, [language, searchProfile.datePosted, searchProfile.radius, searchProfile.seniority]);
  const safeBroadeningLabel = searchProfile.datePosted !== "Any time"
    ? (language === "he" ? `הרחבת הטווח ל־${localizedSearchFilter(nextSearchDateWindow(searchProfile.datePosted), language)}` : `Expand date to ${nextSearchDateWindow(searchProfile.datePosted).toLowerCase()}`)
    : Number(searchProfile.radius) < 50
      ? (language === "he" ? "הרחבת הרדיוס ל־50 ק״מ" : "Expand radius to 50 km")
      : searchProfile.seniority
        ? (language === "he" ? "הסרת מסנן הדרגה" : "Remove seniority filter")
        : "";
  const searchDraftChanged = useMemo(() => submittedSearchProfile ? searchProfileChanged(searchProfile, submittedSearchProfile) : false, [searchProfile, submittedSearchProfile]);
  const draftSearchSource = useMemo(() => jobSearchSources(searchProfile, language)[0], [searchProfile, language]);
  const visibleApplications = useMemo(() => {
    const query = applicationQuery.trim().toLocaleLowerCase();
    const now = Date.now();
    const stageOrder = new Map(applicationStatuses.map((status, index) => [status, index]));
    const eventTime = (application: Application) => {
      const timestamp = application.eventDateTime ? Date.parse(application.eventDateTime) : Number.NaN;
      return Number.isNaN(timestamp) ? null : timestamp;
    };

    const filtered = applications.filter((application) => {
      const timestamp = eventTime(application);
      const matchesScope = applicationScope === "closed" ? isClosedApplicationStatus(application.status) : !isClosedApplicationStatus(application.status);
      const matchesQuery = !query || [
        application.role,
        application.company,
        application.location,
        application.eventType,
        application.nextStep,
      ].some((value) => value.toLocaleLowerCase().includes(query));
      const matchesStage = applicationStageFilter === "all" || application.status === applicationStageFilter;
      const matchesMeeting =
        applicationMeetingFilter === "all" ||
        (applicationMeetingFilter === "upcoming" && timestamp !== null && timestamp >= now) ||
        (applicationMeetingFilter === "past" && timestamp !== null && timestamp < now) ||
        (applicationMeetingFilter === "unscheduled" && timestamp === null);
      return matchesScope && matchesQuery && matchesStage && matchesMeeting;
    });

    return [...filtered].sort((a, b) => {
      if (applicationSort === "company-az") return a.company.localeCompare(b.company);
      if (applicationSort === "role-az") return a.role.localeCompare(b.role);
      if (applicationSort === "stage") return (stageOrder.get(a.status) ?? 99) - (stageOrder.get(b.status) ?? 99);
      if (applicationSort === "priority") {
        const priorityOrder = { High: 0, Medium: 1, Low: 2 };
        return priorityOrder[a.priority] - priorityOrder[b.priority];
      }
      if (applicationSort === "applied-newest") {
        return (Date.parse(b.appliedDate) || 0) - (Date.parse(a.appliedDate) || 0);
      }
      if (applicationSort === "applied-oldest") {
        return (Date.parse(a.appliedDate) || Number.MAX_SAFE_INTEGER) - (Date.parse(b.appliedDate) || Number.MAX_SAFE_INTEGER);
      }
      const first = eventTime(a);
      const second = eventTime(b);
      if (applicationSort === "meeting-latest") {
        const firstRank = first ?? Number.MIN_SAFE_INTEGER;
        const secondRank = second ?? Number.MIN_SAFE_INTEGER;
        return secondRank - firstRank || a.company.localeCompare(b.company);
      }
      const firstRank = first !== null && first >= now ? first : Number.MAX_SAFE_INTEGER;
      const secondRank = second !== null && second >= now ? second : Number.MAX_SAFE_INTEGER;
      return firstRank - secondRank || a.company.localeCompare(b.company);
    });
  }, [applicationMeetingFilter, applicationQuery, applicationScope, applicationSort, applicationStageFilter, applications]);

  const activeApplicationCount = applications.filter((application) => !isClosedApplicationStatus(application.status)).length;
  const closedApplicationCount = applications.length - activeApplicationCount;
  const applicationFocusActions = nextBestActions.filter((action) => action.applicationId && applications.some((application) => application.id === action.applicationId && !isClosedApplicationStatus(application.status))).slice(0, 3);
  const applicationAgenda = agendaEntries(visibleApplications);
  const applicationAgendaUpcoming = applicationAgenda.filter((application) => scheduledTimestamp(application.eventDateTime || application.nextStepDue, !application.eventDateTime) >= Date.now());
  const applicationAgendaPast = applicationAgenda.filter((application) => scheduledTimestamp(application.eventDateTime || application.nextStepDue, !application.eventDateTime) < Date.now()).reverse();

  const visibleContacts = useMemo(() => {
    const query = contactQuery.trim().toLocaleLowerCase();
    const now = Date.now();
    const healthOrder: Record<TrafficLight, number> = { red: 0, yellow: 1, green: 2, none: 3 };
    const timestamp = (value: string) => {
      const parsed = value ? Date.parse(value) : Number.NaN;
      return Number.isNaN(parsed) ? null : parsed;
    };
    const filtered = contacts.filter((contact) => {
      const meetingTime = timestamp(contact.eventDateTime);
      const matchesQuery = !query || [contact.name, contact.company, contact.role, contact.relationship, contact.nextAction, contact.notes].some((value) => value.toLocaleLowerCase().includes(query));
      const matchesHealth = contactHealthFilter === "all" || contact.trafficLight === contactHealthFilter;
      const matchesMeeting =
        contactMeetingFilter === "all" ||
        (contactMeetingFilter === "upcoming" && meetingTime !== null && meetingTime >= now) ||
        (contactMeetingFilter === "past" && meetingTime !== null && meetingTime < now) ||
        (contactMeetingFilter === "unscheduled" && meetingTime === null);
      return matchesQuery && matchesHealth && matchesMeeting;
    });
    return [...filtered].sort((a, b) => {
      if (contactSort === "name-az") return a.name.localeCompare(b.name);
      if (contactSort === "company-az") return a.company.localeCompare(b.company) || a.name.localeCompare(b.name);
      if (contactSort === "health") return healthOrder[a.trafficLight] - healthOrder[b.trafficLight] || a.name.localeCompare(b.name);
      if (contactSort === "recent-contact") return (timestamp(b.lastContactDate) ?? 0) - (timestamp(a.lastContactDate) ?? 0);
      if (contactSort === "meeting-soonest") {
        const first = timestamp(a.eventDateTime);
        const second = timestamp(b.eventDateTime);
        const firstRank = first !== null && first >= now ? first : Number.MAX_SAFE_INTEGER;
        const secondRank = second !== null && second >= now ? second : Number.MAX_SAFE_INTEGER;
        return firstRank - secondRank || a.name.localeCompare(b.name);
      }
      const first = timestamp(a.nextActionDue) ?? Number.MAX_SAFE_INTEGER;
      const second = timestamp(b.nextActionDue) ?? Number.MAX_SAFE_INTEGER;
      return first - second || a.name.localeCompare(b.name);
    });
  }, [contactHealthFilter, contactMeetingFilter, contactQuery, contactSort, contacts]);

  const networkingFocus = useMemo(() => {
    const now = Date.now();
    return contacts.map((contact) => {
      const meetingAt = contact.eventDateTime ? Date.parse(contact.eventDateTime) : Number.NaN;
      const hoursToMeeting = Number.isFinite(meetingAt) ? (meetingAt - now) / 3600000 : Number.POSITIVE_INFINITY;
      const overdueDays = daysPast(contact.nextActionDue);
      if (hoursToMeeting >= 0 && hoursToMeeting <= 168) return {
        contact,
        score: 130 - (hoursToMeeting / 24),
        label: language === "he" ? `הכנה לשיחה עם ${contact.name}` : `Prepare for your conversation with ${contact.name}`,
        detail: language === "he" ? `המפגש נקבע ל־${formatDate(language, contact.eventDateTime, true)}.` : `Scheduled for ${formatDate(language, contact.eventDateTime, true)}.`,
        intent: "prepare" as const,
      };
      if (overdueDays > 0 && overdueDays <= 21) return {
        contact,
        score: 120 - Math.min(15, overdueDays / 2),
        label: contact.nextAction || (language === "he" ? `חזרה אל ${contact.name}` : `Follow up with ${contact.name}`),
        detail: language === "he" ? `היעד חלף לפני ${overdueDays} ימים.` : `The target date passed ${overdueDays} days ago.`,
        intent: "message" as const,
      };
      if (overdueDays > 21) return {
        contact,
        score: 82,
        label: language === "he" ? `בדיקת הקשר עם ${contact.name}` : `Review your connection with ${contact.name}`,
        detail: language === "he" ? "הפעולה השמורה ישנה. עדכנו אותה או הסירו אותה כדי לשמור על רשימה אמינה." : "The saved action is old. Update or remove it to keep this list trustworthy.",
        intent: "review" as const,
      };
      if (contact.trafficLight === "red") return {
        contact,
        score: 96,
        label: language === "he" ? `בחירת הצעד הבא עם ${contact.name}` : `Choose the next move with ${contact.name}`,
        detail: language === "he" ? "הקשר סומן כדורש תשומת לב." : "This relationship is marked as needing attention.",
        intent: contact.nextAction ? "message" as const : "plan" as const,
      };
      if (!contact.nextAction.trim()) return {
        contact,
        score: 72,
        label: language === "he" ? `הגדרת צעד הבא עם ${contact.name}` : `Set a next move with ${contact.name}`,
        detail: language === "he" ? "עדיין לא נשמרה פעולה ברורה לקשר הזה." : "This relationship does not have a clear next action yet.",
        intent: "plan" as const,
      };
      return null;
    }).filter((item): item is NonNullable<typeof item> => Boolean(item)).sort((a, b) => b.score - a.score).slice(0, 3);
  }, [contacts, language]);

  function uploadCompanyLogo(event: ChangeEvent<HTMLInputElement>) {
    const file = event.target.files?.[0];
    event.target.value = "";
    if (!file) return;
    if (!file.type.startsWith("image/")) {
      setNotice(language === "he" ? "יש לבחור קובץ תמונה." : "Please choose an image file.");
      return;
    }
    if (file.size > 3 * 1024 * 1024) {
      setNotice(language === "he" ? "יש לבחור לוגו קטן מ־3MB." : "Please choose a logo smaller than 3 MB.");
      return;
    }
    const reader = new FileReader();
    reader.onload = () => setApplicationDraft((current) => ({ ...current, logoUrl: String(reader.result) }));
    reader.onerror = () => setNotice(language === "he" ? "לא הצלחנו לקרוא את התמונה." : "Carvio could not read that image.");
    reader.readAsDataURL(file);
  }

  const showCompanySearchLeads = false;
  const jobInbox = useMemo<JobInboxItem[]>(() => {
    if (!showSearchResults || !submittedSearch || !submittedSearchProfile || !submittedSearch.role || !submittedSearch.country) return [];
    const companiesByCountry: Record<string, string[]> = {
      Netherlands: ["Booking.com", "Adyen", "Miro", "Mollie", "Picnic", "TomTom"],
      Israel: ["Wix", "Monday.com", "Fiverr", "Payoneer", "Similarweb", "AppsFlyer"],
      Germany: ["Zalando", "N26", "Delivery Hero", "Personio", "Celonis", "HelloFresh"],
      "United Kingdom": ["Wise", "Revolut", "Monzo", "Deliveroo", "Checkout.com", "Octopus Energy"],
      "United States": ["HubSpot", "Airbnb", "Stripe", "Notion", "Figma", "Asana"],
    };
    const companies = companiesByCountry[submittedSearch.country] || ["Northstar", "Lumina", "Orbit", "Vertex", "Horizon", "Nova"];
    return companies.map((company, index) => {
      const companyRoute = companyJobSearchRoute(submittedSearchProfile, company, index);
      return {
        id: `${submittedSearch.role}-${submittedSearch.city || submittedSearch.country}-${company}`.toLowerCase().replace(/\W+/g, "-"),
        company,
        role: submittedSearch.role,
        location: submittedSearch.location,
        source: companyRoute.provider,
        url: companyRoute.url,
        match: Math.max(72, 94 - index * 4),
        posted: index < 2 ? (language === "he" ? "24 השעות האחרונות" : "Past 24 hours") : (language === "he" ? "השבוע האחרון" : "Past week"),
        reason: submittedSearchProfile.skills
          ? `${submittedSearchProfile.skills.split(",").slice(0, 2).join(" · ")} · ${submittedSearchProfile.workModel || (language === "he" ? "כל מודל עבודה" : "Any work model")}`
          : `${submittedSearch.city || submittedSearch.country} · ${submittedSearchProfile.seniority || (language === "he" ? "כל דרגה" : "Any seniority")}`,
      };
    }).filter((item) => !hiddenJobIds.includes(item.id));
  }, [hiddenJobIds, language, submittedSearch, submittedSearchProfile, showSearchResults]);

  function replaceDraftRequirements(items: RequirementEvidence[]) {
    const normalized = items
      .map((item) => ({ ...item, requirement: item.requirement.trim(), category: item.category || requirementCategory(item.requirement) }))
      .filter((item) => item.requirement)
      .slice(0, 12);
    setApplicationDraft((current) => ({
      ...current,
      requirements: normalized.map((item) => item.requirement).join("\n"),
      requirementEvidence: normalized,
    }));
  }

  function detectDraftRequirements() {
    const description = cleanJobDescription(applicationDraft.jobDescription);
    setApplicationDraft((current) => ({ ...current, jobDescription: description }));
    const detected = extractJobRequirements(description);
    if (!detected.length) {
      setNotice(language === "he" ? "לא זוהו דרישות ברורות. אפשר להוסיף אותן ידנית." : "No clear requirements were detected. You can add them manually.");
      return;
    }
    const synced = syncRequirementEvidence(detected.join("\n"), applicationDraft.requirementEvidence);
    replaceDraftRequirements(synced);
    setNotice(language === "he" ? `${synced.length} דרישות זוהו וסודרו. כדאי לעבור עליהן לפני השמירה.` : `${synced.length} requirements were detected and organized. Review them before saving.`);
  }

  function updateDraftRequirement(index: number, patch: Partial<RequirementEvidence>) {
    setApplicationDraft((current) => {
      const requirementEvidence = current.requirementEvidence.map((item, itemIndex) => itemIndex === index ? { ...item, ...patch } : item);
      return { ...current, requirements: requirementEvidence.map((item) => item.requirement).join("\n"), requirementEvidence };
    });
  }

  function splitDraftRequirement(index: number) {
    const item = applicationDraft.requirementEvidence[index];
    const parts = uniqueRequirements(splitRequirementText(item.requirement), 12);
    if (parts.length < 2) return;
    replaceDraftRequirements(applicationDraft.requirementEvidence.flatMap((entry, itemIndex) => itemIndex === index
      ? parts.map((requirement, partIndex) => ({ id: partIndex === 0 ? entry.id : makeId("requirement"), requirement, evidence: partIndex === 0 ? entry.evidence : "", category: requirementCategory(requirement) }))
      : [entry]));
  }

  function mergeDraftRequirement(index: number) {
    if (index < 1) return;
    const items = [...applicationDraft.requirementEvidence];
    const previous = items[index - 1];
    const current = items[index];
    items.splice(index - 1, 2, {
      id: previous.id,
      requirement: `${previous.requirement}; ${current.requirement}`,
      evidence: [previous.evidence, current.evidence].filter(Boolean).join(" · "),
      category: previous.category || current.category || "Other",
    });
    replaceDraftRequirements(items);
    if (previous.id && current.id) {
      setApplicationDraft((draft) => ({ ...draft, evidenceItems: draft.evidenceItems?.map((item) => ({ ...item, requirementIds: [...new Set(item.requirementIds.map((id) => id === current.id ? previous.id! : id))] })) }));
    }
  }

  function smartCaptureApplication(incomingUrl = smartCaptureUrl) {
    setSmartCaptureError("");
    let captured: ReturnType<typeof captureJobLink>;
    try {
      captured = captureJobLink(incomingUrl);
    } catch (error) {
      const searchPage = error instanceof Error && error.message === "Search results URL is not a job listing";
      setSmartCaptureError(searchPage ? (language === "he" ? "זהו קישור לעמוד חיפוש, לא למשרה. פתחו מודעת משרה מסוימת והעתיקו את הקישור שלה." : "That link opens search results, not a job. Open a specific listing and copy its URL.") : (language === "he" ? "יש להדביק קישור מלא שמתחיל ב־https:// או http://." : "Paste a complete https:// or http:// job URL."));
      return;
    }
    if (openExistingCapture(captured.jobUrl)) return;
    captureEditedFields.current.clear();
    setEditingApplicationId(null);
    const detectedRequirements = extractJobRequirements(smartCaptureText);
    setApplicationDraft({
      ...emptyApplication,
      ...captured,
      role: captured.role || (activeView === "search" && !searchDraftChanged ? submittedSearch?.role || "" : ""),
      location: activeView === "search" && !searchDraftChanged ? submittedSearch?.location || "" : "",
      jobDescription: cleanJobDescription(smartCaptureText),
      requirements: detectedRequirements.join("\n"),
      requirementEvidence: detectedRequirements.map((requirement) => ({ requirement, evidence: "", category: requirementCategory(requirement) })),
      capturedAt: new Date().toISOString(),
      nextStep: captureReviewAction(language),
      nextStepDue: applications.length === 0 ? nextActionDueTomorrow() : "",
    });
    setSmartCaptureStep("review");
  }

  useEffect(() => {
    if (!hydrated) return;
    try {
      if (showSmartCapture) workspaceStorage().setItem("carvio.capture-review.v1", JSON.stringify({draft:applicationDraft,url:smartCaptureUrl,text:smartCaptureText,step:smartCaptureStep,savedId:smartCaptureSavedId,edited:[...captureEditedFields.current]}));
      else workspaceStorage().removeItem("carvio.capture-review.v1");
    } catch { /* Storage unavailable: review remains usable in memory. */ }
  }, [hydrated,showSmartCapture,applicationDraft,smartCaptureUrl,smartCaptureText,smartCaptureStep,smartCaptureSavedId]);

  const quickAddLinkConsumed = useRef(false);
  const consumeQuickAddLink = useEffectEvent(() => {
    if (!hydrated || quickAddLinkConsumed.current) return;
    quickAddLinkConsumed.current = true;
    const params = new URLSearchParams(window.location.search);
    if (params.get("add") !== "1") return;
    params.delete("add");
    params.set("workspace", "1");
    window.history.replaceState({ carvioView: "workspace" }, "", `${window.location.pathname}?${params}`);
    setShowLanding(false);
    openQuickAdd();
  });
  useEffect(() => {
    if (!hydrated) return;
    const timer = window.setTimeout(() => consumeQuickAddLink(), 0);
    return () => window.clearTimeout(timer);
  }, [hydrated]);

  const signupDisclosure = useRef<HTMLDetailsElement>(null);
  useEffect(() => {
    if (hydrated && signupDisclosure.current && new URLSearchParams(window.location.search).has("auth")) signupDisclosure.current.open = true;
  }, [hydrated, showLanding]);
  const [cvJobEntry, setCvJobEntry] = useState<CvJobEntry | null>(null);
  const openIndexedCvMatch = useEffectEvent(async () => {
    const params = new URLSearchParams(window.location.search);
    if (params.get("cvMatch") !== "1") return;
    // The job id in the link is the durable half of the handoff: sessionStorage is empty in a new
    // tab, after a sign-in redirect or when the link is shared, and the id still names the job.
    const jobParam = params.get("job") || "";
    params.delete("cvMatch");
    params.delete("job");
    window.history.replaceState(window.history.state, "", `${window.location.pathname}?${params}`);
    let entry: CvJobEntry | null = null;
    try {
      entry = readCvJobEntry(sessionStorage.getItem(CV_JOB_ENTRY_KEY));
      sessionStorage.removeItem(CV_JOB_ENTRY_KEY);
    } catch { /* No data or workspace changes if browser storage is unavailable. */ }
    if (!entry && jobParam) {
      try {
        const response = await fetch(`/api/israel-jobs/job?id=${encodeURIComponent(jobParam)}`);
        const payload = await response.json() as { job?: { role?: string; company?: string; url?: string } | null };
        if (payload.job?.role && payload.job?.url) entry = { role: payload.job.role, company: payload.job.company || "", url: payload.job.url, expiresAt: Date.now() + 10 * 60_000 };
      } catch { /* A failed lookup leaves the CV lab closed, as it was before. */ }
    }
    if (!entry) return;
    setCvJobEntry(entry);
    setShowSmartCapture(false);
    switchView("tools");
    openCareerTool("cv");
  });
  useEffect(() => {
    if (!hydrated) return;
    const timer = window.setTimeout(() => openIndexedCvMatch(), 0);
    return () => window.clearTimeout(timer);
  }, [hydrated]);
  const savedCvJob = cvJobEntry && applications.find(item => jobLinkIdentity(item.jobUrl) === jobLinkIdentity(cvJobEntry.url));
  const cvMatchJobId = savedCvJob?.id || (cvJobEntry ? CV_INDEXED_JOB_ID : undefined);
  const captureHandoffConsumed = useRef(false);
  const firstUseCapture = useRef(false);
  const [firstUseSaved, setFirstUseSaved] = useState<Application | null>(null);
  const consumeCaptureHandoff = useEffectEvent(() => {
    if (!hydrated || captureHandoffConsumed.current) return;
    captureHandoffConsumed.current = true;
    if (new URLSearchParams(window.location.search).get("captureReview") !== "1") return;
    try {
      const raw = sessionStorage.getItem("carvio.capture-handoff.v1");
      if (!raw) return;
      const pending = JSON.parse(raw);
      firstUseCapture.current = pending.firstUse === true;
      if (pending.quick) {
        // Public search page "add to tracking" form: the workspace gate has already checked ownership, so saving here is safe.
        const quick = quickAddDraft({ role: String(pending.role || ""), company: String(pending.company || ""), status: pending.status === "Applied" ? "Applied" : "Considering" });
        const handoffLanguage = pending.language === "he" ? "he" : "en";
        quick.nextStep = captureReviewAction(handoffLanguage);
        if (pending.indexed && typeof pending.url === "string") {
          const { jobUrl, source } = captureJobLink(pending.url);
          Object.assign(quick, { jobUrl, source, location: typeof pending.location === "string" ? pending.location.slice(0, 240) : "" });
        }
        setLanguage(handoffLanguage);
        setSmartCaptureUrl("");
        setApplicationDraft(quick);
        setSmartCaptureError("");
        setSmartCaptureSavedId(null);
        setSmartCaptureStep("quick");
        setShowSmartCapture(true);
        sessionStorage.removeItem("carvio.capture-handoff.v1");
        const quickParams = new URLSearchParams(window.location.search);
        quickParams.delete("captureReview");
        window.history.replaceState(window.history.state, "", `${window.location.pathname}?${quickParams}`);
        if (pending.commit) {
          if (pending.indexed) saveSmartCapture(quick, handoffLanguage);
          else saveQuickAdd(quick, handoffLanguage);
        }
        if (pending.openCv) { sessionStorage.setItem("carvio.cv-job-hint.v1", JSON.stringify({ role: quick.role, company: quick.company })); setActiveView("tools"); setExpandedTools((current) => ({ ...current, cv: true })); }
        return;
      }
      captureJobLink(pending.url);
      setSmartCaptureUrl(pending.url);
      setLanguage(pending.language === "he" ? "he" : "en");
      setShowSmartCapture(true);
      smartCaptureApplication(pending.url);
      sessionStorage.removeItem("carvio.capture-handoff.v1");
      const params = new URLSearchParams(window.location.search);
      params.delete("captureReview");
      window.history.replaceState(window.history.state, "", `${window.location.pathname}?${params}`);
    } catch { firstUseCapture.current = false; /* Invalid or unavailable handoff never changes saved applications. */ }
  });
  useEffect(() => {
    if (!hydrated) return;
    const timer = window.setTimeout(() => consumeCaptureHandoff(), 0);
    return () => window.clearTimeout(timer);
  }, [hydrated]);

  function quickAddDraft(input: { role?: string; company?: string; status?: "Considering" | "Applied" } = {}): ApplicationDraft {
    return {
      ...emptyApplication,
      source: "Manual",
      role: input.role || "",
      company: input.company || "",
      status: input.status || "Considering",
      capturedAt: new Date().toISOString(),
      nextStep: captureReviewAction(language),
      nextStepDue: applications.length === 0 ? nextActionDueTomorrow() : "",
    };
  }

  function openQuickAdd() {
    firstUseCapture.current = false;
    captureEditedFields.current.clear();
    setEditingApplicationId(null);
    setApplicationDraft(quickAddDraft());
    setSmartCaptureUrl("");
    setSmartCaptureText("");
    setSmartCaptureError("");
    setSmartCaptureSavedId(null);
    setSmartCaptureStep("quick");
    setShowSmartCapture(true);
  }

  function updateQuickAdd(patch: Partial<{ role: string; company: string; status: "Considering" | "Applied" }>) {
    setSmartCaptureError("");
    setApplicationDraft(current => ({ ...current, ...(patch.role !== undefined ? { role: patch.role } : {}), ...(patch.company !== undefined ? { company: patch.company } : {}), ...(patch.status ? { status: patch.status } : {}) }));
  }

  function sameRoleAndCompany(draft: { role: string; company: string }) {
    const key = (value: string) => value.trim().replace(/\s+/g, " ").toLocaleLowerCase();
    return applications.find(item => key(item.role) === key(draft.role) && key(item.company) === key(draft.company)) || null;
  }

  function saveQuickAdd(draft: ApplicationDraft = applicationDraft, saveLanguage = language) {
    if (!draft.role.trim() || !draft.company.trim()) {
      setSmartCaptureError(language === "he" ? "מלאו תפקיד וחברה." : "Fill in the role and company.");
      document.getElementById(!draft.role.trim() ? "quick-add-role" : "quick-add-company")?.focus();
      return;
    }
    const existing = sameRoleAndCompany(draft);
    if (existing) {
      finishCapturedSave(existing);
      setNotice(language === "he" ? "המועמדות הזו כבר בלוח. פתחנו את הרשומה הקיימת." : "This application is already on your board. We opened the existing record.");
      return;
    }
    saveSmartCapture(draft, saveLanguage);
  }

  function resetSmartCapture() {
    firstUseCapture.current = false;
    setShowSmartCapture(false);
    setSmartCaptureStep("link");
    setSmartCaptureUrl("");
    setSmartCaptureText("");
    setSmartCaptureError("");
    setSmartCaptureSavedId(null);
  }

  function saveSmartCapture(draft: ApplicationDraft = applicationDraft, saveLanguage = language) {
    if (!draft.role.trim() || !draft.company.trim()) {
      setSmartCaptureError(language === "he" ? "יש להשלים תפקיד וחברה לפני השמירה." : "Add the role and company before saving.");
      document.getElementById(!draft.role.trim() ? "capture-role" : "capture-company")?.focus();
      return;
    }
    if (applications.length === 0 && !firstJobDecisionComplete(draft)) {
      setSmartCaptureError(language === "he" ? "כדי ליצור סיבה ברורה לחזור, יש לבחור פעולה הבאה ומועד." : "Choose a next action and due date so Carvio can bring you back to a clear next move.");
      return;
    }
    if (openExistingCapture(draft.jobUrl)) return;
    const savedApplication = normalizeApplication({
      ...draft,
      ...captureStageChange(draft, draft.status, saveLanguage),
      id: makeId("app"),
      appliedDate: draft.status === "Applied" ? new Date().toISOString().slice(0, 10) : draft.appliedDate,
      lastActivityAt: new Date().toISOString(),
    });
    setApplications((items) => [savedApplication, ...items]);
    recordActionEvent("application_created", savedApplication.id, { company: savedApplication.company, status: savedApplication.status });
    try {
      const started = Number(sessionStorage.getItem("carvio.journey-start"));
      if (started > 0 && !sessionStorage.getItem("carvio.journey-meaningful")) {
        emitProductEvent("first_meaningful_action", {elapsedSeconds:Math.max(0,Math.round((Date.now()-started)/1000)),method:"job_saved"});
        sessionStorage.setItem("carvio.journey-meaningful","1");
      }
    } catch {}
    finishCapturedSave(savedApplication);
  }

  function openExistingCapture(jobUrl: string) {
    const identity = jobLinkIdentity(jobUrl);
    if (!identity) return false;
    const existing = applications.find((item) => jobLinkIdentity(item.jobUrl) === identity);
    if (!existing) return false;
    finishCapturedSave(existing);
    setNotice(language === "he" ? "הקישור כבר שמור. פתחנו את המועמדות הקיימת." : "This link is already saved. We opened the existing application.");
    return true;
  }

  function finishCapturedSave(application: Application) {
    if(!demoMode&&!cloudAccountStatus.email&&(applications.length===0||secondSaveNudgeDue(applications.length))&&(savedJobListingUrl(application.jobUrl)||application.source==="Manual")){if(applications.length===1){try{localStorage.setItem("carvio.second-save-nudge.v1","1");}catch{/* nudge may repeat */}}setSaveInviteCount(applications.length+1);setFirstSaveInviteId(application.id);}
    setApplicationDraft(application);
    // The saved listing lives in applicationDraft; clear the quick-entry field
    // so the next job can be pasted without accidentally reusing the old URL.
    setSmartCaptureUrl("");
    setSmartCaptureError("");
    setSearchOutcome("found");
    setLastCapturedApplicationId(application.id);
    if (firstUseCapture.current) {
      setFirstUseSaved(application);
      resetSmartCapture();
      return;
    }
    setSmartCaptureSavedId(application.id);
    setSmartCaptureStep("success");
    setShowSmartCapture(true);
  }

  function openSavedCapture() {
    if (!smartCaptureSavedId) return;
    setActiveView("applications");
    setWorkspaceApplicationId(smartCaptureSavedId);
    resetSmartCapture();
  }

  function openCapturedApplicationDetails() {
    if (!applicationDraft.role.trim() || !applicationDraft.company.trim()) {
      setSmartCaptureError(language === "he" ? "יש להשלים תפקיד וחברה לפני המעבר לפרטים." : "Add the role and company before opening more details.");
      return;
    }
    setShowApplicationDetails(true);
    setShowSmartCapture(false);
    setSmartCaptureStep("link");
    setSmartCaptureUrl("");
    setSmartCaptureText("");
    setSmartCaptureError("");
    setShowApplicationModal(true);
  }

  function completeApplicationAction(application: Application) {
    setApplications((items) => items.map((item) => item.id === application.id ? { ...item, nextStep: "", nextStepDue: "", lastActivityAt: new Date().toISOString(), trafficLight: item.trafficLight === "red" ? "yellow" : item.trafficLight } : item));
    recordActionEvent("application_action_completed", application.id, { company: application.company, status: application.status });
    emitProductEvent("next_action_prompt_opened", { status: application.status });
    const options = completionLoopOptions(application.status, language);
    setWorkspaceApplicationId(null);
    setQuickUpdateId(null);
    setQuickUpdateDraft(null);
    setNextActionLoop({ applicationId: application.id, completedAction: application.nextStep, nextAction: options[0], due: nextActionDueTomorrow() });
  }

  function saveCompletionLoopAction() {
    if (!nextActionLoop?.nextAction.trim() || !nextActionLoop.due) return;
    setApplications((items) => items.map((item) => item.id === nextActionLoop.applicationId ? { ...item, nextStep: nextActionLoop.nextAction.trim(), nextStepDue: nextActionLoop.due, lastActivityAt: new Date().toISOString(), trafficLight: item.trafficLight === "red" ? "yellow" : item.trafficLight } : item));
    recordActionEvent("follow_up_planned", nextActionLoop.applicationId, { method: "completion_loop" });
    emitProductEvent("next_action_scheduled", { method: "completion_loop" });
    setNextActionLoop(null);
    setNotice(language === "he" ? "הפעולה הבאה נקבעה ותחכה לכם בסקירה." : "Your next move is scheduled and waiting in Overview.");
  }

  function dismissCompletionLoop() {
    emitProductEvent("next_action_prompt_dismissed", { method: "completion_loop" });
    setNextActionLoop(null);
  }

  function snoozeApplication(application: Application, days = 2) {
    const date = new Date();
    date.setDate(date.getDate() + days);
    setApplications((items) => items.map((item) => item.id === application.id ? { ...item, nextStepDue: date.toISOString().slice(0, 10), lastActivityAt: new Date().toISOString(), trafficLight: "yellow" } : item));
    recordActionEvent("application_snoozed", application.id, { company: application.company, days });
    setNotice(language === "he" ? `נדחה בעוד ${days} ימים.` : `Snoozed for ${days} days.`);
  }

  function recordActionEvent(name: ActionEvent["name"], targetId: string, properties: ActionEvent["properties"] = {}) {
    const names: ProductEventName[] = [name];
    if (name === "application_created") { names.push("opportunity_saved"); if (!applications.length) names.push("first_opportunity_added"); }
    if (name === "contact_created" && !contacts.length) names.push("first_contact_added");
    if (name === "application_action_completed") names.push("recommendation_completed");
    if (name === "application_updated") { const prior = applications.find(item => item.id === targetId); if (properties.status === "Applied" && prior?.status !== "Applied") names.push("marked_applied"); if (properties.status === "Interview" && prior?.status !== "Interview") names.push("interview_recorded"); }
    const occurredAt = new Date().toISOString();
    const safeProperties = privateEventProperties({ ...properties, sessionId: productSessionRef.current });
    const duplicateDraftEdit = name === "message_draft_edited"
      && lastProductEventRef.current?.name === name
      && lastProductEventRef.current.targetId === targetId;
    if (!duplicateDraftEdit) names.forEach((eventName) => emitProductEvent(eventName, safeProperties));
    lastProductEventRef.current = { name, targetId };
    setActionEvents((events) => name === "message_draft_edited" && events.at(-1)?.name === name && events.at(-1)?.targetId === targetId ? events : [...events.slice(-500 + names.length), ...names.map(eventName => ({ id: makeId("event"), name: eventName, targetId, occurredAt, properties: safeProperties }))]);
  }

  function selectUsageGoal(value: UserProfile["usageIntent"]) {
    const usageIntent = normalizeUsageIntent(value);
    setUserProfile((current) => ({ ...current, usageIntent }));
    recordActionEvent("intent_selected", "workspace", { intent: usageIntent });
    setNotice(language === "he" ? "CARVIO יתעדף הזדמנויות ופעולות שמתאימות למטרה הזו." : "CARVIO will prioritize opportunities and actions that fit this goal.");
  }

  function applyQuickUpdate(patch: Partial<QuickUpdateDraft>) {
    if (!quickUpdateId) return;
    if (patch.status) recordActionEvent("application_updated", quickUpdateId, { status: patch.status });
    const application = applications.find((item) => item.id === quickUpdateId);
    const actionPatch = application && patch.status ? captureStageChange(application, patch.status, language) : {};
    setQuickUpdateDraft((current) => current ? { ...current, ...actionPatch, ...patch } : current);
    setApplications((items) => items.map((item) => item.id === quickUpdateId ? {
      ...item,
      ...(patch.status ? captureStageChange(item, patch.status, language) : {}),
      ...patch,
      ...(patch.nextStep !== undefined ? { captureNextStepEdited: true } : {}),
      ...(patch.status === "Applied" && !item.appliedDate ? { appliedDate: new Date().toISOString().slice(0, 10) } : {}),
      lastActivityAt: new Date().toISOString(),
    } : item));
  }

  function addTimelineEvent(application: Application) {
    if (!timelineDraft.name.trim()) {
      setNotice(language === "he" ? "יש לבחור או לכתוב שם לשלב." : "Choose or enter a stage name.");
      return;
    }
    const stage: ProcessStage = { id: makeId("stage"), name: timelineDraft.name.trim(), date: timelineDraft.dateTime.slice(0, 10), dateTime: timelineDraft.dateTime, trafficLight: timelineDraft.trafficLight, note: timelineDraft.note.trim(), nextTask: timelineDraft.nextTask.trim() };
    setApplications((items) => items.map((item) => item.id === application.id ? { ...item, processStages: [...item.processStages, stage], ...(timelineDraft.nextTask.trim() ? { nextStep: timelineDraft.nextTask.trim() } : {}), lastActivityAt: new Date().toISOString() } : item));
    setTimelineDraft({ name: "Recruiter screen", dateTime: "", trafficLight: "none", note: "", nextTask: "" });
    setNotice(language === "he" ? "האירוע נוסף לציר הזמן." : "Timeline event added.");
  }

  function openContactForApplication(application: Application) {
    setContactNameError("");
    setEditingContactId(null);
    // This path is an explicit "Add and link" choice; the job title isn't the person's title.
    setContactDraft({ ...emptyContact, company: application.company, linkedApplicationId: application.id });
    setShowContactDetails(false);
    setShowContactModal(true);
  }

  // Manual role for interview practice: adds one new application, never edits existing ones.
  function createPracticeRole(input: { role: string; company: string; text: string }) {
    const lines = input.text.split(/\n+/).map((line) => line.trim()).filter(Boolean);
    const extracted = extractJobRequirements(input.text);
    const requirements = (extracted.length ? extracted : lines.length > 0 && lines.every((line) => line.length <= 200) ? splitRequirementText(input.text) : []).join("\n");
    const created = normalizeApplication({
      ...emptyApplication,
      id: makeId("app"),
      role: input.role,
      company: input.company || (language === "he" ? "ללא חברה" : "No company"),
      status: "Considering",
      source: language === "he" ? "הוקלד ידנית להכנה לראיון" : "Typed manually for interview practice",
      jobDescription: input.text,
      requirements,
      requirementEvidence: syncRequirementEvidence(requirements, []),
    });
    setApplications((items) => [created, ...items]);
    recordActionEvent("application_created", created.id, { company: created.company, status: created.status });
    setNotice(language === "he" ? "המשרה נשמרה ברשימת המועמדויות ונפתחה להכנה." : "Role saved to your applications and opened for preparation.");
    openInterviewPreparation(created);
  }

  function openInterviewPreparation(application: Application, from: "tool" | "workspace" = "tool") {
    emitProductEvent("career_tool_opened", {method:"interview"});
    setInterviewPrepFromWorkspace(from === "workspace");
    setWorkspaceApplicationId(null);
    setInterviewPrepApplicationId(application.id);
    const initial = initialInterviewPreparation(application, { ...emptyApplication.interviewPreparation, ...application.interviewPreparation }, language);
    // 80/20: build the brief from saved data right away. It is a draft to edit; an existing saved brief is never replaced.
    const cvText = (application.linkedResumeId ? resumes.find(item => item.id === application.linkedResumeId)?.extractedText : "") || (resumes.find(item => item.id === selectedResumeId)?.extractedText || "") || (resumes.length === 1 ? resumes[0].extractedText : "") || resumeText || "";
    { if (initial.quickBrief) setInterviewPreparationDraft(initial); else { const autoBrief = buildInterviewQuickBrief(application, userProfile, initial.quickKind || "General", initial.quickLanguage || language, cvText); setInterviewPreparationDraft({ ...initial, quickKind: initial.quickKind || "General", quickLanguage: initial.quickLanguage || language, quickBriefLanguage: initial.quickLanguage || language, quickBrief: autoBrief, quickBriefAutoText: autoBrief }); } }
  }

  // Changing type or language refreshes the brief only while it is still the untouched automatic draft. Edited briefs are never replaced.
  function updateQuickInterviewChoice(application: Application, patch: { quickKind?: InterviewKind; quickLanguage?: "he" | "en" }) {
    setInterviewPreparationDraft(current => {
      const next = { ...current, ...patch };
      if (!current.quickBrief || current.quickBrief !== current.quickBriefAutoText) return next;
      const cvText = (application.linkedResumeId ? resumes.find(item => item.id === application.linkedResumeId)?.extractedText : "") || (resumes.length === 1 ? resumes[0].extractedText : "") || resumeText || "";
      const kind = next.quickKind || "General";
      const lang = next.quickLanguage || language;
      const brief = buildInterviewQuickBrief(application, userProfile, kind, lang, cvText);
      return { ...next, quickKind: kind, quickLanguage: lang, quickBriefLanguage: lang, quickBrief: brief, quickBriefAutoText: brief };
    });
  }

  function addInterviewSuggestion(suggestion: ReturnType<typeof interviewSuggestions>[number]) {
    setInterviewPreparationDraft(current => ({
      ...current,
      [suggestion.field]: appendInterviewSuggestion(current[suggestion.field], suggestion.text),
    }));
    // The target is below the cards, often outside the visible modal area.
    // Reveal it even when automatic filling already added this suggestion.
    window.requestAnimationFrame(() => {
      const field = document.getElementById(`interview-preparation-${suggestion.field}`) as HTMLTextAreaElement | null;
      if (!field) return;
      field.scrollIntoView({ block: "center" });
      field.focus({ preventScroll: true });
      const start = field.value.indexOf(suggestion.text);
      if (start >= 0) field.setSelectionRange(start, start + suggestion.text.length);
    });
  }

  function saveInterviewPreparation(openThankYou = false) {
    if (!interviewPrepApplicationId) return;
    const application = applications.find((item) => item.id === interviewPrepApplicationId);
    const savedPreparation = { ...interviewPreparationDraft, updatedAt: new Date().toISOString() };
    setApplications((items) => items.map((item) => item.id === interviewPrepApplicationId ? {
      ...item,
      interviewPreparation: savedPreparation,
      ...(savedPreparation.followUpAction.trim() ? { nextStep: savedPreparation.followUpAction.trim() } : {}),
      ...(savedPreparation.followUpDue ? { nextStepDue: savedPreparation.followUpDue, trafficLight: "yellow" as TrafficLight } : {}),
      lastActivityAt: savedPreparation.updatedAt,
    } : item));
    setInterviewPrepApplicationId(null);
    if (openThankYou && application) {
      openThankYouForApplication({ ...application, interviewPreparation: savedPreparation });
      setNotice(language === "he" ? "הסיכום נשמר והועבר לטיוטת תודה לעריכה." : "Debrief saved and handed to an editable thank-you draft.");
      return;
    }
    if (interviewPrepFromWorkspace) setWorkspaceApplicationId(interviewPrepApplicationId);
    setNotice(language === "he" ? "הכנת הראיון נשמרה בתוך המועמדות." : "Interview preparation saved to this application.");
  }

  async function prefillCvRequirements(application: Application) {
    if (!application.jobUrl || hasSavedJobText(application)) return;
    try {
      const response = await fetch("/api/job-availability", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ url: application.jobUrl }),
      });
      if (!response.ok) return;
      const result: Availability = await response.json();
      const description = result.status === "published" ? result.details?.jobDescription : undefined;
      if (typeof description !== "string") return;
      setApplications(items => items.map(item =>
        item.id === application.id && item.jobUrl === application.jobUrl
          ? withFetchedJobDescription(item, description) : item));
    } catch { /* The job editor remains available for manual paste. */ }
  }

  function openCvSupport(application: Application, preserveDraft = false) {
    emitProductEvent("career_tool_opened", {method:"cv"});
    if (!preserveDraft && !replaceRewriteDraft("")) return;
    setWorkspaceApplicationId(null);
    setCvEvidenceApplicationId(application.id);
    try { sessionStorage.setItem("carvio.cv-job-hint.v1", JSON.stringify({ applicationId: application.id })); } catch { /* Keep the evidence panel usable when session storage is unavailable. */ }
    void prefillCvRequirements(application);
    if (application.linkedResumeId) { const linkedResume = resumes.find(item => item.id === application.linkedResumeId); if (linkedResume) selectResume(linkedResume); }
    setExpandedTools((current) => ({ ...current, cv: true, interview: false, offer: false, studio: false, social: false }));
    navigateToSection("cv-lab");
    setNotice(language === "he" ? "המשרה נבחרה במיפוי הראיות. הדביקו או בחרו קורות חיים לבדיקה." : "Role selected in the evidence mapping. Paste or select a CV to review.");
  }

  function openOfferDecision(application: Application) {
    setWorkspaceApplicationId(null);
    setOfferDecisionApplicationId(application.id);
    const readiness = offerReadiness(application, language);
    const offer = application.offerDetails;
    const expectationLine = application.salary.trim()
      ? `${application.salaryCurrency} ${application.salary.trim()}`
      : (language === "he" ? "לא נשמר" : "Not saved");
    const offerSalaryLine = offer.baseSalary.trim() ? `${offer.currency} ${offer.baseSalary.trim()}` : (language === "he" ? "לא נשמר" : "Not saved");
    const negotiationLines = offer.negotiationTopics
      .filter((item) => item.status !== "Not discussed" || item.target.trim() || item.outcome.trim())
      .map((item) => language === "he"
        ? `• ${negotiationTopicLabel(item.topic, language)} — ${negotiationStatusLabel(item.status, language)}\n  מקורי: ${item.original || "לא נשמר"} | יעד: ${item.target || "לא נשמר"} | תוצאה: ${item.outcome || "טרם נקבעה"}`
        : `• ${negotiationTopicLabel(item.topic, language)} — ${negotiationStatusLabel(item.status, language)}\n  Original: ${item.original || "Not saved"} | Target: ${item.target || "Not saved"} | Outcome: ${item.outcome || "Not decided"}`)
      .join("\n");
    setOfferDecisionDraft(offer.decisionBrief ?? (language === "he"
      ? `מסמך החלטה על הצעה · ${application.role} ב־${application.company}\n\nתנאי הצעה מאומתים\n• שכר בסיס: ${offerSalaryLine}\n• בונוס: ${offer.bonus || "לא נשמר"}\n• הון / מניות: ${offer.equity || "לא נשמר"}\n• הטבות: ${offer.benefits || "לא נשמר"}\n• תפקיד או דרגה: ${offer.titleLevel || "לא נשמר"}\n• תאריך התחלה: ${offer.startDate ? formatDate(language, offer.startDate) : "לא נשמר"}\n• מועד החלטה רשמי: ${offer.responseDeadline ? formatDate(language, offer.responseDeadline) : "לא נשמר"}\n• מודל עבודה מאומת: ${offer.workModel || "לא נשמר"}\n\nציפיות והקשר — לא תנאי הצעה\n• ציפיית שכר: ${expectationLine}\n• טווח החברה: ${application.budgetRange || "לא נשמר"}\n\nמעקב משא ומתן\n${negotiationLines || "• עדיין לא תועדו נושאים למשא ומתן."}\n\nהחלטה\n• סטטוס: ${offerDecisionLabel(offer.decisionOutcome, language)}\n• תאריך: ${offer.decisionDate ? formatDate(language, offer.decisionDate) : "לא נשמר"}\n• נימוק: ${offer.decisionReason || "לא נשמר"}\n\nמידע שחסר לפני החלטה\n${readiness.missingLabels.length ? readiness.missingLabels.map((item) => `• ${item}`).join("\n") : "• הפרטים המרכזיים נשמרו. עדיין יש לאמת אותם מול ההצעה הכתובה."}\n\nמה חשוב לי בהחלטה\n1. התפתחות מקצועית:\n2. מנהל/ת וצוות:\n3. תוכן התפקיד והשפעה:\n4. שכר והטבות:\n5. גמישות ואיזון:\n\nשאלות לשיחה או למשא ומתן\n• כיצד מוגדרת הצלחה ב־90 הימים הראשונים?\n• מה כולל מבנה השכר וההטבות המלא?\n• מהו טווח הגמישות לגבי שכר, דרגה, תאריך התחלה ומודל עבודה?\n• האם אפשר לקבל את כל התנאים והמועד להחלטה בכתב?\n\nבדיקת מציאות\n• יש לאמת את כל התנאים מול ההצעה הרשמית לפני החלטה.\n• אומת לאחרונה: ${offer.verifiedAt ? formatDate(language, offer.verifiedAt) : "לא תועד אימות"}\n\nהערות קיימות\n${application.notes || "אין עדיין הערות."}`
      : `OFFER DECISION BRIEF · ${application.role} at ${application.company}\n\nVERIFIED OFFER TERMS\n• Base salary: ${offerSalaryLine}\n• Bonus: ${offer.bonus || "Not saved"}\n• Equity: ${offer.equity || "Not saved"}\n• Benefits: ${offer.benefits || "Not saved"}\n• Title or level: ${offer.titleLevel || "Not saved"}\n• Start date: ${offer.startDate ? formatDate(language, offer.startDate) : "Not saved"}\n• Official response deadline: ${offer.responseDeadline ? formatDate(language, offer.responseDeadline) : "Not saved"}\n• Confirmed work model: ${offer.workModel || "Not saved"}\n\nEXPECTATIONS & CONTEXT — NOT OFFER TERMS\n• Salary expectation: ${expectationLine}\n• Company range: ${application.budgetRange || "Not saved"}\n\nNEGOTIATION TRACKER\n${negotiationLines || "• No negotiation topics tracked yet."}\n\nDECISION\n• Status: ${offerDecisionLabel(offer.decisionOutcome, language)}\n• Date: ${offer.decisionDate ? formatDate(language, offer.decisionDate) : "Not saved"}\n• Reason: ${offer.decisionReason || "Not saved"}\n\nMISSING BEFORE A DECISION\n${readiness.missingLabels.length ? readiness.missingLabels.map((item) => `• ${item}`).join("\n") : "• The core details are saved. Verify them against the written offer."}\n\nWHAT MATTERS TO ME\n1. Growth and learning:\n2. Manager and team:\n3. Scope and impact:\n4. Compensation and benefits:\n5. Flexibility and balance:\n\nQUESTIONS FOR THE OFFER OR NEGOTIATION CALL\n• What would success look like in the first 90 days?\n• What is included in the full compensation and benefits package?\n• Where is there flexibility on compensation, level, start date, or work model?\n• Can I receive all terms and the decision deadline in writing?\n\nREALITY CHECK\n• Verify every term against the official written offer before deciding.\n• Last verified: ${offer.verifiedAt ? formatDate(language, offer.verifiedAt) : "No verification recorded"}\n\nSAVED NOTES\n${application.notes || "No notes saved yet."}`));
    setExpandedTools((current) => ({ ...current, offer: true, interview: false, cv: false, studio: false, social: false }));
    navigateToSection("offer-decision");
    setNotice(language === "he" ? "נוצר מסמך החלטה המבוסס רק על פרטי ההצעה ששמרתם." : "Decision brief created only from the offer details you saved.");
  }

  function saveInboxJob(item: JobInboxItem, alreadyApplied = false) {
    const exists = applications.some((application) => application.company.toLowerCase() === item.company.toLowerCase() && application.role.toLowerCase() === item.role.toLowerCase());
    if (exists) {
      setNotice(language === "he" ? "המשרה כבר נמצאת במועמדויות." : "This role is already in Applications.");
      return;
    }
    setApplications((items) => [{
      ...normalizeApplication({
        id: makeId("app"),
        company: item.company,
        role: item.role,
        location: item.location,
        source: item.source,
        jobUrl: item.url,
        status: alreadyApplied ? "Applied" : "Considering",
        appliedDate: alreadyApplied ? new Date().toISOString().slice(0, 10) : "",
        nextStep: alreadyApplied ? "Plan follow-up" : "Review and decide whether to apply",
        trafficLight: "none",
      }),
    }, ...items]);
    setNotice(alreadyApplied ? (language === "he" ? "נשמר כמשרה שהוגשה." : "Saved as applied.") : (language === "he" ? "נשמר במועמדויות לבדיקה." : "Saved to Applications for review."));
  }

  function openNewApplication() {
    setApplicationValidationAttempted(false);
    setEditingApplicationId(null);
    setApplicationDraft(emptyApplication);
    setShowApplicationDetails(false);
    setShowApplicationModal(true);
  }

  function openEditApplication(application: Application) {
    setApplicationValidationAttempted(false);
    setEditingApplicationId(application.id);
    const { id: _id, ...draft } = application;
    void _id;
    setApplicationDraft(draft);
    setShowApplicationDetails(true);
    setShowApplicationModal(true);
  }

  function openReadinessItem(application: Application, target: ReadinessTarget) {
    setWorkspaceApplicationId(null);
    openEditApplication(application);
    window.setTimeout(() => {
      const fallbackTarget = target === "evidence" ? "requirements" : target;
      const field = document.getElementById(`application-${target}`) || document.getElementById(`application-${fallbackTarget}`);
      field?.focus();
      field?.scrollIntoView({ behavior: window.matchMedia("(prefers-reduced-motion: reduce)").matches ? "auto" : "smooth", block: "center" });
    }, 80);
  }

  function openApplyReadinessItem(application: Application, target: ApplyReadinessTarget) {
    if (target === "contact") {
      setWorkspaceApplicationId(null);
      openContactForApplication(application);
      return;
    }
    openReadinessItem(application, target);
  }

  function markApplicationApplied(application: Application) {
    const now = new Date();
    const followUp = new Date(now);
    followUp.setDate(followUp.getDate() + 7);
    setApplications((items) => items.map((item) => item.id === application.id ? {
      ...item,
      status: "Applied",
      appliedDate: item.appliedDate || now.toISOString().slice(0, 10),
      nextStep: language === "he" ? "מעקב לאחר ההגשה" : "Follow up after applying",
      nextStepDue: followUp.toISOString().slice(0, 10),
      lastActivityAt: now.toISOString(),
    } : item));
    recordActionEvent("application_created", application.id, { sourceType: "apply_readiness" });
    setWorkspaceApplicationId(null);
    setNotice(language === "he" ? "ההגשה תועדה ונקבעה תזכורת מעקב לעוד שבוע." : "Application recorded with a follow-up reminder in one week.");
  }

  function closeApplicationBeforeApplying(application: Application) {
    const confirmed = window.confirm(language === "he" ? "להעביר את ההזדמנות לסגורות כ־Withdrawn? היא תישאר בהיסטוריה." : "Move this opportunity to Closed as Withdrawn? It will remain in your history.");
    if (!confirmed) return;
    setApplications((items) => items.map((item) => item.id === application.id ? { ...item, status: "Withdrawn", nextStep: "", nextStepDue: "", lastActivityAt: new Date().toISOString() } : item));
    setWorkspaceApplicationId(null);
    setNotice(language === "he" ? "ההזדמנות הועברה לסגורות ונשמרה בהיסטוריה." : "Opportunity moved to Closed and kept in history.");
  }

  function saveApplication(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setApplicationValidationAttempted(true);
    const missing = !applicationDraft.company.trim() ? "company" : !applicationDraft.role.trim() ? "role" : "";
    if (missing) { document.getElementById(`application-${missing}`)?.focus(); return; }
    const previousApplication = editingApplicationId ? applications.find((item) => item.id === editingApplicationId) || null : null;
    if (!editingApplicationId && applicationDraft.capturedAt && openExistingCapture(applicationDraft.jobUrl)) {
      setShowApplicationModal(false);
      return;
    }
    const savedApplication = normalizeApplication({
      ...applicationDraft,
      ...captureStageChange(applicationDraft, applicationDraft.status, language),
      id: editingApplicationId || makeId("app"),
      appliedDate: applicationDraft.capturedAt && applicationDraft.status === "Applied" && !applicationDraft.appliedDate
        ? new Date().toISOString().slice(0, 10) : applicationDraft.appliedDate,
      lastActivityAt: new Date().toISOString(),
    });
    const closureOutcome = savedApplication.offerDetails.decisionOutcome;
    const decisionChanged = previousApplication
      ? previousApplication.offerDetails.decisionOutcome !== closureOutcome
      : closureOutcome !== "Undecided";
    if (decisionChanged && closureOutcome !== "Undecided") {
      const confirmed = window.confirm(language === "he"
        ? `${offerDecisionLabel(closureOutcome, language)} עבור ${savedApplication.role} ב־${savedApplication.company}. לעדכן גם את סטטוס המועמדות והפעולה הבאה?`
        : `${offerDecisionLabel(closureOutcome, language)} for ${savedApplication.role} at ${savedApplication.company}. Update the application status and next action too?`);
      if (!confirmed) return;
      const today = new Date().toISOString().slice(0, 10);
      if (!savedApplication.offerDetails.decisionDate && closureOutcome !== "More time requested") savedApplication.offerDetails.decisionDate = today;
      if (closureOutcome === "Accepted") {
        savedApplication.status = "Accepted";
        savedApplication.trafficLight = "green";
        savedApplication.nextStep = "";
        savedApplication.nextStepDue = "";
      } else if (closureOutcome === "Declined") {
        savedApplication.status = "Withdrawn";
        savedApplication.trafficLight = "none";
        savedApplication.nextStep = "";
        savedApplication.nextStepDue = "";
      } else if (closureOutcome === "More time requested") {
        const baseDate = savedApplication.offerDetails.responseDeadline
          ? new Date(`${savedApplication.offerDetails.responseDeadline}T12:00:00`)
          : new Date();
        baseDate.setDate(baseDate.getDate() + 3);
        savedApplication.status = "Offer";
        savedApplication.nextStep = language === "he" ? "מעקב אחר אישור הארכת מועד ההחלטה" : "Follow up on the decision-deadline extension";
        savedApplication.nextStepDue = baseDate.toISOString().slice(0, 10);
      }
      if (closureOutcome === "Accepted" || closureOutcome === "Declined") {
        const stageName = closureOutcome === "Accepted" ? "Offer accepted" : "Offer declined";
        if (!savedApplication.processStages.some((stage) => stage.name === stageName)) savedApplication.processStages.push({ id: makeId("stage"), name: stageName, date: savedApplication.offerDetails.decisionDate || today, trafficLight: closureOutcome === "Accepted" ? "green" : "none", note: savedApplication.offerDetails.decisionReason, nextTask: "" });
      }
    }
    if (savedApplication.status === "Offer" && savedApplication.offerDetails.responseDeadline && !savedApplication.nextStepDue) {
      savedApplication.nextStepDue = savedApplication.offerDetails.responseDeadline;
    }
    if (editingApplicationId) {
      setApplications((items) => items.map((item) => item.id === editingApplicationId ? savedApplication : item));
      recordActionEvent("application_updated", savedApplication.id, { company: savedApplication.company, status: savedApplication.status });
      if (decisionChanged && closureOutcome !== "Undecided") {
        setOfferClosureUndo(previousApplication);
        setNotice(language === "he" ? "ההחלטה נשמרה ומחזור החיים עודכן. אפשר לבטל כעת." : "Decision saved and application lifecycle updated. You can undo now.");
      } else {
        setNotice(language === "he" ? "המועמדות עודכנה." : "Application updated.");
      }
    } else {
      setApplications((items) => [savedApplication, ...items]);
      recordActionEvent("application_created", savedApplication.id, { company: savedApplication.company, status: savedApplication.status });
      setNotice(language === "he" ? "המועמדות נוספה — צעד אחד ברור קדימה." : "Application added — one clear step forward.");
    }
    if(!editingApplicationId&&!demoMode&&!cloudAccountStatus.email&&(applications.length===0||secondSaveNudgeDue(applications.length))&&savedJobListingUrl(savedApplication.jobUrl)){if(applications.length===1){try{localStorage.setItem("carvio.second-save-nudge.v1","1");}catch{/* nudge may repeat */}}setSaveInviteCount(applications.length+1);setFirstSaveInviteId(savedApplication.id);}
    setShowApplicationModal(false);
    if (!editingApplicationId && savedApplication.capturedAt) finishCapturedSave(savedApplication);
    if ((editingApplicationId || !savedApplication.capturedAt) && savedApplication.status === "Rejected" && !recoveryEntries.some((entry) => entry.applicationId === savedApplication.id)) {
      window.setTimeout(() => setRecoveryApplication(savedApplication), 250);
    }
  }

  function undoOfferClosure() {
    if (!offerClosureUndo) return;
    setApplications((items) => items.map((item) => item.id === offerClosureUndo.id ? offerClosureUndo : item));
    recordActionEvent("application_updated", offerClosureUndo.id, { company: offerClosureUndo.company, status: offerClosureUndo.status });
    setOfferClosureUndo(null);
    setNotice(language === "he" ? "השינוי בוטל והמועמדות חזרה למצבה הקודם." : "Change undone and the application was restored.");
  }

  function updateApplicationStatus(application: Application, status: ApplicationStatus) {
    if (status === "Accepted" && application.status !== "Accepted") {
      const confirmed = window.confirm(language === "he" ? `לסמן שההצעה עבור ${application.role} ב־${application.company} התקבלה ולסגור את הפעולות הפתוחות?` : `Mark the ${application.role} offer at ${application.company} as accepted and close open actions?`);
      if (!confirmed) return;
    }
    const updated: Application = {
      ...application,
      ...captureStageChange(application, status, language),
      status,
      lastActivityAt: new Date().toISOString(),
      ...(status === "Applied" && !application.appliedDate ? { appliedDate: new Date().toISOString().slice(0, 10) } : {}),
      ...(status === "Accepted" ? {
        trafficLight: "green" as TrafficLight,
        nextStep: "",
        nextStepDue: "",
        offerDetails: { ...application.offerDetails, decisionOutcome: "Accepted", decisionDate: application.offerDetails.decisionDate || new Date().toISOString().slice(0, 10) },
      } : {}),
    };
    setApplications((items) => items.map((item) => item.id === application.id ? updated : item));
    recordActionEvent("application_updated", application.id, { status });
    if (status === "Accepted") setOfferClosureUndo(application);
    setNotice(status === "Interview" ? `${application.company} moved to Interview — take a moment to celebrate 🎉` : status === "Offer" ? `An offer from ${application.company} — what a milestone! ✨` : status === "Accepted" ? (language === "he" ? `ההצעה מ־${application.company} התקבלה — מזל טוב! אפשר לבטל את השינוי כעת.` : `Offer from ${application.company} accepted—congratulations! You can undo now.`) : `${application.company} moved to ${status}.`);
    if (status === "Rejected" && application.status !== "Rejected" && !recoveryEntries.some((entry) => entry.applicationId === application.id)) {
      window.setTimeout(() => setRecoveryApplication(updated), 250);
    }
  }

  function openNewContact() {
    setContactNameError("");
    setEditingContactId(null);
    setContactDraft(emptyContact);
    setShowContactDetails(false);
    setShowContactModal(true);
  }

  function openEditContact(contact: Contact, focusDueDate = false) {
    setContactNameError("");
    setEditingContactId(contact.id);
    const { id: _id, ...draft } = contact;
    void _id;
    setContactDraft(draft);
    setShowContactDetails(false);
    setShowContactModal(true);
    if (focusDueDate) window.setTimeout(() => document.getElementById("contact-next-action-due")?.focus(), 50);
  }

  function saveContact(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!contactDraft.name.trim()) {
      setContactNameError(language === "he" ? "יש להזין שם איש קשר." : "Enter the contact’s name.");
      const input = event.currentTarget.elements.namedItem("contactName") as HTMLInputElement | null;
      input?.setCustomValidity(language === "he" ? "יש להזין שם איש קשר." : "Enter the contact’s name.");
      input?.reportValidity();
      input?.focus();
      return;
    }
    const contactId = editingContactId || makeId("contact");
    const savedContact = normalizeContact({ ...contactDraft, id: contactId });
    if (editingContactId) {
      setContacts((items) => items.map((item) => item.id === editingContactId ? savedContact : item));
      recordActionEvent("contact_updated", savedContact.id, { company: savedContact.company, relationship: savedContact.relationship });
      setNotice(language === "he" ? "איש הקשר עודכן." : "Contact updated.");
    } else {
      setContacts((items) => [savedContact, ...items]);
      recordActionEvent("contact_created", savedContact.id, { company: savedContact.company, relationship: savedContact.relationship });
      setNotice(language === "he" ? "איש הקשר נוסף ל־Networking." : "Contact added to Networking.");
    }
    if (!editingContactId && !savedContact.linkedApplicationId) {
      setContactQuery("");
      setContactHealthFilter("all");
      setContactMeetingFilter("all");
      switchView("networking");
    }
    const previousLink = contacts.find((item) => item.id === savedContact.id)?.linkedApplicationId;
    setApplications((items) => items.map((item) => item.id === savedContact.linkedApplicationId || item.id === previousLink ? { ...item, linkedContactIds: linkContactIds(item.linkedContactIds, savedContact.id, item.id === savedContact.linkedApplicationId) } : item));
    setShowContactModal(false);
  }

  function deleteContact(contact: Contact) {
    if (window.confirm(`Delete ${contact.name} from your contacts?`)) {
      setContacts((items) => items.filter((item) => item.id !== contact.id));
      setNotice("Contact deleted.");
    }
  }

  async function uploadResumes(files: FileList | null) {
    if (!files?.length) return;
    const available = 6 - resumes.length;
    if (available <= 0) {
      setNotice("You can keep up to 6 CV versions in the pilot.");
      return;
    }
    const selected = Array.from(files).slice(0, available);
    setResumeProcessing(true);
    setResumeText("");
    const additions = await Promise.all(selected.map(async (file) => {
      let extractedText = "";
      let readState: NonNullable<ResumeFile["readState"]> = "empty";
      if (file.size > 10_000_000) readState = "too-large";
      else if (!/\.(pdf|docx|txt|md|rtf|csv)$/i.test(file.name) && !file.type.startsWith("text/")) readState = "unsupported";
      else {
        try { extractedText = await extractResumeText(file); readState = extractedText.trim() ? "ready" : "empty"; } catch { readState = "error"; }
      }
      return { id: makeId("resume"), name: file.name, size: file.size, type: file.type || "Unknown type", addedAt: new Date().toISOString(), extractedText, readState } satisfies ResumeFile;
    }));
    setResumeProcessing(false);
    setResumes((items) => [...items, ...additions]);
    const first = additions[0];
    if (first) {
      setSelectedResumeId(first.id);
      setResumeText(first.extractedText.slice(0, 30000));
    }
    const ready = additions.filter((item) => item.extractedText).length;
    setNotice(ready ? `${ready} CV ${ready === 1 ? "version is" : "versions are"} ready for review` : "CV saved. This file needs editable text or a non-scanned PDF for an automatic review.");
  }

  function savePastedResume() {
    const text = resumeText.trim();
    if (!text || !hydrated) return;
    if (text.length > 30000) {
      setNotice(language === "he" ? "הטקסט ארוך מדי לשמירה. קצרו אותו ל־30,000 תווים." : "CV text exceeds 30,000 characters. Shorten it before saving.");
      return;
    }
    const existing = resumes.find(item => item.extractedText === text);
    if (existing) { selectResume(existing); return; }
    if (resumes.length >= 6) {
      setNotice(language === "he" ? "ניתן לשמור עד שש גרסאות. הסירו גרסה לפני שמירה נוספת." : "You can save up to six versions. Remove a version before saving another.");
      return;
    }
    const entry: ResumeFile = { id: makeId("resume"), name: language === "he" ? "קורות חיים – טקסט מודבק" : "CV – pasted text", size: new Blob([text]).size, type: "text/plain", addedAt: new Date().toISOString(), extractedText: text, readState: "ready" };
    const next = [...resumes, entry];
    try { workspaceStorage().setItem(RESUMES_KEY, JSON.stringify(next)); }
    catch { setNotice(language === "he" ? "השמירה נכשלה. הטקסט נשאר פתוח לעריכה." : "Save failed. Your text remains open for editing."); return; }
    setResumes(next);
    selectResume(entry);
    setNotice(language === "he" ? "גרסת קורות החיים נשמרה." : "CV version saved.");
  }

  function selectResume(resume: ResumeFile) {
    setSelectedResumeId(resume.id);
    setResumeText(resume.extractedText || "");
  }

  function removeResume(resume: ResumeFile) {
    if (!window.confirm(`Remove ${resume.name} from Carvio? The original file on your device will not be deleted.`)) return;
    setResumes((items) => items.filter((item) => item.id !== resume.id));
    if (selectedResumeId === resume.id) {
      setSelectedResumeId(null);
      setResumeText("");
    }
    setNotice("CV version removed.");
  }

  function saveRewriteState(next: CvDraft) {
    if (!rewriteReady) return false;
    try {
      writeCvDraft(workspaceStorage(), next);
      setRewriteState(next);
      setRewriteStorageError(false);
      return true;
    } catch {
      setRewriteStorageError(true);
      return false;
    }
  }

  function replaceRewriteDraft(next: string, restoring = false) {
    if (!rewriteReady) return false;
    if (rewriteDraft.length && !window.confirm(language === "he"
      ? "להחליף את טיוטת קורות החיים הקיימת? עותק קודם אחד יישמר במכשיר ויהיה ניתן לשחזור גם לאחר רענון."
      : "Replace the existing CV draft? One previous copy will be saved on this device and can be restored after refresh.")) return false;
    return saveRewriteState(restoring ? { ...rewriteState, current: next, previous: rewriteDraft } : replaceCvDraft(rewriteState, next));
  }

  function restoreRewriteDraft() {
    if (rewriteState.previous === null) return;
    if (!replaceRewriteDraft(rewriteState.previous, true)) return;
    setNotice(language === "he" ? "העותק הקודם שוחזר." : "Previous draft restored.");
  }

  function createRewriteDraft() {
    const text = resumeText.trim();
    if (!text) {
      setNotice(language === "he" ? "הדביקו תחילה את טקסט קורות החיים." : "Paste your CV text first.");
      return;
    }
    if (!replaceRewriteDraft(cleanResumeDraft(text))) return;
    setNotice(language === "he" ? "נוצרה טיוטה נקייה מהטקסט המקורי." : "Clean draft created from your original text.");
  }

  function submitRecovery(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!recoveryApplication) return;
    const form = new FormData(event.currentTarget);
    const nextAction = String(form.get("nextAction") || "").trim() || (recoveryNeed === "I need a moment" ? "Take the rest of today without job-search pressure" : "Choose one small next step tomorrow");
    const entry: RecoveryEntry = {
      id: makeId("reset"),
      applicationId: recoveryApplication.id,
      company: recoveryApplication.company,
      role: recoveryApplication.role,
      need: recoveryNeed,
      whatWorked: String(form.get("whatWorked") || ""),
      learning: String(form.get("learning") || ""),
      outsideControl: String(form.get("outsideControl") || ""),
      nextAction,
      completedAt: new Date().toISOString(),
    };
    setRecoveryEntries((items) => [entry, ...items.filter((item) => item.applicationId !== entry.applicationId)]);
    setRecoveryApplication(null);
    setNotice("Your reset plan is saved. One step is enough for today 🌿");
  }

  function openRecovery(application?: Application) {
    const target = application || applications.find((item) => item.status === "Rejected" && !recoveryEntries.some((entry) => entry.applicationId === item.id)) || applications.find((item) => item.status === "Rejected");
    if (!target) {
      setNotice("Carvio Reset becomes available when a process is marked Rejected.");
      return;
    }
    const previous = recoveryEntries.find((entry) => entry.applicationId === target.id);
    setRecoveryNeed(previous?.need || "I need a moment");
    setRecoveryApplication(target);
  }

  function toggleSearchSkill(skill: string) {
    setSearchProfile((profile) => {
      const current = profile.skills.split(",").map((item) => item.trim()).filter(Boolean);
      const next = current.some((item) => item.toLowerCase() === skill.toLowerCase()) ? current.filter((item) => item.toLowerCase() !== skill.toLowerCase()) : [...current, skill];
      return { ...profile, skills: next.join(", ") };
    });
  }

  function updateSearchProfile(patch: Partial<SearchProfile>) {
    setSearchProfile((current) => patchSearchProfile(current, patch));
  }

  function updateSearchRole(role: string) {
    setSearchProfile((current) => changeSearchRole(current, role));
  }

  function publishWorkspaceSearch(snapshot:SearchProfile,method:"standard"|"broadened") {
    let transport:ReturnType<typeof workspaceSearchTransport>=null;
    if(process.env.NEXT_PUBLIC_CARVIO_ADVANCED_SEARCH_ANALYTICS_ENABLED==="true"&&browserAllowsAdvancedSearch(navigator)) {
      try { if(snapshot.lastSearchedAt) transport=workspaceSearchTransport({...snapshot,selection:null},snapshot.lastSearchedAt,crypto.randomUUID()); } catch { /* Optional analytics. */ }
    }
    emitProductEvent("search_submitted",{method},transport??undefined);
  }

  function runJobSearch() {
    const snapshot = Object.freeze(sanitizeSearchProfile({ ...searchProfile, filterRole: searchProfile.role, lastSearchedAt: new Date().toISOString() }));
    setSearchProfile(snapshot);
    setSubmittedSearchProfile(snapshot);
    setSearchOutcome("unreviewed");
    setOpenedSearchSource("");
    setSmartCaptureUrl("");
    setSmartCaptureError("");
    setShowSearchResults(true);
    // CARVIO generates outbound source links; it does not fetch job listings here.
    publishWorkspaceSearch(snapshot,"standard");
    emitProductEvent("search_sources_presented", { count: jobSearchSources(snapshot, language).length });
    setSearchStep(3);
    window.setTimeout(() => {
      const results = document.getElementById("search-results");
      results?.scrollIntoView({ behavior: window.matchMedia("(prefers-reduced-motion: reduce)").matches ? "auto" : "smooth", block: "start" });
      results?.focus({ preventScroll: true });
    }, 50);
  }

  function runBroadenedSearch() {
    const next = { ...broadenSearchProfile(searchProfile), filterRole: searchProfile.role, lastSearchedAt: new Date().toISOString() };
    setSearchProfile(next);
    setSubmittedSearchProfile(Object.freeze(next));
    setSearchOutcome("unreviewed");
    setOpenedSearchSource("");
    setSmartCaptureUrl("");
    setSmartCaptureError("");
    setShowSearchResults(true);
    publishWorkspaceSearch(next,"broadened");
    emitProductEvent("search_sources_presented", { count: jobSearchSources(next, language).length });
    setNotice(language === "he" ? "החיפוש המעודכן מוכן. שם התפקיד נשאר ללא שינוי." : "The updated search is ready. The target role remains unchanged.");
    window.setTimeout(() => document.getElementById("search-results")?.scrollIntoView({ behavior: window.matchMedia("(prefers-reduced-motion: reduce)").matches ? "auto" : "smooth", block: "start" }), 50);
  }

  function broadenSearchSafely() {
    if (searchProfile.datePosted !== "Any time") {
      const nextDate = nextSearchDateWindow(searchProfile.datePosted);
      updateSearchProfile({ datePosted: nextDate });
      setNotice(language === "he" ? `טווח הפרסום הורחב ל־${localizedSearchFilter(nextDate, language)}. התפקיד נשאר ללא שינוי.` : `Posting date expanded to ${nextDate.toLowerCase()}. The role is unchanged.`);
      return;
    }
    if (Number(searchProfile.radius) < 50) {
      updateSearchProfile({ radius: "50" });
      setNotice(language === "he" ? "הרדיוס הורחב ל־50 ק״מ. התפקיד נשאר ללא שינוי." : "Radius expanded to 50 km. The role is unchanged.");
      return;
    }
    if (searchProfile.seniority) {
      updateSearchProfile({ seniority: "" });
      setNotice(language === "he" ? "מסנן הדרגה הוסר. התפקיד נשאר ללא שינוי." : "Seniority removed. The role is unchanged.");
    }
  }

  function saveSearchAsApplication() {
    const source = resolvedSearch;
    setSearchTaskDraft({ role: source.role, location: source.location, action: language === "he" ? "בדיקת משרות מתאימות ושמירת המשרה המובילה" : "Review matching roles and save the strongest one", due: "" });
    setShowSearchTaskModal(true);
  }

  async function copySearchQuery(query: string) {
    try {
      await navigator.clipboard.writeText(query);
      setNotice(language === "he" ? "מילות החיפוש הועתקו. אפשר להדביק אותן בשדה החיפוש באתר המקור." : "Search keywords copied. You can paste them into the source's search field.");
    } catch {
      setNotice(language === "he" ? "הדפדפן חסם את ההעתקה. אפשר לסמן את השאילתה ולהעתיק ידנית." : "Your browser blocked copying. Select the query and copy it manually.");
    }
  }

  function openOutreachForApplication(application: Application, preserveDraft = false, contactOverride?: Contact) {
    emitProductEvent("career_tool_opened", {method:"outreach"});
    if (preserveDraft && messageContext?.applicationId) {
      applicationMessageDrafts.current.set(messageContext.applicationId, { profile: messageProfile, context: messageContext, body: generatedMessage, subject: messageSubjectDraft, provenance: draftProvenance, edited: draftManuallyEdited });
    }
    const savedDraft = preserveDraft ? applicationMessageDrafts.current.get(application.id) : null;
    if (savedDraft) {
      setMessageProfile(savedDraft.profile);
      setMessageContext(savedDraft.context);
      setGeneratedMessage(savedDraft.body);
      setMessageSubjectDraft(savedDraft.subject);
      setDraftProvenance(savedDraft.provenance);
      setDraftManuallyEdited(savedDraft.edited);
      setWorkspaceApplicationId(null);
      setExpandedTools(current => ({ ...current, studio: true }));
      navigateToSection("message-studio");
      return;
    }
    const linkedContact = contactOverride || linkedOutreachContact(application, contacts);
    const evidence = firstApplicationEvidence(application);
    // With no linked evidence, offer the saved CV line that best matches the role's requirements (verbatim, editable) instead of the generic summary.
    const cvForLine = (application.linkedResumeId ? resumes.find(item => item.id === application.linkedResumeId)?.extractedText : "") || (resumes.length === 1 ? resumes[0].extractedText : "") || "";
    const cvRequirementLine = evidence ? "" : (matchCvLines((application.requirements?.trim() ? splitRequirementText(application.requirements) : extractJobRequirements(application.jobDescription || "")).slice(0, 8), cvForLine)[0]?.line || "");
    const career = savedCareerMessageFields(userProfile, { role: application.role, evidence: evidence || cvRequirementLine });
    const recipientName = linkedContact?.name || application.contactName || "";
    const recipientEmail = linkedContact?.email || "";
    setWorkspaceApplicationId(null);
    setMessageProfile({
      ...emptyMessageProfile,
      recipientType: application.contactName || linkedContact ? "Recruiter" : "Hiring manager",
      intent: isSubmittedApplicationStatus(application.status) ? "Follow up after applying" : "Introduce myself",
      recipientName,
      recipientEmail,
      recipientRole: linkedContact?.role || "",
      relationship: linkedContact?.relationship || "",
      company: application.company,
      ...career,
    });
    setMessageContext({
      applicationLabel: `${application.role} · ${application.company}`,
      applicationId: application.id,
      contactId: linkedContact?.id,
      contactLabel: linkedContact?.name || application.contactName || "",
      loadedFields: [recipientName && "recipient", recipientEmail && "email", application.company && "company", career.role && "role", career.senderName && "sender", career.value && (evidence ? "evidence" : cvRequirementLine ? "CV line" : "career summary")].filter(Boolean) as string[],
    });
    setGeneratedMessage("");
    setMessageSubjectDraft("");
    setShowEmailHandoff(false);
    setExpandedTools((current) => ({ ...current, studio: true }));
    navigateToSection("message-studio");
  }

  function openOutreachForContact(contact: Contact, standalone = false) {
    const primaryLink = applications.find(application => application.id === contact.linkedApplicationId);
    const reverseLinks = applications.filter(application => application.linkedContactIds?.includes(contact.id));
    const linkedApplication = standalone ? undefined : primaryLink || (reverseLinks.length === 1 ? reverseLinks[0] : undefined);
    const relationship = contact.relationship.toLowerCase();
    const recipientType: MessageProfile["recipientType"] = /recruit/.test(relationship)
      ? "Recruiter"
      : /hiring|manager/.test(relationship)
        ? "Hiring manager"
        : /referr/.test(relationship)
          ? "Referral"
          : "Networking contact";
    const evidence = firstApplicationEvidence(linkedApplication);
    const company = linkedApplication?.company || "";
    const career = linkedApplication
      ? savedCareerMessageFields(userProfile, { role: linkedApplication.role, evidence })
      : { role: "", senderName: userProfile.name, value: "" };
    const nextAction = networkingOutreachAction(contact.nextAction, language);
    setMessageProfile({
      ...emptyMessageProfile,
      recipientType,
      intent: nextAction.intent || emptyMessageProfile.intent,
      recipientName: contact.name,
      recipientEmail: contact.email,
      recipientRole: contact.role,
      relationship: contact.relationship,
      standaloneContact: !linkedApplication,
      context: nextAction.context,
      company,
      ...career,
    });
    setMessageContext({
      applicationLabel: linkedApplication ? `${linkedApplication.role} · ${linkedApplication.company}` : "",
      applicationId: linkedApplication?.id,
      contactId: contact.id,
      contactLabel: contact.name,
      contactNextAction: contact.nextAction.trim(),
      contactGoalPending: !nextAction.intent,
      loadedFields: [contact.name && "recipient", contact.email && "email", company && "company", career.role && "role", career.senderName && "sender", career.value && (evidence ? "evidence" : "career summary")].filter(Boolean) as string[],
    });
    setGeneratedMessage("");
    setMessageSubjectDraft("");
    setShowEmailHandoff(false);
    setExpandedTools((current) => ({ ...current, studio: true, social: false, cv: false, interview: false, offer: false }));
    navigateToSection("message-studio");
  }

  function linkExistingContact(applicationId: string, contactId: string, linked: boolean) {
    setApplications((items) => items.map(item => item.id === applicationId ? { ...item, linkedContactIds: linkContactIds(item.linkedContactIds, contactId, linked) } : item));
    if (!linked) setContacts(items => items.map(item => item.id === contactId && item.linkedApplicationId === applicationId ? { ...item, linkedApplicationId: undefined } : item));
  }

  function saveAiEvidence(applicationId: string, text: string, requirementIds: string[]) {
    recordActionEvent("evidence_added", applicationId, { count: requirementIds.length });
    setApplications(items => items.map(item => item.id === applicationId ? { ...item, evidenceItems: [...(item.evidenceItems || []), { id: makeId("evidence"), applicationId, text, requirementIds }], requirementEvidence: item.requirementEvidence.map(requirement => requirement.id && requirementIds.includes(requirement.id) ? { ...requirement, evidence: [requirement.evidence, text].filter(Boolean).join("\n") } : requirement) } : item));
  }

  function updateEvidenceLinks(applicationId: string, evidenceId: string, requirementIds: string[]) {
    setApplications(items => items.map(item => item.id === applicationId ? { ...item, evidenceItems: relinkEvidence(item.evidenceItems || [], applicationId, evidenceId, requirementIds, item.requirementEvidence) } : item));
    setNotice(language === "he" ? "קישורי הראיה נשמרו. הראיה והערות קיימות נשמרו ללא שינוי." : "Evidence links saved. Evidence text and existing notes are unchanged.");
  }

  function openThankYouForApplication(application: Application) {
    const linkedContact = linkedOutreachContact(application, contacts);
    setWorkspaceApplicationId(null);
    setMessageProfile({
      ...emptyMessageProfile,
      recipientType: application.contactName || linkedContact ? "Recruiter" : "Hiring manager",
      intent: "Thank them",
      tone: "Warm & professional",
      recipientName: linkedContact?.name || application.contactName || "",
      recipientEmail: linkedContact?.email || "",
      recipientRole: linkedContact?.role || "",
      relationship: linkedContact?.relationship || "",
      company: application.company,
      role: application.role,
      senderName: userProfile.name,
      context: application.interviewPreparation.thankYouHighlight.trim(),
    });
    setMessageContext({
      applicationLabel: `${application.role} · ${application.company}`,
      applicationId: application.id,
      contactId: linkedContact?.id,
      contactLabel: linkedContact?.name || application.contactName || "",
      loadedFields: [application.company && "company", application.role && "role", (linkedContact?.name || application.contactName) && "recipient", linkedContact?.email && "email", application.interviewPreparation.thankYouHighlight.trim() && "interview highlight"].filter(Boolean) as string[],
    });
    setGeneratedMessage("");
    setMessageSubjectDraft("");
    setShowEmailHandoff(false);
    setExpandedTools((current) => ({ ...current, studio: true, interview: false, offer: false, cv: false, social: false }));
    navigateToSection("message-studio");
  }

  function executeNextBestAction(action: NextBestAction) {
    const application = action.applicationId ? applications.find((item) => item.id === action.applicationId) : null;
    const contact = action.contactId ? contacts.find((item) => item.id === action.contactId) : null;
    if (application && action.intent === "recover") { openRecovery(application); return; }
    if (application && action.id.startsWith("app-contact-")) { openContactForApplication(application); return; }
    if (application && action.intent === "message") { openOutreachForApplication(application); return; }
    if (application) { setWorkspaceApplicationId(application.id); return; }
    if (contact) { setContactQuery(contact.name); switchView("networking"); return; }
    navigateToSection(action.target);
  }

  function executeTodayPrimaryAction() {
    const action = nextBestActions[0];
    if ((!applications.length && !contacts.length) || action?.id === "healthy") {
      const target = goalAction(userProfile.usageIntent);
      if (target === "connection") openNewContact();
      else if (target === "target") setShowGoalTarget(true);
      else if (target === "scan") switchView("search");
      else openNewApplication();
      return;
    }
    if (primaryActionApplication && action?.id.startsWith("app-plan-")) { openEditApplication(primaryActionApplication); return; }
    if (action) { executeNextBestAction(action); return; }
    navigateToSection(homepageAction.target);
  }

  function dismissTodayRecommendation() {
    const action = nextBestActions[0];
    if (!action || action.id === "healthy") return;
    const reason = window.prompt(language === "he" ? "מה לא מתאים בהמלצה? (אופציונלי)" : "Why is this not useful? (optional)", "");
    if (reason === null) return;
    recordActionEvent("recommendation_dismissed", action.applicationId || action.contactId || "workspace");
    setUserProfile((current) => ({ ...current, dismissedRecommendations: [...(current.dismissedRecommendations || []).slice(-99), { key: recommendationKey(action), reason: reason.slice(0, 200) }] }));
    setShowTodayOverflow(false);
  }

  function markRecommendationHelpful(action: NextBestAction) {
    recordActionEvent("recommendation_helpful", action.applicationId || action.contactId || "workspace");
    if (action.id === nextBestActions[0]?.id) setShowTodayExplanation(false);
    setFocusExplanationId(null);
    setNotice(language === "he" ? "תודה — המשוב יעזור לנו לשפר את התעדוף." : "Thanks — your feedback will help improve prioritization.");
  }

  function openRecommendationExplanation(action: NextBestAction, location: "overview" | "focus") {
    recordActionEvent("recommendation_explanation_opened", action.applicationId || action.contactId || "workspace", { location });
    if (location === "overview") setShowTodayExplanation((current) => !current);
    else setFocusExplanationId((current) => current === action.id ? null : action.id);
  }

  function completeContactAction(contact: Contact) {
    setContacts(items => items.map(item => item.id === contact.id ? { ...item, nextAction: "", nextActionDue: "" } : item));
    recordActionEvent("recommendation_completed", contact.id);
  }

  function snoozeContactAction(contact: Contact, days: number) {
    const due = new Date();
    due.setDate(due.getDate() + days);
    setContacts(items => items.map(item => item.id === contact.id ? { ...item, nextActionDue: due.toISOString().slice(0, 10) } : item));
    setShowTodayOverflow(false);
  }

  function executeAttentionAction(action: NextBestAction) {
    const application = action.applicationId ? applications.find((item) => item.id === action.applicationId) || null : null;
    if (application && action.id.startsWith("app-plan-")) { openEditApplication(application); return; }
    executeNextBestAction(action);
  }

  function viewAllAttention() {
    const attentionActions = nextBestActions.slice(1);
    const contactsOnly = attentionActions.length > 0 && attentionActions.every((action) => action.contactId);
    if (contactsOnly) { switchView("networking"); return; }
    setApplicationStageFilter("all");
    switchView("applications");
  }

  function resolveStaleApplication(application: Application, resolution: "active" | "later" | "withdrawn") {
    const now = new Date();
    const later = new Date(now);
    later.setDate(later.getDate() + 7);
    setApplications((items) => items.map((item) => item.id !== application.id ? item : resolution === "withdrawn"
      ? { ...item, status: "Withdrawn", nextStep: "", nextStepDue: "", lastActivityAt: now.toISOString() }
      : resolution === "later"
        ? { ...item, nextStepDue: later.toISOString().slice(0, 10), lastActivityAt: now.toISOString(), trafficLight: "yellow" }
        : { ...item, nextStepDue: "", lastActivityAt: now.toISOString(), trafficLight: item.trafficLight === "red" ? "yellow" : item.trafficLight }));
    setNotice(resolution === "withdrawn"
      ? (language === "he" ? "התהליך נסגר כ־Withdrawn ונשמר בהיסטוריה." : "The process was closed as Withdrawn and kept in history.")
      : resolution === "later"
        ? (language === "he" ? "התזכורת נדחתה בשבוע." : "The reminder was moved by one week.")
        : (language === "he" ? "התהליך נשאר פעיל וסומן כנבדק היום." : "The process remains active and was reviewed today."));
  }

  function updateMessageProfile(patch: Partial<MessageProfile>) {
    setMessageProfile((current) => ({ ...current, ...patch }));
  }

  function clearMessageContext() {
    setMessageProfile({ ...emptyMessageProfile, senderName: userProfile.name });
    setMessageContext(null);
    setGeneratedMessage("");
    setMessageSubjectDraft("");
    setShowEmailHandoff(false);
    setNotice(language === "he" ? "ההקשר שנטען נוקה. אפשר להתחיל הודעה חדשה." : "Loaded context cleared. You can start a new message.");
  }

  function createOutreachDraft() {
    if (messageContext?.contactGoalPending) return;
    if (!hasPersonalAnchor(messageProfile)) {
      setNotice(language === "he" ? "הוסיפו סיבה ספציפית לשיחה או ערך רלוונטי ומבוסס, או חקרו תחילה את האדם והחברה." : "Add one specific reason for this conversation or concrete relevant value, or research the person/company first.");
      document.getElementById("message-personal-anchor")?.focus();
      return;
    }
    setGeneratedMessage(generateOutreachMessage(messageProfile, language));
    setDraftProvenance(messageProvenance(messageProfile, language));
    setDraftManuallyEdited(false);
    recordActionEvent("message_draft_created", messageContext?.applicationId || messageContext?.contactId || "draft", { method: "local_template" });
    setMessageSubjectDraft(messageSubject(messageProfile, language));
    setShowEmailHandoff(false);
    setNotice(language === "he" ? "טיוטת הפנייה נוצרה ואפשר לערוך כל מילה." : "Your outreach draft is ready, and every word remains editable.");
  }

  async function copyMessageText(includeSubject = false) {
    if (!generatedMessage.trim()) {
      setNotice(language === "he" ? "יש ליצור או לכתוב טיוטה לפני ההעתקה." : "Create or write a draft before copying it.");
      return false;
    }
    const text = includeSubject ? `${language === "he" ? "נושא" : "Subject"}: ${messageSubjectDraft.trim()}\n\n${generatedMessage}` : generatedMessage;
    try {
      await navigator.clipboard.writeText(text);
      recordActionEvent("message_draft_copied", messageContext?.applicationId || messageContext?.contactId || "draft");
      setNotice(includeSubject ? (language === "he" ? "הנושא וגוף ההודעה הועתקו. אפשר להדביק אותם בכל שירות דוא״ל." : "Subject and message copied. Paste them into any email service.") : (language === "he" ? "גוף ההודעה הועתק בדיוק כפי שנערך." : "The edited message was copied exactly."));
      return true;
    } catch {
      setNotice(language === "he" ? "הדפדפן חסם את ההעתקה. סמנו את הטקסט והעתיקו אותו ידנית." : "Your browser blocked clipboard access. Select the text and copy it manually.");
      return false;
    }
  }

  function validRecipientEmail() {
    const email = messageProfile.recipientEmail.trim();
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
      setNotice(language === "he" ? "יש להזין כתובת דוא״ל תקינה לפני פתיחת שירות הדוא״ל." : "Enter a valid recipient email before opening an email service.");
      return null;
    }
    if (!messageSubjectDraft.trim() || !generatedMessage.trim()) {
      setNotice(language === "he" ? "יש להשלים נושא וגוף הודעה לפני פתיחת הדוא״ל." : "Add a subject and message before opening email.");
      return null;
    }
    return email;
  }

  async function openEmailProvider(provider: "gmail" | "outlook" | "default") {
    const email = validRecipientEmail();
    if (!email) return;
    const subject = messageSubjectDraft.trim();
    const body = generatedMessage;
    if (provider === "default") {
      window.location.href = `mailto:${encodeURIComponent(email)}?subject=${encodeURIComponent(subject)}&body=${encodeURIComponent(body)}`;
      setShowEmailHandoff(false);
      setNotice(language === "he" ? "Carvio העביר את הטיוטה לאפליקציית הדוא״ל המוגדרת. ההודעה לא נשלחה על ידי Carvio." : "Draft handed to your default email app. Carvio did not send the message.");
      return;
    }
    const params = new URLSearchParams(provider === "gmail"
      ? { view: "cm", fs: "1", to: email, su: subject, body }
      : { to: email, subject, body });
    const url = provider === "gmail"
      ? `https://mail.google.com/mail/?${params.toString()}`
      : `https://outlook.office.com/mail/deeplink/compose?${params.toString()}`;
    const opened = window.open(url, "_blank");
    if (opened) {
      opened.opener = null;
      setShowEmailHandoff(false);
      setNotice(language === "he" ? `הטיוטה נפתחה ב־${provider === "gmail" ? "Gmail" : "Outlook"}. בדקו ואשרו את השליחה שם.` : `Draft opened in ${provider === "gmail" ? "Gmail" : "Outlook"}. Review and send it there.`);
      return;
    }
    const copied = await copyMessageText(true);
    if (copied) setNotice(language === "he" ? "החלון הקופץ נחסם, לכן הנושא וההודעה הועתקו להדבקה ידנית." : "The popup was blocked, so the subject and message were copied for manual paste.");
  }

  function planMessageFollowUp() {
    const target = messageFollowUpTarget(messageContext, contacts.map(item => item.id), applications.map(item => item.id));
    if (!target) {
      setNotice(language === "he" ? "יש לפתוח את הטיוטה מאיש קשר שמור או לבחור מועמדות לקישור לפני תכנון פעולת המשך." : "Open the draft from a saved contact or explicitly link an application before planning a follow-up.");
      return;
    }
    const due = followUpDate(new Date());
    const action = language === "he" ? "בדיקת הטיוטה והחלטה על המשך הפנייה" : "Review the draft and decide on the next outreach step";
    const contact = target.kind === "contact" ? contacts.find(item => item.id === target.id) : undefined;
    const application = target.kind === "application" ? applications.find(item => item.id === target.id) : undefined;
    const existing = contact?.nextAction || application?.nextStep || "";
    if (existing.trim()) {
      setPendingFollowUp({ target, action, due, existing, existingDue: contact?.nextActionDue || application?.nextStepDue || "", label: contact?.name || application?.company || "" });
      return;
    }
    saveMessageFollowUp(target, action, due);
  }

  function confirmMessageFollowUp() {
    if (!pendingFollowUp) return;
    const { target, action, due, existing, existingDue } = pendingFollowUp;
    const contact = target.kind === "contact" ? contacts.find(item => item.id === target.id) : undefined;
    const application = target.kind === "application" ? applications.find(item => item.id === target.id) : undefined;
    setPendingFollowUp(null);
    if ((!contact && !application) || (contact?.nextAction || application?.nextStep || "") !== existing || (contact?.nextActionDue || application?.nextStepDue || "") !== existingDue) {
      setNotice(language === "he" ? "הפעולה השתנתה מאז פתיחת האישור. בדקו אותה ונסו שוב; לא הוחלף מידע." : "The action changed while confirmation was open. Review it and try again; nothing was replaced.");
      return;
    }
    saveMessageFollowUp(target, action, due);
  }

  function saveMessageFollowUp(target: { kind: "contact" | "application"; id: string }, action: string, due: string) {
    recordActionEvent("follow_up_planned", target.id, { days: 7 });
    if (target.kind === "contact") {
      setContacts(items => items.map(item => item.id === target.id ? { ...item, nextAction: action, nextActionDue: due } : item));
    } else {
      setApplications(items => items.map(item => item.id === target.id ? { ...item, nextStep: action, nextStepDue: due } : item));
    }
    setNotice(language === "he" ? `תזכורת נוספה ל${target.kind === "contact" ? "איש הקשר" : "מועמדות"} לעוד שבעה ימים. לא תועדה שליחה.` : `Reminder added to the ${target.kind === "contact" ? "contact" : "application"} for seven days from now. No message was marked as sent.`);
  }

  function markThankYouSent() {
    if (!messageApplication || messageProfile.intent !== "Thank them") {
      setNotice(language === "he" ? "לא נמצאה מועמדות תואמת לתיעוד הודעת התודה." : "No matching application was found for this thank-you note.");
      return;
    }
    if (!generatedMessage.trim()) {
      setNotice(language === "he" ? "יש ליצור או לכתוב את הודעת התודה לפני סימון השליחה." : "Create or write the thank-you note before marking it as sent.");
      return;
    }
    const sentAt = new Date();
    const due = new Date(sentAt);
    due.setDate(due.getDate() + 7);
    const dueDate = due.toISOString().slice(0, 10);
    setApplications((items) => items.map((item) => item.id === messageApplication.id ? {
      ...item,
      interviewPreparation: {
        ...item.interviewPreparation,
        thankYouSentAt: sentAt.toISOString(),
        thankYouFollowUpDue: dueDate,
        updatedAt: sentAt.toISOString(),
      },
      nextStep: language === "he" ? "מעקב לאחר הודעת התודה" : "Follow up after the thank-you note",
      nextStepDue: dueDate,
      trafficLight: "yellow" as TrafficLight,
      lastActivityAt: sentAt.toISOString(),
    } : item));
    setNotice(language === "he" ? "הודעת התודה סומנה כנשלחה ונקבעה תזכורת מעקב לעוד שבעה ימים." : "Thank-you marked as sent, with a follow-up reminder set for seven days from now.");
  }

  function createPostDraft() {
    if (!postProfile.topic.trim() && !postProfile.keyPoint.trim()) {
      setNotice(language === "he" ? "כדאי להוסיף נושא או מסר מרכזי כדי ליצור פוסט מדויק." : "Add a topic or key point so Carvio can create a focused post.");
      return;
    }
    setGeneratedPost(generateSocialPost(postProfile, language));
    setNotice(language === "he" ? "טיוטת הפוסט מוכנה לעריכה" : "Your post draft is ready to edit");
  }

  async function improveOutreachWithAi(mode: "polish" | "shorter") {
    if (!generatedMessage.trim() || outreachAi.status === "busy") return;
    setOutreachAi({ status: "busy" });
    try {
      const res = await fetch("/api/outreach-ai", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ lang: language, mode, input: { recipientType: messageProfile.recipientType, intent: messageProfile.intent, tone: messageProfile.tone, recipientName: messageProfile.recipientName, company: messageProfile.company, role: messageProfile.role, senderName: messageProfile.senderName, value: messageProfile.value, context: messageProfile.context, draftSubject: messageSubjectDraft, draftBody: generatedMessage } }) });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) { setOutreachAi({ status: "error", error: String(data?.error || "upstream") }); return; }
      setOutreachAi({ status: "idle", suggestion: { subject: String(data.subject || ""), body: String(data.body || ""), mode } });
    } catch { setOutreachAi({ status: "error", error: "upstream" }); }
  }
  function outreachAiErrorText(code: string) {
    const he = language === "he";
    if (code === "unavailable") return he ? "העזרה החכמה לא זמינה כרגע. הטיוטה שלכם נשארה כמו שהיא." : "The AI helper is not available right now. Your draft is unchanged.";
    if (code === "user-limit" || code === "global-limit") return he ? "הגעתם למכסה היומית של העזרה החכמה. הטיוטה שלכם נשארה." : "You reached today's limit for the AI helper. Your draft is unchanged.";
    if (code.startsWith("rejected")) return he ? "ההצעה לא עברה את בדיקות הנאמנות לטיוטה שלכם, אז לא הצגנו אותה. אפשר לנסות שוב." : "The suggestion did not pass the check against your own draft, so it was not shown. You can try again.";
    return he ? "לא הצלחנו לקבל הצעה. הטיוטה שלכם נשארה, אפשר לנסות שוב." : "We could not get a suggestion. Your draft is unchanged, you can try again.";
  }

  async function sharePost() {
    if (!generatedPost.trim()) return;
    if (navigator.share) {
      try {
        await navigator.share({ title: `${postProfile.platform} post`, text: generatedPost });
        return;
      } catch (error) {
        if (error instanceof DOMException && error.name === "AbortError") return;
      }
    }
    await navigator.clipboard.writeText(generatedPost);
    setNotice(language === "he" ? "הפוסט הועתק. כעת אפשר להדביק אותו בפלטפורמה 📋" : "Post copied. You can now paste it into the platform 📋");
  }

  async function openSocialPlatform() {
    if (generatedPost.trim()) await navigator.clipboard.writeText(generatedPost).catch(() => undefined);
    const urls: Record<SocialPlatform, string> = {
      LinkedIn: "https://www.linkedin.com/feed/?shareActive=true",
      Instagram: "https://www.instagram.com/",
      Facebook: "https://www.facebook.com/",
    };
    window.open(urls[postProfile.platform], "_blank", "noopener,noreferrer");
    setNotice(language === "he" ? `הפוסט הועתק ו־${postProfile.platform} נפתח. נשאר רק להדביק ולאשר.` : `Post copied and ${postProfile.platform} opened. Paste, review, and publish when ready.`);
  }

  function exportCarvioData() {
    const backup = { version: 1, exportedAt: new Date().toISOString(), applications, contacts, resumes, searchProfile, recoveryEntries, userProfile, searchTasks };
    const url = URL.createObjectURL(new Blob([JSON.stringify(backup, null, 2)], { type: "application/json" }));
    const link = document.createElement("a");
    link.href = url;
    link.download = `carvio-backup-${new Date().toISOString().slice(0, 10)}.json`;
    link.click();
    URL.revokeObjectURL(url);
    setNotice(language === "he" ? "קובץ הגיבוי הורד למכשיר. שמרו אותו במקום בטוח." : "Backup downloaded. Keep the file somewhere safe.");
  }

  async function importCarvioData(event: ChangeEvent<HTMLInputElement>) {
    const file = event.target.files?.[0];
    event.target.value = "";
    if (!file) return;
    try {
      const backup = JSON.parse(await file.text()) as { applications?: Partial<Application>[]; contacts?: (Partial<Contact> & { companyRole?: string })[]; resumes?: ResumeFile[]; searchProfile?: Partial<SearchProfile>; recoveryEntries?: RecoveryEntry[]; userProfile?: Partial<UserProfile> };
      if (!Array.isArray(backup.applications) || !Array.isArray(backup.contacts)) throw new Error("Invalid backup");
      if (!backup.applications.every(item => isCompatibleRecord(item, emptyApplication) && validApplicationLinks(item) && (!item.requirementEvidence || item.requirementEvidence.every(row => row && typeof row.requirement === "string" && typeof row.evidence === "string")) && (!item.processStages || item.processStages.every(stage => isCompatibleRecord(stage, { name: "", date: "", note: "", nextTask: "" })))) || !backup.contacts.every(item => isCompatibleRecord(item, emptyContact))) throw new Error("Invalid record");
      if (backup.searchProfile && !isCompatibleRecord(backup.searchProfile, emptySearchProfile)) throw new Error("Invalid search profile");
      if (backup.userProfile && !isCompatibleRecord(backup.userProfile, emptyUserProfile)) throw new Error("Invalid user profile");
      const restoredApplications = backup.applications.map(normalizeApplication);
      const restoredContacts = backup.contacts.map(normalizeContact);
      const restoredSearch = backup.searchProfile ? migrateSearchProfile(backup.searchProfile) : null;
      if (!window.confirm(language === "he" ? "שחזור הקובץ יחליף את המשרות ואנשי הקשר בסביבה הנוכחית. מומלץ להוריד גיבוי לפני ההחלפה. להמשיך?" : "Restoring replaces applications and contacts in this workspace. Download a backup first if needed. Continue?")) return;
      setApplications(restoredApplications);
      setContacts(restoredContacts);
      if (Array.isArray(backup.resumes)) setResumes(backup.resumes.slice(0, 6));
      if (restoredSearch) setSearchProfile(restoredSearch);
      if (Array.isArray(backup.recoveryEntries)) setRecoveryEntries(backup.recoveryEntries);
      if (backup.userProfile) setUserProfile({ ...emptyUserProfile, ...backup.userProfile, usageIntent: normalizeUsageIntent(backup.userProfile.usageIntent) });
      if (Array.isArray((backup as { searchTasks?: SearchTask[] }).searchTasks)) setSearchTasks((backup as { searchTasks: SearchTask[] }).searchTasks);
      setNotice(language === "he" ? "הגיבוי שוחזר בהצלחה בסביבה הנוכחית." : "Backup restored in this workspace.");
    } catch {
      setNotice(language === "he" ? "הקובץ אינו גיבוי תקין של Carvio. בחרו קובץ גיבוי שהורדתם מהמערכת." : "This is not a valid Carvio backup. Choose a backup file downloaded from Carvio.");
    }
  }

  function deleteAllLocalData() {
    clearLocalWorkspaceData(workspaceStorage(), window.localStorage, window.sessionStorage);
    window.localStorage.setItem("carvio.cloud-autosync.v1", "off");
    window.dispatchEvent(new Event("carvio:disable-cloud-autosync"));
    setSearchTasks([]);
    setApplications([]); setContacts([]); setResumes([]); setRecoveryEntries([]); setActionEvents([]); setSearchProfile(emptySearchProfile); setUserProfile(emptyUserProfile); setDailyMood(""); setShowTrustCenter(false); setShowDeleteLocalConfirm(false);
    setNotice(language === "he" ? "הנתונים המקומיים בסביבה הנוכחית נמחקו." : "Local data in this workspace was deleted.");
  }

  function resetDemoData() {
    if (window.confirm("Reset applications and contacts to the original demo data? Your current entries will be replaced.")) {
      setApplications(demoApplications.map(normalizeApplication));
      setContacts(demoContacts);
      setNotice("Demo data restored.");
    }
  }

  function submitFeedback(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setFeedbackError("");
    const form = new FormData(event.currentTarget);
    const entry: Feedback = {
      id: makeId("feedback"),
      answers: pilotQuestions.map((question, index) => ({ question, score: Number(form.get(`score-${index}`)), comment: String(form.get(`comment-${index}`) || "") })),
      openFeedback: String(form.get("openFeedback") || ""),
      submittedAt: new Date().toISOString(),
    };
    const previous = readStored<Feedback[]>(FEEDBACK_KEY, []);
    workspaceStorage().setItem(FEEDBACK_KEY, JSON.stringify([...previous, entry]));

    const answers = entry.answers.map((answer, index) => [
      `${index + 1}. ${answer.question}`,
      `Rating: ${answer.score}/5`,
      answer.comment.trim() ? `Comment: ${answer.comment.trim()}` : "Comment: —",
    ].join("\n")).join("\n\n");
    const body = [
      "CARVIO PILOT FEEDBACK",
      `Submitted: ${new Date(entry.submittedAt).toLocaleString()}`,
      "",
      answers,
      "",
      "9. Anything else?",
      entry.openFeedback.trim() || "—",
    ].join("\n");
    const gmailUrl = `https://mail.google.com/mail/?view=cm&fs=1&to=${encodeURIComponent(PILOT_FEEDBACK_EMAIL)}&su=${encodeURIComponent("Carvio pilot feedback")}&body=${encodeURIComponent(body)}`;
    const gmailWindow = window.open(gmailUrl, "_blank", "noopener,noreferrer");

    void navigator.clipboard?.writeText(body).catch(() => undefined);
    if (!gmailWindow) {
      setFeedbackError(`Your browser blocked the Gmail window. The feedback was copied—allow pop-ups and try again, or paste it into a message to ${PILOT_FEEDBACK_EMAIL}.`);
      return;
    }
    setShowFeedbackModal(false);
    setNotice("Gmail is ready with your feedback. Please press Send 💛");
  }

  const cloudWorkspace = useMemo<CloudWorkspacePayload>(() => ({
    schemaVersion: 1,
    applications,
    contacts,
    resumes,
    searchProfile,
    recoveryEntries,
    userProfile,
    dailyMood,
    language,
    theme,
    actionEvents,
    searchTasks,
  }), [applications, contacts, resumes, searchProfile, recoveryEntries, userProfile, dailyMood, language, theme, actionEvents, searchTasks]);

  function restoreCloudWorkspace(payload: CloudWorkspacePayload) {
    if (Array.isArray(payload.applications)) setApplications((payload.applications as Partial<Application>[]).map(normalizeApplication));
    if (Array.isArray(payload.contacts)) setContacts((payload.contacts as Partial<Contact>[]).map(normalizeContact));
    if (Array.isArray(payload.resumes)) setResumes(payload.resumes as ResumeFile[]);
    // The incoming search is newer user intent than the first cloud snapshot.
    const handoff = publicHandoffRef.current;
    publicHandoffRef.current = null;
    if (!handoff && payload.searchProfile) setSearchProfile(migrateSearchProfile(payload.searchProfile as Partial<SearchProfile>));
    if (Array.isArray(payload.recoveryEntries)) setRecoveryEntries(payload.recoveryEntries as RecoveryEntry[]);
    if (payload.userProfile) setUserProfile({ ...emptyUserProfile, ...(payload.userProfile as Partial<UserProfile>), usageIntent: normalizeUsageIntent((payload.userProfile as Partial<UserProfile>).usageIntent) });
    if (Array.isArray(payload.actionEvents)) setActionEvents(payload.actionEvents as ActionEvent[]);
    if (Array.isArray(payload.searchTasks)) setSearchTasks(payload.searchTasks as SearchTask[]);
    if (["", "ready", "low", "difficult"].includes(payload.dailyMood)) setDailyMood(payload.dailyMood as DailyMood);
    if (!handoff && ["en", "he"].includes(payload.language)) setLanguage(payload.language);
    setTheme("light"); // Restored data must not reactivate a legacy appearance.
    // Automatic refresh reports its acknowledgement in the cloud indicator.
  }

  const goalStats = useMemo(() => goalMetrics(applications), [applications]);
  const productMetrics = useMemo(() => localProductMetrics(actionEvents), [actionEvents]);
  const copy = uiCopy[language];
  const selectedResumeReadState = resumes.find((item) => item.id === selectedResumeId)?.readState;
  const statusLabel = (status: ApplicationStatus) => language === "he" ? ({
    Considering: "נשמרה לבדיקה",
    Applied: "הוגשה מועמדות",
    Interview: "ראיון",
    Offer: "הצעה",
    Accepted: "התקבלה",
    "Follow-up due": "מעקב (ערך ישן — בחרו שלב גיוס)",
    Rejected: "נדחתה",
    Withdrawn: "הוסרה",
  } as Record<ApplicationStatus, string>)[status] : status === "Follow-up due" ? "Follow-up due (legacy — choose stage)" : status;

  const screenIllustration = activeView === "applications"
    ? { src: "/carvio-application-timeline-v1.jpg", alt: language === "he" ? "איור של מועמדויות מאורגנות לאורך מסלול התקדמות ברור" : "Illustration of applications organized along a clear progress path" }
    : activeView === "search"
      ? { src: "/carvio-fast-capture-v1.jpg", alt: language === "he" ? "איור של גילוי הזדמנויות והוספתן לתהליך מסודר" : "Illustration of discovering opportunities and adding them to an organized search" }
      : activeView === "networking"
        ? { src: "/carvio-networking-conversation-v1.jpg", alt: language === "he" ? "איור של שיחת נטוורקינג אנושית ומקצועית" : "Illustration of a warm professional networking conversation" }
        : activeView === "tools"
          ? { src: "/carvio-career-tools-overview-v2.webp", alt: language === "he" ? "איור של שולחן עבודה מאורגן עם כלים להודעות, פוסטים וקורות חיים" : "Illustration of an organized desk with tools for messages, posts, and CVs" }
          : { src: "/carvio-quick-update-v1.jpg", alt: language === "he" ? "איור של אותות ברורים שמסייעים לזהות דפוסים והתקדמות" : "Illustration of clear signals revealing patterns and progress" };

  return {
    activeApplicationCount,
    activeCalendarMenu,
    activeRecoveryEntry,
    activeView,
    addInterviewSuggestion,
    addTimelineEvent,
    analytics,
    applicationAgendaPast,
    applicationAgendaUpcoming,
    applicationDraft,
    applicationFocusActions,
    applicationMeetingFilter,
    applicationQuery,
    applications,
    applicationScope,
    applicationSort,
    applicationStageFilter,
    applicationValidationAttempted,
    applicationViewMode,
    applyQuickUpdate,
    applyVerifiedCaptureDetails,
    attentionPresentations,
    broadenSearchSafely,
    captureEditedFields,
    clearMessageContext,
    closeApplicationBeforeApplying,
    closedApplicationCount,
    cloudAccountStatus,
    cloudWorkspace,
    commandQuery,
    completeApplicationAction,
    completeContactAction,
    confirmMessageFollowUp,
    contactDraft,
    contactHealthFilter,
    contactMeetingFilter,
    contactNameError,
    contactQuery,
    contacts,
    contactSort,
    copy,
    copyMessageText,
    copySearchQuery,
    createOutreachDraft,
    createPostDraft,
    createPracticeRole,
    createRewriteDraft,
    cvEvidenceApplicationId,
    cvJobEntry,
    cvMatchJobId,
    deleteAllLocalData,
    deleteContact,
    demoMode,
    detectDraftRequirements,
    dismissCompletionLoop,
    dismissTodayRecommendation,
    draftManuallyEdited,
    draftProvenance,
    draftSearchSource,
    editingApplicationId,
    editingContactId,
    enterWorkspace,
    executeAttentionAction,
    executeNextBestAction,
    executeTodayPrimaryAction,
    expandedContactId,
    expandedTools,
    exportCarvioData,
    feedbackError,
    firstSaveInviteId,
    firstUseSaved,
    focusExplanationId,
    generatedMessage,
    generatedPost,
    goalStats,
    homeSteps,
    hydrated,
    importCarvioData,
    improveOutreachWithAi,
    insightPanel,
    interviewPrepApplication,
    interviewPreparationDraft,
    interviewPrepDraft,
    interviewPrepFromWorkspace,
    jobInbox,
    landingIntent,
    language,
    lastCapturedApplicationId,
    linkExistingContact,
    markApplicationApplied,
    markRecommendationHelpful,
    markThankYouSent,
    mergeDraftRequirement,
    messageApplication,
    messageContext,
    messageCoreFields,
    messageDraftRef,
    messageFieldIsPrefilled,
    messageProfile,
    messageSubjectDraft,
    mobileInsightCategory,
    navigateToSection,
    networkingFocus,
    nextActionLoop,
    nextActionLoopApplication,
    nextActionLoopOptions,
    nextBestActions,
    notice,
    offerClosureUndo,
    offerDecisionApplicationId,
    offerDecisionDraft,
    openApplyReadinessItem,
    openCapturedApplicationDetails,
    openCareerTool,
    openCloudAccount,
    openContactForApplication,
    openCvSupport,
    openEditApplication,
    openEditContact,
    openedSearchSource,
    openEmailProvider,
    openInterviewPreparation,
    openNewApplication,
    openNewContact,
    openOfferDecision,
    openOutreachForApplication,
    openOutreachForContact,
    openQuickAdd,
    openReadinessItem,
    openRecommendationExplanation,
    openRecovery,
    openSavedCapture,
    openSocialPlatform,
    outreachAi,
    outreachAiErrorText,
    pendingFollowUp,
    planMessageFollowUp,
    postProfile,
    primaryActionApplication,
    primaryActionContact,
    productMetrics,
    quickUpdateDraft,
    quickUpdateId,
    recordActionEvent,
    recoveryApplication,
    recoveryEntries,
    recoveryNeed,
    removeResume,
    replaceDraftRequirements,
    resetDemoData,
    resetSmartCapture,
    resolvedSearch,
    resolveStaleApplication,
    restoreCloudWorkspace,
    restoreRewriteDraft,
    resumeProcessing,
    resumes,
    resumeText,
    returningVisit,
    rewriteDraft,
    rewriteReady,
    rewriteState,
    rewriteStorageError,
    runBroadenedSearch,
    runJobSearch,
    safeBroadeningLabel,
    saveAiEvidence,
    saveApplication,
    saveCompletionLoopAction,
    saveContact,
    savedCvJob,
    saveInboxJob,
    saveInterviewPreparation,
    saveInviteCount,
    savePastedResume,
    saveQuickAdd,
    saveRewriteState,
    saveSearchAsApplication,
    saveSmartCapture,
    screenIllustration,
    searchDraftChanged,
    searchOutcome,
    searchPreflightWarning,
    searchProfile,
    searchProgress,
    searchStep,
    searchTaskDraft,
    searchTasks,
    selectedResumeId,
    selectedResumeReadState,
    selectResume,
    selectTheme,
    selectUsageGoal,
    setActiveCalendarMenu,
    setActiveView,
    setApplicationDraft,
    setApplicationMeetingFilter,
    setApplicationQuery,
    setApplications,
    setApplicationScope,
    setApplicationSort,
    setApplicationStageFilter,
    setApplicationValidationAttempted,
    setApplicationViewMode,
    setCloudAccountStatus,
    setCommandQuery,
    setContactDraft,
    setContactHealthFilter,
    setContactMeetingFilter,
    setContactNameError,
    setContactQuery,
    setContacts,
    setContactSort,
    setCvEvidenceApplicationId,
    setDraftManuallyEdited,
    setEditingApplicationId,
    setExpandedContactId,
    setExpandedTools,
    setFeedbackError,
    setFirstSaveInviteId,
    setFirstUseSaved,
    setFocusExplanationId,
    setGeneratedMessage,
    setGeneratedPost,
    setHiddenJobIds,
    setInsightPanel,
    setInterviewPrepApplicationId,
    setInterviewPreparationDraft,
    setInterviewPrepDraft,
    setLanguage,
    setMessageContext,
    setMessageProfile,
    setMessageSubjectDraft,
    setMobileInsightCategory,
    setNextActionLoop,
    setNotice,
    setOfferClosureUndo,
    setOfferDecisionDraft,
    setOpenedSearchSource,
    setOutreachAi,
    setPendingFollowUp,
    setPostProfile,
    setQuickUpdateDraft,
    setQuickUpdateId,
    setRecoveryApplication,
    setRecoveryNeed,
    setResumes,
    setResumeText,
    setReturningVisit,
    setSearchOutcome,
    setSearchStep,
    setSearchTaskDraft,
    setSearchTasks,
    setShowAdvancedSearch,
    setShowAppearance,
    setShowApplicationDetails,
    setShowApplicationFilters,
    setShowApplicationHistory,
    setShowApplicationModal,
    setShowCommandBar,
    setShowContactDetails,
    setShowContactFilters,
    setShowContactModal,
    setShowDeleteLocalConfirm,
    setShowEmailHandoff,
    setShowFeedbackModal,
    setShowGoalTarget,
    setShowMobileMore,
    setShowQuickAdd,
    setShowSearchTaskModal,
    setShowSmartCapture,
    setShowStaleReview,
    setShowTodayExplanation,
    setShowTodayOverflow,
    setShowTrustCenter,
    setSmartCaptureError,
    setSmartCaptureSavedId,
    setSmartCaptureStep,
    setSmartCaptureText,
    setSmartCaptureUrl,
    setTimelineDraft,
    setUserProfile,
    setWorkspaceApplicationId,
    shareCarvio,
    sharePost,
    showAdvancedSearch,
    showAppearance,
    showApplicationDetails,
    showApplicationFilters,
    showApplicationHistory,
    showApplicationModal,
    showBackToTop,
    showCommandBar,
    showCompanySearchLeads,
    showContactDetails,
    showContactFilters,
    showContactModal,
    showDeleteLocalConfirm,
    showEmailHandoff,
    showFeedbackModal,
    showGoalTarget,
    showLanding,
    showMobileMore,
    showQuickAdd,
    showSearchResults,
    showSearchTaskModal,
    showSmartCapture,
    showStaleReview,
    showTodayExplanation,
    showTodayOverflow,
    showTrustCenter,
    signupDisclosure,
    smartCaptureApplication,
    smartCaptureError,
    smartCaptureStep,
    smartCaptureText,
    smartCaptureUrl,
    snoozeApplication,
    snoozeContactAction,
    splitDraftRequirement,
    staleApplications,
    statusLabel,
    submitFeedback,
    submitRecovery,
    submittedSearch,
    submittedSearchProfile,
    submittedSearchSources,
    switchView,
    theme,
    timelineDraft,
    todayActionPresentation,
    todayFocus,
    todayOverflowRef,
    toggleSearchSkill,
    undoOfferClosure,
    updateApplicationStatus,
    updateDraftRequirement,
    updateEvidenceLinks,
    updateMessageProfile,
    updateQuickAdd,
    updateQuickInterviewChoice,
    updateSearchProfile,
    updateSearchRole,
    uploadCompanyLogo,
    uploadResumes,
    userProfile,
    viewAllAttention,
    visibleApplications,
    visibleContacts,
    visibleSearchSkillSuggestions,
    weeklyMomentum,
    weeklySavedOpportunities,
    workspaceApplication,
    workspaceApplyReadiness,
    workspaceEvidence,
    workspaceLinkableContacts,
    workspaceLinkedContacts,
    workspaceNegotiation,
    workspaceOfferReadiness,
    workspaceReadiness,
    workspaceTool,
  };
}

export type Workspace = ReturnType<typeof useWorkspace>;

export type WorkspaceProps<K extends keyof Workspace> = { workspace: Pick<Workspace, K> };
