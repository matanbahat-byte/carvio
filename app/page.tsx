"use client";
import "./card-badge.css";
import {RadarAttribution} from "@/components/radar-attribution";
import {MarketCharts} from "@/components/market-charts";
import {MySearchCharts} from "@/components/my-search-charts";
import { WhatsAppChannelLink } from "@/components/whatsapp-channel-link";
import { JobRadar } from "@/components/job-radar";
import { InsightsTeaser } from "@/components/insights-teaser";
import { AnalyticsCard, BarRows, InsightsProfileCards, HE_CHART_LABELS } from "@/components/insights-charts";
import { homeNextSteps } from "@/lib/home-next-steps";
import { SampleApplicationsBoard } from "@/components/sample-applications-board";import { HeroClimb } from "@/components/hero-climb";
import { JobAlertsLanding } from "@/components/job-alerts-landing";
import { PhaseOneLandingExposure } from "@/components/phase1-search-feedback";
import { LandingPublicSearch } from "@/components/landing-public-search";
import { LOCAL_WORKSPACE_OWNER_KEY } from "@/lib/workspace-access";
import { WorkspaceAccessGate, useWorkspaceIdentity } from "@/components/workspace-access";
import { ContextualOffer } from "@/components/phase2-contextual-tool";
import { ContextJobEditor } from "@/components/phase2-cv-context";
import { ReturningHome } from "@/components/phase2-returning-home";
import { normalizeStudio } from '@/lib/cv-studio-state';
import { CONTEXT_JOB_KEY, readContextJob, type ContextJob } from "@/lib/phase2-job-context";
import { addActivity, enterJourney, journeySearch, weeklyCounts, RETURNING_PREFIX, writeJourney, type AccountJourney, type RecentActivity, type Recommendation } from "@/lib/phase2-returning";
import { phase2Observe, type ProductObservedStage } from "@/lib/phase2-product-events";
import { usePhase2RadarPreview } from "@/components/phase2-preview-scope";
// Workspace access ownership remains in the existing gate.
const InterviewStudio = dynamic(() => import("@/components/interview-studio").then(m => m.InterviewStudio), { ssr: false });
import { dnaEvidenceLines } from "@/lib/career-dna";
const CvStudio = dynamic(() => import("@/components/cv-studio").then(m => m.CvStudio), { ssr: false });
import { pdfItemsToText, normalizeExtracted } from "@/lib/cv-extract";
import { InterviewRolePicker } from "@/components/interview-role-picker";
import { JobAvailabilityCheck } from "@/components/job-availability-check";
import { JobTrackFields } from "@/components/job-track-fields";
import type { Availability, VerifiedJobDetails } from "@/lib/job-availability";
import { SearchRoleAlternatives } from "@/components/search-role-alternatives";
import { SearchSourceCards } from "@/components/search-source-cards";
import { validApplicationLinks } from "@/lib/backup-links";
import { linkedOutreachContact } from "@/lib/contact-links";
import { MessageTrustCard } from "@/components/message-trust-card";
import { messageProvenance, messageInputsChanged, type MessageProvenance } from "@/lib/message-provenance";
import { matchCvLines } from "@/lib/cv-grounding";
import { savedCareerMessageFields, careerCvOptions } from "@/lib/career-message-context";
import { interviewSuggestions, appendInterviewSuggestion, initialInterviewPreparation } from "@/lib/interview-preparation";
import { buildCvJobFit } from "@/lib/cv-job-fit";
import { buildInterviewQuickBrief, interviewBriefReadiness, interviewKinds, type InterviewKind } from "@/lib/interview-quick-brief";
import { EvidenceLinksEditor } from "@/components/evidence-links-editor";
import { relinkEvidence, evidenceForRequirements, restorableRequirementEvidence, firstApplicationEvidence } from "@/lib/evidence-links";
import { messageFollowUpTarget, followUpDate, captureReviewAction, captureStageChange } from "@/lib/message-follow-up";
import { UsageIntentPicker } from "@/components/usage-intent-picker";
const AiEvidenceForm = dynamic(() => import("@/components/ai-evidence-form").then(m => m.AiEvidenceForm), { ssr: false });
import { rankNextActions, recommendationExplanation, recommendationKey, staleReviewAge, type NextBestAction } from "@/lib/recommendations";
import { applyReadiness, type ApplyReadinessTarget } from "@/lib/apply-readiness";
import { firstJobDecisionComplete, nextActionDueTomorrow } from "@/lib/activation";
import { completionLoopOptions } from "@/lib/completion-loop";
import { localProductMetrics, goalMetrics, readinessStates, isCompatibleRecord, messageSubject, generateOutreachMessage, normalizeUsageIntent, goalAction, migrateSource, sourceOutcomes, hasPersonalAnchor, linkContactIds, privateEventProperties, safeSourceUrl, type ProductEventName, type MessageProfile, type UsageIntent, type SourceType } from "@/lib/decision-support";

import Image from "next/image";
import dynamic from "next/dynamic";
import { applicationContextTool } from "@/lib/application-context-tool";
import { readCvDraft, writeCvDraft, replaceCvDraft, emptyCvDraft, type CvDraft } from "@/lib/cv-draft";
import { reviewResumeText, cleanResumeDraft } from "@/lib/resume-review";
import { countryOptions, countryLabel } from "@/lib/country-options";
import { readPublicSearchHandoff, selectedRoleAlternatives, suggestedRoleAlternatives, googleJobSearch, officialSearchUrl, changeSearchRole, searchPreferencesNeedReview, emptySearchProfile, sanitizeSearchProfile, normalizedSearchProfile, migrateSearchProfile, nextSearchDateWindow, skillSuggestionsForRole, localizedSearchFilter, companyJobSearchRoute, jobSearchSources, searchProfileChanged, broadenSearchProfile, patchSearchProfile, captureJobLink, jobLinkIdentity, savedJobListingUrl, uniqueSavedJobs, type SearchProfile, type SearchOutcome, type JobSearchSource } from "@/lib/job-search";
import { agendaEntries, scheduledTimestamp } from "@/lib/schedule";
import { greetingForHour, meaningfulMomentum } from "@/lib/ux-context";
import { clearLocalWorkspaceData } from "@/lib/local-data";
import { emitProductEvent, isReturningVisit, localDateKey } from "@/lib/product-analytics";
import { cleanJobDescription } from "@/lib/job-description";
import { hasSavedJobText, withFetchedJobDescription } from "@/lib/saved-job-description";
import { extractJobRequirements, splitRequirementText, uniqueRequirements, requirementCategory, withLegacyRequirements } from "@/lib/job-requirements";
import { ChangeEvent, FormEvent, Fragment, ReactNode, useCallback, useEffect, useEffectEvent, useId, useLayoutEffect, useMemo, useRef, useState } from "react";
import {
  ArrowDown,
  ArrowRight,
  ArrowUpRight,
  ArrowUp,
  BarChart3,
  Bookmark, BriefcaseBusiness,
  CalendarPlus,
  CalendarClock,
  CheckCircle2,
  ChevronDown,
  ChevronRight,
  CircleAlert,
  CircleHelp,
  Copy,
  Clock3,
  Cloud,
  Compass,
  Download,
  ExternalLink,
  FileCheck2,
  FileText,
  HeartHandshake,
  House,
  Lightbulb,
  Link as LinkIcon,
  Languages,
  LoaderCircle,
  ListChecks,
  Mail,
  MapPin,
  Menu,
  MessageCircleMore,
  MessagesSquare,
  Pencil,
  Palette,
  Phone,
  Plus,
  RotateCcw,
  Scale,
  Search,
  Send,
  Settings,
  ShieldCheck,
  SlidersHorizontal,
  Sparkles,
  Moon,
  Sun,
  Target,
  Trash2,
  TrendingUp,
  UploadCloud,
  Users2,
  X,
  Zap,
  WandSparkles,
  Wrench,
  User as UserIcon, MessageSquare as MessageSquareIcon, Star as StarIcon, Building2 as BuildingIcon,
  Briefcase,
  Camera,
  MessageCircle,
} from "lucide-react";
import {AUTH_RETURN_KEY,parseAuthReturn} from "@/lib/auth-return";
import { CloudAccount, WelcomeAccountAccess, type CloudAccountStatus, type CloudWorkspacePayload } from "@/components/cloud-account";

const APPLICATIONS_KEY = "carvio.applications.v1";
const CONTACTS_KEY = "carvio.contacts.v1";
const FEEDBACK_KEY = "carvio.feedback.v1";
const PILOT_FEEDBACK_EMAIL = "carvio.team@gmail.com";
const RESUMES_KEY = "carvio.resumes.v1";
const SEARCH_PROFILE_KEY = "carvio.search-profile.v1";
const RECOVERY_KEY = "carvio.recovery.v1";
const THEME_KEY = "carvio.theme.v2";
const THEME_EXPLICIT_KEY = "carvio.theme-explicit.v2";
const PROFILE_KEY = "carvio.profile.v1";
const CHECKIN_KEY = "carvio.checkin.v1";
const LANGUAGE_KEY = "carvio.language.v1";
const LANDING_KEY = "carvio.landing-seen.v1";
const ANALYTICS_SAMPLE_PACK_KEY = "carvio.analytics-sample-pack.v1";
const ACTION_EVENTS_KEY = "carvio.action-events.v1";
const SEARCH_TASKS_KEY = "carvio.search-tasks.v1";
const WORKSPACE_LAST_VISIT_KEY = "carvio.workspace-last-visit.v1";
type SearchTask = { id: string; role: string; location: string; action: string; due: string; completed: boolean };

const applicationStatuses = [
  "Considering",
  "Applied",
  "Interview",
  "Offer",
  "Accepted",
  "Follow-up due",
  "Rejected",
  "Withdrawn",
] as const;

type ApplicationStatus = (typeof applicationStatuses)[number];
const isClosedApplicationStatus = (status: ApplicationStatus) => ["Accepted", "Rejected", "Withdrawn"].includes(status);
const isActiveApplicationStatus = (status: ApplicationStatus) => !isClosedApplicationStatus(status);
const isSubmittedApplicationStatus = (status: ApplicationStatus) => status !== "Considering";
type ApplicationMeetingFilter = "all" | "upcoming" | "past" | "unscheduled";
type ApplicationSort =
  | "meeting-soonest"
  | "meeting-latest"
  | "applied-newest"
  | "applied-oldest"
  | "company-az"
  | "role-az"
  | "stage"
  | "priority";
type ContactMeetingFilter = "all" | "upcoming" | "past" | "unscheduled";
type ContactSort = "next-action" | "meeting-soonest" | "recent-contact" | "name-az" | "company-az" | "health";

const trafficLights = ["none", "green", "yellow", "red"] as const;
type TrafficLight = (typeof trafficLights)[number];
type AppView = "home" | "search" | "applications" | "networking" | "tools" | "more";
type WorkspaceNav = AppView | 'saved' | 'insights' | 'preferences';
function workspaceNav(value:string|null):WorkspaceNav|null {
  return value && ['home','search','applications','networking','tools','saved','insights','preferences'].includes(value) ? value as WorkspaceNav : null;
}
type CareerTool = "studio" | "social" | "cv" | "interview" | "offer";
type ApplicationViewMode = "table" | "kanban" | "calendar";
type ProcessStage = { id: string; name: string; date: string; dateTime?: string; trafficLight: TrafficLight; note?: string; nextTask?: string };
type RequirementCategory = "Experience" | "Skills" | "Tools" | "Education" | "Other";
type RequirementEvidence = { id?: string; requirement: string; evidence: string; category?: RequirementCategory };
type ReadinessStatus = "complete" | "improve" | "missing";
type ReadinessTarget = "job-url" | "job-description" | "requirements" | "evidence" | "contact" | "next-action";
type ReadinessItem = { target: ReadinessTarget; status: ReadinessStatus; label: string; detail: string; action: string; group: "role" | "application" };
type InterviewPreparation = {
  quickBrief?: string;
  quickKind?: InterviewKind;
  quickLanguage?: Language;
  quickBriefLanguage?: Language;
  quickBriefAutoText?: string;
  companyResearch: string;
  starStories: string;
  interviewerQuestions: string;
  gapsToExplain: string;
  postInterviewNotes: string;
  questionsAsked: string;
  positiveSignals: string;
  concerns: string;
  thankYouHighlight: string;
  thankYouSentAt: string;
  thankYouFollowUpDue: string;
  followUpAction: string;
  followUpDue: string;
  updatedAt: string;
};
type NegotiationStatus = "Not discussed" | "In discussion" | "Agreed" | "Declined";
type OfferDecisionOutcome = "Undecided" | "Accepted" | "Declined" | "More time requested";
type NegotiationTopic = {
  id: string;
  topic: "Base salary" | "Bonus" | "Equity" | "Title / level" | "Work model" | "Start date";
  status: NegotiationStatus;
  original: string;
  target: string;
  outcome: string;
};
type OfferDetails = {
  decisionBrief?: string;
  decisionBriefUpdatedAt?: string;
  baseSalary: string;
  currency: "ILS" | "USD" | "EUR" | "GBP" | "Other";
  bonus: string;
  equity: string;
  benefits: string;
  titleLevel: string;
  startDate: string;
  responseDeadline: string;
  workModel: string;
  additionalTerms: string;
  verifiedAt: string;
  negotiationTopics: NegotiationTopic[];
  decisionOutcome: OfferDecisionOutcome;
  decisionReason: string;
  decisionLearning: string;
  decisionDate: string;
};

const workModels = ["", "Remote", "Hybrid", "On-site"] as const;
const priorities = ["Low", "Medium", "High"] as const;

type Application = {
  captureNextStepEdited?: boolean;
  id: string;
  company: string;
  companyWebsite: string;
  logoUrl: string;
  role: string;
  status: ApplicationStatus;
  trafficLight: TrafficLight;
  source: string;
  sourceType?: SourceType;
  sourceUrl?: string;
  location: string;
  country: string;
  workModel: (typeof workModels)[number];
  priority: (typeof priorities)[number];
  appliedDate: string;
  contactName: string;
  jobUrl: string;
  jobDescription: string;
  requirements: string;
  requirementEvidence: RequirementEvidence[];
  requirementsChecked?: boolean;
  evidenceItems?: { id: string; applicationId: string; text: string; requirementIds: string[] }[];
  interviewPreparation: InterviewPreparation;
  offerDetails: OfferDetails;
  capturedAt: string;
  salary: string;
  budgetRange: string;
  salaryCurrency: "ILS" | "USD" | "EUR" | "GBP" | "Other";
  nextStep: string;
  nextStepDue: string;
  eventType: string;
  eventDateTime: string;
  processStages: ProcessStage[];
  linkedContactIds?: string[];
  linkedResumeId?: string;
  assessedAt?: string;
  lastActivityAt?: string;
  notes: string;
};

type Contact = {
  id: string;
  name: string;
  company: string;
  role: string;
  relationship: string;
  trafficLight: TrafficLight;
  email: string;
  phone: string;
  linkedInUrl: string;
  lastContactDate: string;
  nextAction: string;
  nextActionDue: string;
  eventType: string;
  eventDateTime: string;
  linkedApplicationId?: string;
  notes: string;
};

type Feedback = {
  id: string;
  answers: { question: string; score: number; comment: string }[];
  openFeedback: string;
  submittedAt: string;
};

type ResumeFile = {
  id: string;
  name: string;
  size: number;
  type: string;
  addedAt: string;
  extractedText: string;
  readState?: "ready" | "empty" | "unsupported" | "too-large" | "error";
};



type MessageContext = {
  applicationId?: string;
  contactId?: string;
  applicationLabel: string;
  contactLabel: string;
  loadedFields: string[];
};

type RecoveryNeed = "I need a moment" | "Help me learn" | "Help me close the loop" | "Help me move forward";

type RecoveryEntry = {
  id: string;
  applicationId: string;
  company: string;
  role: string;
  need: RecoveryNeed;
  whatWorked: string;
  learning: string;
  outsideControl: string;
  nextAction: string;
  completedAt: string;
};

type UserProfile = {
  usageIntent?: UsageIntent;
  nonNegotiables?: string;
  professionalSummary?: string;
  careerDna?: unknown;
  cvStudio?: unknown;
  dismissedRecommendations?: { key: string; reason: string }[];
  name: string;
  avatarDataUrl: string;
  targetRole: string;
  location: string;
  seniority: string;
  weeklyGoal: string;
  challenge: "Applications" | "Networking" | "CV" | "Interviews";
  completed: boolean;
};

type DailyMood = "" | "ready" | "low" | "difficult";
type ActionEvent = {
  id: string;
  name: ProductEventName;
  targetId: string;
  occurredAt: string;
  properties: Record<string, string | number | boolean>;
};
type JobInboxItem = {
  id: string;
  company: string;
  role: string;
  location: string;
  source: string;
  url: string;
  match: number;
  posted: string;
  reason: string;
};
type Language = "en" | "he";
type ColorTheme = "dark" | "light" | "ocean" | "plum";
type SocialPlatform = "LinkedIn" | "Instagram" | "Facebook";
type PostProfile = {
  platform: SocialPlatform;
  topic: string;
  audience: string;
  goal: "Share expertise" | "Tell a story" | "Start a conversation" | "Celebrate a milestone" | "Job-search visibility";
  tone: "Thoughtful" | "Bold" | "Warm" | "Practical" | "Inspirational";
  length: "Short" | "Medium" | "Long";
  keyPoint: string;
  callToAction: string;
};

const emptyUserProfile: UserProfile = { name: "", avatarDataUrl: "", targetRole: "", location: "", seniority: "", weeklyGoal: "5", challenge: "Applications", completed: false };
const emptyPostProfile: PostProfile = { platform: "LinkedIn", topic: "", audience: "", goal: "Share expertise", tone: "Thoughtful", length: "Medium", keyPoint: "", callToAction: "" };

const uiCopy = {
  en: {
    careerTag: "Career tracking, reimagined", welcome: "Welcome back", hero: "Let’s move your search forward.", heroBody: "One clear next step at a time—across every application and conversation.",
    overview: "Overview", applications: "Applications", networking: "Networking", tools: "Tools", insights: "Insights", reset: "Reset", studio: "Message Studio", posts: "Post Studio", cv: "CV Lab", search: "Job Search", analytics: "Analytics",
    light: "Light mode", dark: "Dark mode", saved: "Saved on this device", resetDemo: "Reset demo data", feedback: "Send feedback", hebrew: "עברית",
    checkin: "Daily check-in", arriving: "How are you arriving today?", adapt: "Carvio will adapt the size and tone of your next step.",
    todayFocus: "Today’s focus", careerTools: "Career tools", support: "Insights & support",
    applicationIntro: "Focus on one opportunity at a time.", networkingIntro: "Keep warm relationships moving naturally.", toolsIntro: "Open only the tool you need right now.", supportIntro: "Understand your search, reset after setbacks, and personalize Carvio.",
    ready: "Ready to move", low: "Low energy", difficult: "This feels difficult",
    applicationsEyebrow: "Job applications", activeOpportunities: "Active opportunities", addApplication: "Add to tracking", networkingTitle: "Warm connections", addContact: "Add contact",
    nextBestAction: "Next Best Action", nextMoves: "The moves most likely to create momentum", prioritized: "Prioritized from your data",
    reflection: "Your reflection space", whatHelps: "What would help right now?", destination: "Choose a clear destination—no guessing, no endless settings list.",
    preferences: "Settings", preferencesTitle: "Make Carvio feel right for you", appearance: "Appearance", appearanceHelp: "Light, dark and color themes", language: "Language", privacy: "Data & privacy", privacyHelp: "Backup, restore or delete data", pilotFeedback: "Pilot feedback", pilotFeedbackHelp: "Help shape the next version",
    cleanLight: "Clean light", darkForest: "Dark forest", deepOcean: "Deep ocean", warmPlum: "Teal slate", choosePalette: "Choose a palette",
    pilotQuestion: "Using the Carvio pilot?", pilotHelp: "Your honest feedback helps us improve what matters—not add more noise.", shareFeedback: "Share feedback",
  },
  he: {
    careerTag: "ניהול קריירה, בדרך חדשה", welcome: "שמחים שחזרת", hero: "בואו נקדם את חיפוש העבודה שלך.", heroBody: "צעד ברור אחד בכל פעם—בכל מועמדות ובכל שיחה.",
    overview: "סקירה", applications: "מועמדויות", networking: "נטוורקינג", tools: "כלים", insights: "תובנות", reset: "איזון מחדש", studio: "סטודיו הודעות", posts: "סטודיו פוסטים", cv: "מעבדת קורות חיים", search: "חיפוש משרות", analytics: "ניתוחים",
    light: "מצב בהיר", dark: "מצב כהה", saved: "נשמר במכשיר", resetDemo: "איפוס נתוני הדגמה", feedback: "שליחת משוב", hebrew: "English",
    checkin: "בדיקה יומית", arriving: "איך הגעת לכאן היום?", adapt: "Carvio יתאים את הצעד הבא לאנרגיה ולמצב שלך.",
    todayFocus: "המיקוד להיום", careerTools: "כלי קריירה", support: "תובנות ותמיכה",
    applicationIntro: "להתמקד בכל הזדמנות בנפרד.", networkingIntro: "לשמור על קשרים חמים ולהניע אותם בטבעיות.", toolsIntro: "לפתוח רק את הכלי שנחוץ לך עכשיו.", supportIntro: "להבין את החיפוש, להתאושש מאכזבות ולהתאים את Carvio אליך.",
    ready: "מוכן להתקדם", low: "מעט אנרגיה", difficult: "זה מרגיש קשה",
    applicationsEyebrow: "מועמדויות לעבודה", activeOpportunities: "הזדמנויות פעילות", addApplication: "הוספה למעקב", networkingTitle: "קשרים חמים", addContact: "הוספת איש קשר",
    nextBestAction: "הפעולה המומלצת הבאה", nextMoves: "הצעדים שסביר ביותר שייצרו תנופה", prioritized: "מתועדף לפי הנתונים שלך",
    reflection: "מרחב להתבוננות", whatHelps: "מה יעזור לך עכשיו?", destination: "בחרו יעד ברור—בלי לנחש ובלי רשימת הגדרות אינסופית.",
    preferences: "הגדרות", preferencesTitle: "להתאים את Carvio אליך", appearance: "תצוגה", appearanceHelp: "מצב בהיר, כהה וערכות צבעים", language: "שפה", privacy: "מידע ופרטיות", privacyHelp: "גיבוי, שחזור או מחיקת מידע", pilotFeedback: "משוב על הפיילוט", pilotFeedbackHelp: "עזרו לנו לעצב את הגרסה הבאה",
    cleanLight: "בהיר ונקי", darkForest: "יער כהה", deepOcean: "אוקיינוס עמוק", warmPlum: "טורקיז וצפחה", choosePalette: "בחירת ערכת צבעים",
    pilotQuestion: "משתמשים בפיילוט של Carvio?", pilotHelp: "המשוב הכנה שלכם עוזר לנו לשפר את מה שחשוב—בלי להוסיף עומס.", shareFeedback: "שיתוף משוב",
  },
} as const;

type ApplicationDraft = Omit<Application, "id">;
type ContactDraft = Omit<Contact, "id">;
type QuickUpdateDraft = Pick<Application, "status" | "trafficLight" | "nextStep" | "nextStepDue" | "eventType" | "eventDateTime">;


const roleSuggestions = ["Supply Chain Manager", "Operations Manager", "Procurement Manager", "Logistics Manager", "HR Business Partner", "Senior HR Business Partner", "People Partner", "HR Manager", "People Operations Manager", "Talent Acquisition Partner", "Organizational Development Manager", "Employee Experience Manager"];
const pilotQuestions = [
  "How easy was it to understand what Carvio does?",
  "How easy was it to add and manage applications?",
  "How useful was the Networking area?",
  "How valuable was Precision Job Search?",
  "How useful were the insights and recommendations?",
  "How helpful did Message Studio feel?",
  "How supportive and appropriate was Carvio Reset?",
  "How likely are you to use Carvio again next week?",
];
const emptyMessageProfile: MessageProfile = { recipientType: "Recruiter", tone: "Warm & professional", intent: "Introduce myself", recipientName: "", recipientEmail: "", company: "", role: "", senderName: "", value: "", context: "" };

const statusStyles: Record<ApplicationStatus, string> = {
  Considering: "border-cyan-400/25 bg-cyan-400/10 text-cyan-800",
  Applied: "border-sky-400/25 bg-sky-400/10 text-sky-800",
  Interview: "border-teal-700/25 bg-teal-700/10 text-teal-700",
  Offer: "border-emerald-400/25 bg-emerald-400/10 text-emerald-200",
  Accepted: "border-teal-500/30 bg-teal-500/12 text-teal-700",
  "Follow-up due": "border-amber-400/30 bg-amber-400/10 text-amber-200",
  Rejected: "border-rose-400/20 bg-rose-400/10 text-rose-200",
  Withdrawn: "border-slate-400/20 bg-slate-400/10 text-slate-300",
};

const emptyApplication: ApplicationDraft = {
  company: "",
  companyWebsite: "",
  logoUrl: "",
  role: "",
  status: "Considering",
  trafficLight: "none",
  source: "",
  location: "",
  country: "",
  workModel: "",
  priority: "Medium",
  appliedDate: "",
  contactName: "",
  jobUrl: "",
  jobDescription: "",
  requirements: "",
  requirementEvidence: [],
  interviewPreparation: { companyResearch: "", starStories: "", interviewerQuestions: "", gapsToExplain: "", postInterviewNotes: "", questionsAsked: "", positiveSignals: "", concerns: "", thankYouHighlight: "", thankYouSentAt: "", thankYouFollowUpDue: "", followUpAction: "", followUpDue: "", updatedAt: "" },
  offerDetails: { baseSalary: "", currency: "ILS", bonus: "", equity: "", benefits: "", titleLevel: "", startDate: "", responseDeadline: "", workModel: "", additionalTerms: "", verifiedAt: "", negotiationTopics: [
    { id: "base-salary", topic: "Base salary", status: "Not discussed", original: "", target: "", outcome: "" },
    { id: "bonus", topic: "Bonus", status: "Not discussed", original: "", target: "", outcome: "" },
    { id: "equity", topic: "Equity", status: "Not discussed", original: "", target: "", outcome: "" },
    { id: "title-level", topic: "Title / level", status: "Not discussed", original: "", target: "", outcome: "" },
    { id: "work-model", topic: "Work model", status: "Not discussed", original: "", target: "", outcome: "" },
    { id: "start-date", topic: "Start date", status: "Not discussed", original: "", target: "", outcome: "" },
  ], decisionOutcome: "Undecided", decisionReason: "", decisionLearning: "", decisionDate: "" },
  capturedAt: "",
  salary: "",
  budgetRange: "",
  salaryCurrency: "ILS",
  nextStep: "",
  nextStepDue: "",
  eventType: "Interview",
  eventDateTime: "",
  processStages: [],
  linkedContactIds: [],
  lastActivityAt: "",
  notes: "",
};

const emptyContact: ContactDraft = {
  name: "",
  company: "",
  role: "",
  relationship: "",
  trafficLight: "none",
  email: "",
  phone: "",
  linkedInUrl: "",
  lastContactDate: "",
  nextAction: "",
  nextActionDue: "",
  eventType: "Networking meeting",
  eventDateTime: "",
  linkedApplicationId: "",
  notes: "",
};

// Synthetic sample CV and profile, used only in the labelled demo workspace. Not a real person.
// One identity per tool, shared by the Overview cards and the Tools list so the same tool never appears under two names.
const HOME_TOOL_IDS = ["studio", "interview", "cv"] as const;
// The offer review tool is switched off for now (kept in code so it can return).
const OFFER_REVIEW_ENABLED = false;
// The post writer is switched off for now too (kept in code so it can return).
const SOCIAL_POST_ENABLED = false;
const PICKER_TOOL_IDS = (["studio", "interview", "cv", ...(OFFER_REVIEW_ENABLED ? ["offer"] : []), ...(SOCIAL_POST_ENABLED ? ["social"] : [])]) as readonly CareerTool[];
function careerToolMeta(language: string) {
  const he = language === "he";
  return {
    studio: { Icon: MessagesSquare, title: he ? "כתיבת פנייה אישית" : "Write a personal message", detail: he ? "פנייה, מעקב או הודעת תודה" : "Outreach, follow-up or thank-you" },
    interview: { Icon: Target, title: he ? "הכנה לראיון" : "Prepare for an interview", detail: he ? "שאלות ותרגול לפי המשרה" : "Role-specific questions and practice" },
    cv: { Icon: FileCheck2, title: he ? "התאמת קורות חיים למשרה" : "Match your CV to a job", detail: he ? "שורות מתאימות, פערים וסדר מוצע" : "Matching lines, gaps and a suggested order" },
    offer: { Icon: Scale, title: he ? "בדיקת הצעה" : "Review an offer", detail: he ? "תנאים, פערים ושאלות להחלטה" : "Terms, gaps, and decision questions" },
    social: { Icon: Sparkles, title: he ? "כתיבת פוסט מקצועי" : "Write a professional post", detail: he ? "רעיון קצר לפרסום בשליטתכם" : "A concise draft you control" },
  } as const;
}

const demoResume: ResumeFile = {
  id: "demo-cv", name: "Sample CV (demo, fictional).txt", size: 900, type: "text/plain", addedAt: "2026-07-01", readState: "ready",
  extractedText: [
    "Led a design system used by six product teams, with shared components and accessibility guidelines.",
    "Ran user research and usability testing for a checkout redesign across three markets.",
    "Worked daily with product managers and engineers to ship a mobile onboarding flow.",
    "Shipped end-to-end product work from discovery to launch for a subscription app.",
  ].join("\n"),
};
const demoProfile = { name: "Dana Demo (sample)", targetRole: "Senior Product Designer", professionalSummary: "Sample profile: product designer focused on design systems and research-led product work." };

const demoApplications: Partial<Application>[] = [
  {
    id: "demo-app-1",
    company: "Northstar Labs",
    companyWebsite: "",
    logoUrl: "",
    role: "Senior Product Designer",
    status: "Interview",
    trafficLight: "green",
    source: "Referral",
    location: "London",
    workModel: "Hybrid",
    priority: "High",
    appliedDate: "2026-07-10",
    contactName: "Mina Chen",
    jobUrl: "",
    salary: "",
    salaryCurrency: "GBP",
    nextStep: "Prepare two portfolio stories",
    nextStepDue: "2026-07-24",
    eventType: "Second interview",
    eventDateTime: "2026-07-25T10:00",
    notes: "Interview with the product design lead.",
    requirements: "Design systems experience at scale\nUser research and usability testing\nCollaboration with product managers and engineers\nPortfolio of shipped end-to-end product work",
  },
  {
    id: "demo-app-2",
    company: "Lumen Studio",
    companyWebsite: "",
    logoUrl: "",
    role: "Product Designer",
    status: "Applied",
    trafficLight: "yellow",
    source: "Company website",
    location: "Remote",
    workModel: "Remote",
    priority: "Medium",
    appliedDate: "2026-07-15",
    contactName: "",
    jobUrl: "",
    salary: "",
    salaryCurrency: "EUR",
    nextStep: "Check for a response next week",
    nextStepDue: "2026-07-26",
    eventType: "Recruiter call",
    eventDateTime: "",
    notes: "Applied through the company careers page.",
  },
  {
    id: "demo-app-3",
    company: "Orbit Health",
    companyWebsite: "",
    logoUrl: "",
    role: "Senior UX Researcher",
    status: "Follow-up due",
    trafficLight: "red",
    source: "LinkedIn",
    location: "Berlin",
    workModel: "Remote",
    priority: "High",
    appliedDate: "2026-07-04",
    contactName: "",
    jobUrl: "",
    salary: "",
    salaryCurrency: "EUR",
    nextStep: "Send portfolio follow-up",
    nextStepDue: "2026-07-18",
    eventType: "Recruiter call",
    eventDateTime: "",
    notes: "Recruiter requested two relevant case studies.",
  },
  {
    id: "demo-app-4",
    company: "Canva",
    companyWebsite: "https://www.canva.com",
    logoUrl: "",
    role: "Lead Product Designer",
    status: "Interview",
    trafficLight: "green",
    source: "Recruiter",
    location: "Amsterdam",
    country: "Netherlands",
    workModel: "Hybrid",
    priority: "High",
    appliedDate: "2026-07-21",
    contactName: "Sophie van Dijk",
    jobUrl: "https://www.canva.com/careers/",
    salary: "85000",
    budgetRange: "€80,000–€92,000 annually",
    salaryCurrency: "EUR",
    nextStep: "Prepare a product strategy case study",
    nextStepDue: "2026-07-29",
    eventType: "Hiring manager interview",
    eventDateTime: "2026-07-30T11:00",
    processStages: [
      { id: "demo-app-4-stage-1", name: "Application submitted", date: "2026-07-21", trafficLight: "green" },
      { id: "demo-app-4-stage-2", name: "Recruiter call", date: "2026-07-24", trafficLight: "green" },
      { id: "demo-app-4-stage-3", name: "Hiring manager interview", date: "2026-07-30", trafficLight: "yellow" },
    ],
    notes: "Strong culture fit. Prepare examples of design leadership across distributed teams.",
  },
  {
    id: "demo-app-5",
    company: "Booking.com",
    companyWebsite: "https://www.booking.com",
    logoUrl: "",
    role: "Design Manager",
    status: "Follow-up due",
    trafficLight: "yellow",
    source: "LinkedIn",
    location: "Amsterdam",
    country: "Netherlands",
    workModel: "Hybrid",
    priority: "High",
    appliedDate: "2026-07-12",
    contactName: "Daniel Rossi",
    jobUrl: "https://jobs.booking.com/",
    salary: "98000",
    budgetRange: "€95,000–€110,000 annually",
    salaryCurrency: "EUR",
    nextStep: "Send a concise follow-up to the recruiter",
    nextStepDue: "2026-07-27",
    eventType: "Recruiter screen",
    eventDateTime: "2026-07-20T09:30",
    processStages: [
      { id: "demo-app-5-stage-1", name: "Application submitted", date: "2026-07-12", trafficLight: "green" },
      { id: "demo-app-5-stage-2", name: "Recruiter screen", date: "2026-07-20", trafficLight: "green" },
      { id: "demo-app-5-stage-3", name: "Hiring manager review", date: "2026-07-24", trafficLight: "yellow" },
    ],
    notes: "Recruiter said the team would respond within five business days.",
  },
  {
    id: "demo-app-6",
    company: "Miro",
    companyWebsite: "https://miro.com",
    logoUrl: "",
    role: "Principal UX Designer",
    status: "Offer",
    trafficLight: "green",
    source: "Referral",
    location: "Berlin",
    country: "Germany",
    workModel: "Remote",
    priority: "High",
    appliedDate: "2026-06-18",
    contactName: "Lea Schneider",
    jobUrl: "https://miro.com/careers/",
    salary: "105000",
    budgetRange: "€100,000–€112,000 annually plus equity",
    salaryCurrency: "EUR",
    nextStep: "Review the offer and prepare negotiation questions",
    nextStepDue: "2026-07-28",
    eventType: "Offer conversation",
    eventDateTime: "2026-07-28T15:00",
    processStages: [
      { id: "demo-app-6-stage-1", name: "Recruiter call", date: "2026-06-23", trafficLight: "green" },
      { id: "demo-app-6-stage-2", name: "Portfolio interview", date: "2026-07-02", trafficLight: "green" },
      { id: "demo-app-6-stage-3", name: "Panel interview", date: "2026-07-14", trafficLight: "green" },
      { id: "demo-app-6-stage-4", name: "Offer", date: "2026-07-26", trafficLight: "green" },
    ],
    notes: "Offer is compelling. Clarify equity terms, learning budget, and travel expectations.",
  },
  {
    id: "demo-app-7",
    company: "Spotify",
    companyWebsite: "https://www.spotify.com",
    logoUrl: "",
    role: "Senior Product Designer",
    status: "Rejected",
    trafficLight: "red",
    source: "Company careers page",
    location: "Stockholm",
    country: "Sweden",
    workModel: "Hybrid",
    priority: "Medium",
    appliedDate: "2026-06-05",
    contactName: "Emma Lind",
    jobUrl: "https://www.lifeatspotify.com/jobs",
    salary: "90000",
    budgetRange: "SEK 900,000–1,050,000 annually",
    salaryCurrency: "Other",
    nextStep: "Capture interview learning and close the loop",
    nextStepDue: "2026-07-22",
    eventType: "Final interview",
    eventDateTime: "2026-07-15T13:00",
    processStages: [
      { id: "demo-app-7-stage-1", name: "Initial screen", date: "2026-06-12", trafficLight: "green" },
      { id: "demo-app-7-stage-2", name: "Portfolio review", date: "2026-06-25", trafficLight: "green" },
      { id: "demo-app-7-stage-3", name: "Final interview", date: "2026-07-15", trafficLight: "red" },
    ],
    notes: "Positive feedback on craft; the selected candidate had deeper marketplace experience.",
  },
  {
    id: "demo-app-8",
    company: "Adyen",
    companyWebsite: "https://www.adyen.com",
    logoUrl: "",
    role: "Product Design Lead",
    status: "Applied",
    trafficLight: "none",
    source: "Networking",
    location: "Amsterdam",
    country: "Netherlands",
    workModel: "On-site",
    priority: "Medium",
    appliedDate: "2026-07-26",
    contactName: "Noah de Boer",
    jobUrl: "https://careers.adyen.com/",
    salary: "92000",
    budgetRange: "Not shared",
    salaryCurrency: "EUR",
    nextStep: "Ask Noah for context about the design organization",
    nextStepDue: "2026-07-31",
    eventType: "Informational interview",
    eventDateTime: "2026-08-01T10:30",
    processStages: [
      { id: "demo-app-8-stage-1", name: "Application submitted", date: "2026-07-26", trafficLight: "none" },
    ],
    notes: "Warm introduction through a former colleague. Role emphasizes complex B2B workflows.",
  },
  {
    id: "demo-app-9",
    company: "Personio",
    companyWebsite: "https://www.personio.com",
    logoUrl: "",
    role: "Staff Product Designer",
    status: "Withdrawn",
    trafficLight: "red",
    source: "Indeed",
    location: "Munich",
    country: "Germany",
    workModel: "Hybrid",
    priority: "Low",
    appliedDate: "2026-05-19",
    contactName: "Lukas Weber",
    jobUrl: "https://www.personio.com/about-personio/careers/",
    salary: "88000",
    budgetRange: "€82,000–€90,000 annually",
    salaryCurrency: "EUR",
    nextStep: "Archive the opportunity",
    nextStepDue: "2026-06-30",
    eventType: "Hiring manager interview",
    eventDateTime: "2026-06-10T16:00",
    processStages: [
      { id: "demo-app-9-stage-1", name: "Recruiter call", date: "2026-05-27", trafficLight: "green" },
      { id: "demo-app-9-stage-2", name: "Hiring manager interview", date: "2026-06-10", trafficLight: "yellow" },
      { id: "demo-app-9-stage-3", name: "Candidate withdrew", date: "2026-06-18", trafficLight: "red" },
    ],
    notes: "Withdrew after learning that the required office schedule was not flexible enough.",
  },
];

const demoContacts: Contact[] = [
  {
    id: "demo-contact-1",
    name: "Mina Chen",
    company: "Northstar Labs",
    role: "VP Design",
    relationship: "Former colleague",
    trafficLight: "green",
    email: "",
    phone: "",
    linkedInUrl: "",
    lastContactDate: "2026-07-16",
    nextAction: "Ask about the design team",
    nextActionDue: "2026-07-23",
    eventType: "Coffee chat",
    eventDateTime: "2026-07-24T14:00",
    notes: "Available for a short chat this week.",
  },
  {
    id: "demo-contact-2",
    name: "Ari Malik",
    company: "Lumen Studio",
    role: "Principal Engineer",
    relationship: "Second-degree connection",
    trafficLight: "yellow",
    email: "",
    phone: "",
    linkedInUrl: "",
    lastContactDate: "2026-07-12",
    nextAction: "Thank Ari for the introduction",
    nextActionDue: "2026-07-22",
    eventType: "Networking call",
    eventDateTime: "",
    notes: "Connected through a former teammate.",
  },
];

function makeId(prefix: string) {
  return `${prefix}-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
}

function readStored<T>(key: string, fallback: T): T {
  try {
    const value = workspaceStorage().getItem(key);
    return value ? (JSON.parse(value) as T) : fallback;
  } catch {
    return fallback;
  }
}

function workspaceStorage(): Storage {
  return new URLSearchParams(window.location.search).get("demo") === "1" ? window.sessionStorage : window.localStorage;
}

const hebrewDemoActions: Record<string, string> = {
  "Prepare two portfolio stories": "להכין שני סיפורים מתיק העבודות",
  "Check for a response next week": "לבדוק בשבוע הבא אם התקבלה תשובה",
  "Send portfolio follow-up": "לשלוח הודעת המשך לגבי תיק העבודות",
  "Prepare a product strategy case study": "להכין מקרה בוחן על אסטרטגיית מוצר",
  "Send a concise follow-up to the recruiter": "לשלוח הודעת המשך קצרה למגייסת",
  "Review the offer and prepare negotiation questions": "לעבור על ההצעה ולהכין שאלות למשא ומתן",
  "Archive the opportunity": "להעביר את ההזדמנות לארכיון",
};

function displayApplicationAction(application: Application, language: Language) {
  if (language === "he" && application.id.startsWith("demo-app-")) {
    return hebrewDemoActions[application.nextStep] || application.nextStep;
  }
  return application.nextStep;
}

function relativeDemoApplications() {
  const date = (offset: number) => { const value = new Date(); value.setDate(value.getDate() + offset); return `${value.getFullYear()}-${String(value.getMonth() + 1).padStart(2, "0")}-${String(value.getDate()).padStart(2, "0")}`; };
  return demoApplications.map((item, index) => ({ ...item, appliedDate: date(-7 - index), lastActivityAt: new Date().toISOString(), nextStepDue: item.nextStepDue ? `${date(1 + index)}T10:00` : "", eventDateTime: item.eventDateTime ? `${date(2 + index)}T11:00` : "", processStages: item.processStages?.map((stage, i) => ({ ...stage, date: date(-3 + i), dateTime: undefined })) }));
}

function normalizeApplication(input: Partial<Application>): Application {
  const value = withLegacyRequirements(input);
  const storedOffer = value.offerDetails;
  const negotiationStatuses: NegotiationStatus[] = ["Not discussed", "In discussion", "Agreed", "Declined"];
  const decisionOutcomes: OfferDecisionOutcome[] = ["Undecided", "Accepted", "Declined", "More time requested"];
  const negotiationTopics = emptyApplication.offerDetails.negotiationTopics.map((fallbackTopic) => {
    const storedTopic = Array.isArray(storedOffer?.negotiationTopics)
      ? storedOffer.negotiationTopics.find((item) => item?.topic === fallbackTopic.topic)
      : null;
    return {
      ...fallbackTopic,
      ...(storedTopic || {}),
      id: storedTopic?.id || fallbackTopic.id,
      status: negotiationStatuses.includes(storedTopic?.status as NegotiationStatus) ? storedTopic!.status : "Not discussed",
    };
  });
  return {
    ...emptyApplication,
    ...value,
    ...migrateSource(value),
    id: value.id || makeId("app"),
    status: applicationStatuses.includes(value.status as ApplicationStatus) ? value.status as ApplicationStatus : "Considering",
    trafficLight: trafficLights.includes(value.trafficLight as TrafficLight) ? value.trafficLight as TrafficLight : "none",
    processStages: Array.isArray(value.processStages) ? value.processStages.map((stage) => ({
      id: stage.id || makeId("stage"),
      name: stage.name || "",
      date: stage.date || "",
      dateTime: stage.dateTime || "",
      trafficLight: trafficLights.includes(stage.trafficLight as TrafficLight) ? stage.trafficLight : "none",
      note: stage.note || "",
      nextTask: stage.nextTask || "",
    })) : [],
    requirementEvidence: syncRequirementEvidence(
      value.requirements || "",
      Array.isArray(value.requirementEvidence) ? restorableRequirementEvidence(value.requirementEvidence) : [],
    ),
    interviewPreparation: {
      ...emptyApplication.interviewPreparation,
      ...(value.interviewPreparation || {}),
    },
    offerDetails: {
      ...emptyApplication.offerDetails,
      ...(storedOffer || {}),
      currency: ["ILS", "USD", "EUR", "GBP", "Other"].includes(storedOffer?.currency || "") ? storedOffer!.currency : "ILS",
      negotiationTopics,
      decisionOutcome: decisionOutcomes.includes(storedOffer?.decisionOutcome as OfferDecisionOutcome) ? storedOffer!.decisionOutcome : "Undecided",
    },
    linkedContactIds: Array.isArray(value.linkedContactIds) ? value.linkedContactIds.filter((id): id is string => typeof id === "string") : [],
    lastActivityAt: value.lastActivityAt || value.appliedDate || "",
  };
}

function normalizeContact(value: Partial<Contact> & { companyRole?: string }): Contact {
  const legacyParts = value.companyRole?.split(" at ") || [];
  return {
    ...emptyContact,
    ...value,
    id: value.id || makeId("contact"),
    company: value.company || legacyParts[1] || "",
    role: value.role || legacyParts[0] || value.companyRole || "",
    trafficLight: trafficLights.includes(value.trafficLight as TrafficLight) ? value.trafficLight as TrafficLight : "none",
  };
}

function isPast(dateValue: string) {
  if (!dateValue) return false;
  const endOfDay = new Date(/^\d{4}-\d{2}-\d{2}$/.test(dateValue) ? `${dateValue}T23:59:59` : dateValue);
  return endOfDay.getTime() < Date.now();
}

function daysPast(dateValue: string) {
  if (!dateValue || !isPast(dateValue)) return 0;
  const timestamp = new Date(/^\d{4}-\d{2}-\d{2}$/.test(dateValue) ? `${dateValue}T23:59:59` : dateValue).getTime();
  return Number.isFinite(timestamp) ? Math.max(1, Math.floor((Date.now() - timestamp) / 86400000)) : 0;
}

function workspaceActionReason(application: Application, language: "en" | "he") {
  if (daysPast(application.nextStepDue) > 21) {
    return language === "he"
      ? "התאריך ישן ולא בהכרח עדיין רלוונטי. בדקו אם התהליך פעיל, עדכנו אותו או העבירו אותו לסגורות."
      : "This date is old and may no longer be relevant. Check whether the process is active, update it, or move it to Closed.";
  }
  if (application.nextStepDue && isPast(application.nextStepDue)) {
    return language === "he"
      ? "תאריך היעד חלף. פעולה קצרה עכשיו תמנע מהמועמדות ליפול בין הכיסאות."
      : "The due date has passed. A small move now keeps this opportunity from falling through the cracks.";
  }
  if (application.eventDateTime && !isPast(application.eventDateTime)) {
    return language === "he"
      ? "יש אירוע קרוב. הכנה ממוקדת מראש תעזור לכם להגיע עם הקשר ובהירות."
      : "An event is coming up. Focused preparation now will help you arrive with context and clarity.";
  }
  if (!application.nextStep) {
    return language === "he"
      ? "עדיין לא הוגדר צעד המשך. בחירה אחת ברורה תעזור לשמור על תנופה."
      : "There is no next move yet. Choosing one clear action will keep momentum visible.";
  }
  return language === "he"
    ? "זהו הצעד הבא ששמרתם להזדמנות הזו—השלמתו תשמור את התהליך בתנועה."
    : "This is the next move saved for this opportunity—completing it keeps the process moving.";
}


function syncRequirementEvidence(requirements: string, current: RequirementEvidence[]) {
  const existingIds = new Map(current.map(item => [item.requirement.trim().toLowerCase(), item.id]));
  const existing = new Map(current.map((item) => [item.requirement.trim().toLowerCase(), item.evidence]));
  const existingCategories = new Map(current.map((item) => [item.requirement.trim().toLowerCase(), item.category]));
  return uniqueRequirements(splitRequirementText(requirements)).map((requirement) => ({
    id: existingIds.get(requirement.toLowerCase()) || makeId("requirement"),
    requirement,
    evidence: existing.get(requirement.toLowerCase()) || "",
    category: existingCategories.get(requirement.toLowerCase()) || requirementCategory(requirement),
  }));
}

function jobReadinessChecklist(application: Application, language: "en" | "he") {
  const requirementCount = application.requirementEvidence.length || uniqueRequirements(splitRequirementText(application.requirements)).length;
  const evidenceCount = evidenceForRequirements(application.requirementEvidence, application.evidenceItems || [], application.id).filter((item) => item.evidence.trim().length >= 12).length;
  const hasContact = Boolean(application.contactName.trim() || application.linkedContactIds?.length);
  const items: ReadinessItem[] = [
    { target: "job-url", status: application.jobUrl.trim() ? "complete" : "missing", label: language === "he" ? "קישור למקור" : "Source link", detail: application.jobUrl.trim() ? (language === "he" ? "אפשר לחזור למודעה המקורית." : "The original listing is available.") : (language === "he" ? "אין קישור למודעה המקורית." : "No original listing link is saved."), action: language === "he" ? "הוספת קישור" : "Add link", group: "role" },
    { target: "job-description", status: application.jobDescription.trim().length >= 80 ? "complete" : application.jobDescription.trim() ? "improve" : "missing", label: language === "he" ? "תיאור המשרה" : "Job description", detail: application.jobDescription.trim().length >= 80 ? (language === "he" ? "נשמר תיאור שימושי כמקור אמת." : "A useful source-of-truth description is saved.") : application.jobDescription.trim() ? (language === "he" ? "התיאור קצר מדי להכנה מדויקת." : "The description is too short for reliable preparation.") : (language === "he" ? "עדיין לא נשמר תיאור משרה." : "No job description is saved yet."), action: language === "he" ? (application.jobDescription.trim() ? "שיפור התיאור" : "הוספת תיאור") : (application.jobDescription.trim() ? "Improve description" : "Add description"), group: "role" },
    { target: "requirements", status: requirementCount >= 3 ? "complete" : requirementCount ? "improve" : "missing", label: language === "he" ? "דרישות מסודרות" : "Organized requirements", detail: requirementCount >= 3 ? (language === "he" ? `${requirementCount} דרישות מוכנות לשימוש.` : `${requirementCount} requirements are ready to use.`) : requirementCount ? (language === "he" ? "נשמרו מעט דרישות; כדאי לבדוק שלא חסר מידע." : "Only a few requirements are saved; check for missing context.") : (language === "he" ? "לא נשמרו דרישות מהמשרה." : "No role requirements are saved."), action: language === "he" ? (requirementCount ? "בדיקת דרישות" : "זיהוי דרישות") : (requirementCount ? "Review requirements" : "Detect requirements"), group: "role" },
    { target: "evidence", status: requirementCount > 0 && evidenceCount >= Math.min(2, requirementCount) ? "complete" : evidenceCount ? "improve" : "missing", label: language === "he" ? "ראיות מהניסיון" : "Evidence from experience", detail: evidenceCount ? (language === "he" ? `${evidenceCount} דרישות מגובות בדוגמה אמיתית.` : `${evidenceCount} requirements have a real proof point.`) : (language === "he" ? "עדיין אין דוגמאות שמוכיחות התאמה." : "No proof points demonstrate fit yet."), action: language === "he" ? (evidenceCount ? "השלמת ראיות" : "הוספת ראיות") : (evidenceCount ? "Complete evidence" : "Add evidence"), group: "application" },
    { target: "contact", status: hasContact ? "complete" : "missing", label: language === "he" ? "איש קשר" : "Contact", detail: hasContact ? (language === "he" ? "יש איש קשר שמקושר להזדמנות." : "A contact is connected to this opportunity.") : (language === "he" ? "אין עדיין איש קשר בחברה." : "No company contact is connected yet."), action: language === "he" ? "הוספת איש קשר" : "Add contact", group: "application" },
    { target: "next-action", status: application.nextStep.trim() && application.nextStepDue ? "complete" : application.nextStep.trim() ? "improve" : "missing", label: language === "he" ? "הפעולה הבאה" : "Next action", detail: application.nextStep.trim() && application.nextStepDue ? (language === "he" ? "נשמרו פעולה ומועד יעד." : "An action and due date are saved.") : application.nextStep.trim() ? (language === "he" ? "הפעולה קיימת, אך חסר מועד יעד." : "The action is defined, but it has no due date.") : (language === "he" ? "לא הוגדרה פעולה שתניע את התהליך." : "No action is defined to move the process forward."), action: language === "he" ? (application.nextStep.trim() ? "הוספת מועד" : "הגדרת פעולה") : (application.nextStep.trim() ? "Add due date" : "Set action"), group: "application" },
  ];
  return { items, ready: items.filter((item) => item.status === "complete").length };
}

function offerReadiness(application: Application, language: "en" | "he") {
  const offer = application.offerDetails;
  const fields = [offer.baseSalary, offer.benefits, offer.titleLevel, offer.startDate, offer.responseDeadline, offer.workModel];
  const missingLabels = [
    language === "he" ? "שכר מוצע" : "offered salary",
    language === "he" ? "הטבות" : "benefits",
    language === "he" ? "תפקיד או דרגה" : "title or level",
    language === "he" ? "תאריך התחלה" : "start date",
    language === "he" ? "מועד החלטה" : "decision deadline",
    language === "he" ? "מודל עבודה" : "work model",
  ].filter((_, index) => !fields[index]);
  const score = Math.round(((fields.length - missingLabels.length) / fields.length) * 100);
  const deadline = offer.responseDeadline ? new Date(`${offer.responseDeadline}T23:59:59`) : null;
  const daysRemaining = deadline ? Math.ceil((deadline.getTime() - Date.now()) / 86400000) : null;
  const state = daysRemaining !== null && daysRemaining < 0
    ? (language === "he" ? "ההחלטה באיחור" : "Decision overdue")
    : daysRemaining !== null && daysRemaining <= 3
      ? (language === "he" ? "מועד ההחלטה מתקרב" : "Deadline approaching")
      : missingLabels.length
        ? (language === "he" ? "התנאים אינם מלאים" : "Terms incomplete")
        : (language === "he" ? "מוכן לבדיקה" : "Ready to review");
  return { score, missingLabels, daysRemaining, state };
}

function negotiationTopicLabel(topic: NegotiationTopic["topic"], language: "en" | "he") {
  if (language === "en") return topic;
  return ({
    "Base salary": "שכר בסיס",
    Bonus: "בונוס",
    Equity: "הון / מניות",
    "Title / level": "תפקיד / דרגה",
    "Work model": "מודל עבודה",
    "Start date": "תאריך התחלה",
  } as Record<NegotiationTopic["topic"], string>)[topic];
}

function negotiationStatusLabel(status: NegotiationStatus, language: "en" | "he") {
  if (language === "en") return status;
  return ({
    "Not discussed": "טרם נדון",
    "In discussion": "בדיון",
    Agreed: "אושר",
    Declined: "נדחה",
  } as Record<NegotiationStatus, string>)[status];
}

function offerDecisionLabel(outcome: OfferDecisionOutcome, language: "en" | "he") {
  if (language === "en") return outcome;
  return ({
    Undecided: "טרם התקבלה החלטה",
    Accepted: "ההצעה התקבלה",
    Declined: "ההצעה נדחתה",
    "More time requested": "התבקשה הארכה",
  } as Record<OfferDecisionOutcome, string>)[outcome];
}

function landingVisibleForUrl(search: string) {
  const params = new URLSearchParams(search);
  if (params.get("welcome") === "1") return true;
  return params.get("workspace") !== "1";
}

function formatDate(language: Language, value: string, includeTime = false) {
  if (!value) return "";
  const hasTime = value.includes("T");
  const date = new Date(includeTime || hasTime ? value : `${value}T12:00:00`);
  if (Number.isNaN(date.getTime())) return "";
  return new Intl.DateTimeFormat(language, includeTime || hasTime ? { dateStyle: "medium", timeStyle: "short" } : { dateStyle: "medium" }).format(date);
}

function calendarDates(value: string) {
  const allDay = /^\d{4}-\d{2}-\d{2}$/.test(value);
  const start = new Date(value);
  const end = new Date(start.getTime() + (allDay ? 24 : 1) * 60 * 60 * 1000);
  const compact = (date: Date) => date.toISOString().replace(/[-:]/g, "").replace(/\.\d{3}/, "");
  const compactDay = (date: Date) => date.toISOString().slice(0, 10).replace(/-/g, "");
  return { start, end, allDay, google: allDay ? `${compactDay(start)}/${compactDay(end)}` : `${compact(start)}/${compact(end)}`, icsStart: compact(start), icsEnd: compact(end), icsDayStart: compactDay(start), icsDayEnd: compactDay(end) };
}

function escapeICS(value: string) {
  return value.replace(/\\/g, "\\\\").replace(/\n/g, "\\n").replace(/,/g, "\\,").replace(/;/g, "\\;");
}

function googleCalendarUrl(title: string, dateTime: string, details: string, location = "") {
  const dates = calendarDates(dateTime);
  const params = new URLSearchParams({ action: "TEMPLATE", text: title, dates: dates.google, details, location });
  return `https://calendar.google.com/calendar/render?${params.toString()}`;
}

function outlookCalendarUrl(title: string, dateTime: string, details: string, location = "") {
  const dates = calendarDates(dateTime);
  const params = new URLSearchParams({ path: "/calendar/action/compose", rru: "addevent", subject: title, startdt: dates.start.toISOString(), enddt: dates.end.toISOString(), body: details, location, allday: String(dates.allDay) });
  return `https://outlook.live.com/calendar/0/deeplink/compose?${params.toString()}`;
}

function calendarICS(title: string, dateTime: string, details: string, location = "") {
  const dates = calendarDates(dateTime);
  return [
    "BEGIN:VCALENDAR", "VERSION:2.0", "PRODID:-//Carvio//Career Calendar//EN", "CALSCALE:GREGORIAN", "METHOD:PUBLISH",
    "BEGIN:VEVENT", `UID:${makeId("carvio")}@carvio`, `DTSTAMP:${new Date().toISOString().replace(/[-:]/g, "").replace(/\.\d{3}/, "")}`,
    dates.allDay ? `DTSTART;VALUE=DATE:${dates.icsDayStart}` : `DTSTART:${dates.icsStart}`,
    dates.allDay ? `DTEND;VALUE=DATE:${dates.icsDayEnd}` : `DTEND:${dates.icsEnd}`, `SUMMARY:${escapeICS(title)}`,
    `DESCRIPTION:${escapeICS(details)}`, `LOCATION:${escapeICS(location)}`, "END:VEVENT", "END:VCALENDAR",
  ].join("\r\n");
}

type ApplicationCalendarEvent = { title: string; dateTime: string; details: string; location: string; isPast: boolean; allDay: boolean; stageName: string };

function applicationCalendarEvent(application: Application, language: Language): ApplicationCalendarEvent | null {
  const meetingDate = application.eventDateTime && !Number.isNaN(Date.parse(application.eventDateTime)) ? application.eventDateTime : "";
  const meetingDay = meetingDate.slice(0, 10);
  const candidates = [
    ...(meetingDate ? [{ name: application.eventType || (language === "he" ? "פגישה בתהליך" : "Application meeting"), dateTime: meetingDate, allDay: false, note: application.notes, nextTask: application.nextStep }] : []),
    ...application.processStages.filter((stage) => (stage.dateTime || stage.date) && (stage.dateTime || stage.date) !== meetingDay && !Number.isNaN(Date.parse(stage.dateTime || `${stage.date}T12:00:00`))).map((stage) => ({ name: stage.name || (language === "he" ? "שלב בתהליך" : "Application stage"), dateTime: stage.dateTime || stage.date, allDay: !stage.dateTime, note: stage.note || "", nextTask: stage.nextTask || "" })),
  ];
  if (!candidates.length) return null;
  const now = Date.now();
  const timestamp = (candidate: { dateTime: string; allDay: boolean }) => new Date(candidate.allDay ? `${candidate.dateTime}T23:59:59` : candidate.dateTime).getTime();
  const upcoming = candidates.filter((candidate) => timestamp(candidate) >= now).sort((a, b) => timestamp(a) - timestamp(b));
  const selected = upcoming[0] || candidates.sort((a, b) => timestamp(b) - timestamp(a))[0];
  const isPastEvent = timestamp(selected) < now;
  const title = language === "he" ? `${selected.name} · ${application.role} ב־${application.company}` : `${selected.name}: ${application.role} at ${application.company}`;
  const details = [
    `${language === "he" ? "חברה" : "Company"}: ${application.company}`,
    `${language === "he" ? "תפקיד" : "Role"}: ${application.role}`,
    `${language === "he" ? "שלב" : "Stage"}: ${selected.name}`,
    selected.nextTask || application.nextStep ? `${language === "he" ? "הצעד הבא" : "Next step"}: ${selected.nextTask || application.nextStep}` : "",
    selected.note || application.notes,
    application.jobUrl ? `${language === "he" ? "קישור למשרה" : "Job link"}: ${application.jobUrl}` : "",
  ].filter(Boolean).join("\n");
  return { title, dateTime: selected.dateTime, details, location: application.location || "", isPast: isPastEvent, allDay: selected.allDay, stageName: selected.name };
}

function openGoogleCalendar(title: string, dateTime: string, details: string, location = "") {
  if (!dateTime) return;
  window.open(googleCalendarUrl(title, dateTime, details, location), "_blank", "noopener,noreferrer");
}

function downloadICS(title: string, dateTime: string, details: string, location = "") {
  if (!dateTime) return;
  const ics = calendarICS(title, dateTime, details, location);
  const url = URL.createObjectURL(new Blob([ics], { type: "text/calendar;charset=utf-8" }));
  const link = document.createElement("a");
  link.href = url;
  link.download = `${title.replace(/[^a-z0-9]+/gi, "-").toLowerCase() || "carvio-event"}.ics`;
  link.click();
  URL.revokeObjectURL(url);
}

function formatFileSize(bytes: number) {
  if (bytes < 1024 * 1024) return `${Math.max(1, Math.round(bytes / 1024))} KB`;
  return `${(bytes / 1024 / 1024).toFixed(1)} MB`;
}

function parseSalaryExpectation(value: string) {
  const numbers = value.replace(/,/g, "").match(/\d+(?:\.\d+)?/g)?.map(Number).filter((number) => Number.isFinite(number)) || [];
  if (!numbers.length) return null;
  const normalized = numbers.map((number) => /\bk\b/i.test(value) && number < 1000 ? number * 1000 : number);
  return normalized.reduce((sum, number) => sum + number, 0) / normalized.length;
}


async function extractResumeText(file: File) {
  const fileName = file.name.toLowerCase();
  if (file.type.startsWith("text/") || /\.(txt|md|rtf|csv)$/i.test(fileName)) {
    return (await file.text()).slice(0, 30000);
  }
  if (/\.docx$/i.test(fileName) || file.type === "application/vnd.openxmlformats-officedocument.wordprocessingml.document") {
    const mammoth = await import("mammoth");
    const result = await mammoth.extractRawText({ arrayBuffer: await file.arrayBuffer() });
    return result.value.slice(0, 30000);
  }
  if (/\.pdf$/i.test(fileName) || file.type === "application/pdf") {
    const pdfjs = await import("pdfjs-dist/legacy/build/pdf.mjs");
    await import("pdfjs-dist/legacy/build/pdf.worker.mjs");
    const document = await pdfjs.getDocument({ data: new Uint8Array(await file.arrayBuffer()) }).promise;
    const pages: string[] = [];
    for (let pageNumber = 1; pageNumber <= Math.min(document.numPages, 12); pageNumber += 1) {
      const page = await document.getPage(pageNumber);
      const content = await page.getTextContent();
      pages.push(pdfItemsToText(content.items.map((item) => ("str" in item ? { str: item.str, transform: item.transform, hasEOL: item.hasEOL } : { str: "" }))));
    }
    return normalizeExtracted(pages.join("\n\n")).slice(0, 30000);
  }
  return "";
}


function companyLogoFromWebsite(value: string) {
  const raw = value.trim();
  if (!raw) return "";
  try {
    const url = new URL(/^https?:\/\//i.test(raw) ? raw : `https://${raw}`);
    return `https://www.google.com/s2/favicons?domain=${encodeURIComponent(url.hostname)}&sz=128`;
  } catch {
    return "";
  }
}



function generateSocialPost(profile: PostProfile, language: Language) {
  const topic = profile.topic.trim() || (language === "he" ? "תובנה מקצועית שלמדתי לאחרונה" : "a professional lesson I learned recently");
  const audience = profile.audience.trim() || (language === "he" ? "אנשים בתחום שלי" : "people in my field");
  const point = profile.keyPoint.trim() || (language === "he" ? "התקדמות אמיתית מתחילה בצעד קטן ומדויק" : "real progress starts with one small, deliberate action");
  const cta = profile.callToAction.trim() || (language === "he" ? "מה הניסיון שלכם בנושא?" : "What has your experience been?");
  const hashtagSource = topic.split(/\s+/).filter((word) => word.length > 3).slice(0, 3).map((word) => `#${word.replace(/[^\p{L}\p{N}]/gu, "")}`).join(" ");
  const platformTag = profile.platform === "LinkedIn" ? "#CareerGrowth" : profile.platform === "Instagram" ? "#CareerJourney" : "#ProfessionalGrowth";
  const hook = language === "he"
    ? profile.tone === "Bold" ? `דעה שאולי לא כולם יסכימו איתה: ${point}.` : profile.tone === "Inspirational" ? `לפעמים שינוי גדול מתחיל ברגע קטן. ✨` : `לאחרונה אני חושב/ת הרבה על ${topic}.`
    : profile.tone === "Bold" ? `A view not everyone will agree with: ${point}.` : profile.tone === "Inspirational" ? "Sometimes a meaningful change begins with one small moment. ✨" : `I’ve been thinking a lot about ${topic}.`;
  const goalBridge = language === "he"
    ? ({
        "Share expertise": "הנה התובנה המקצועית שהפכה עבורי את הרעיון לפרקטיקה:",
        "Tell a story": "החוויה הזו לימדה אותי משהו שלא היה ברור לי בהתחלה:",
        "Start a conversation": "אני משתף/ת את זה לא כתשובה סופית, אלא כהזמנה לשיחה:",
        "Celebrate a milestone": "זה רגע ששווה לעצור, להעריך וללמוד ממנו:",
        "Job-search visibility": "המסר הזה משקף גם את סוג העשייה וההשפעה שאני רוצה להביא לתפקיד הבא:",
      } as Record<PostProfile["goal"], string>)[profile.goal]
    : ({
        "Share expertise": "Here is the professional insight that made the idea practical for me:",
        "Tell a story": "The experience taught me something I could not see clearly at first:",
        "Start a conversation": "I’m sharing this not as a final answer, but as an invitation to compare perspectives:",
        "Celebrate a milestone": "This is a moment worth pausing to appreciate—and learn from:",
        "Job-search visibility": "It also reflects the kind of work and impact I want to bring to my next role:",
      } as Record<PostProfile["goal"], string>)[profile.goal];
  const body = language === "he"
    ? `${goalBridge}\n\nמה שהבנתי הוא ש${point}.\n\nעבור ${audience}, זו לא רק תיאוריה—זו דרך לקבל החלטות טובות יותר, ללמוד תוך כדי תנועה ולבנות אמון לאורך זמן.`
    : `${goalBridge}\n\nWhat I keep coming back to is this: ${point}.\n\nFor ${audience}, this is more than an idea—it is a practical way to make better decisions, learn in motion, and build trust over time.`;
  const platformOpening = profile.platform === "Instagram" ? "📌 " : profile.platform === "Facebook" ? "💭 " : "";
  const extra = profile.length === "Long"
    ? (language === "he" ? `\n\nשלוש שאלות שכדאי לקחת מכאן:\n1. מה כבר עובד?\n2. מה אפשר לפשט?\n3. מהו הצעד הקטן הבא?` : `\n\nThree questions worth taking away:\n1. What is already working?\n2. What could be simplified?\n3. What is the next small step?`)
    : profile.length === "Short" ? "" : (language === "he" ? `\n\nהמטרה היא לא שלמות. המטרה היא תנועה עם כוונה.` : `\n\nThe goal is not perfection. The goal is intentional movement.`);
  return `${platformOpening}${hook}\n\n${body}${extra}\n\n${cta}\n\n${hashtagSource} ${platformTag}`.trim();
}

const trafficLightMeta: Record<TrafficLight, { label: string; dot: string; card: string }> = {
  none: { label: "No signal", dot: "bg-white", card: "border-white/10" },
  green: { label: "Progressing", dot: "bg-emerald-400", card: "border-emerald-400/25" },
  yellow: { label: "Waiting", dot: "bg-amber-400", card: "border-amber-400/25" },
  red: { label: "Blocked / closed", dot: "bg-rose-400", card: "border-rose-400/25" },
};

const activeModalLayers = new Set<HTMLElement>();
let modalBodyOverflow = "";

function Modal({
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

  useLayoutEffect(() => {
    onCloseRef.current = onClose;
  }, [onClose]);

  useLayoutEffect(() => {
    const layer = modalRef.current;
    if (!layer) return;
    if (!activeModalLayers.size) modalBodyOverflow = document.body.style.overflow;
    activeModalLayers.add(layer);
    const isTopLayer = () => Array.from(document.querySelectorAll<HTMLElement>(".modal-overlay [role='dialog']")).filter(item => activeModalLayers.has(item)).at(-1) === layer;
    const previouslyFocused = document.activeElement instanceof HTMLElement ? document.activeElement : null;
    const focusableSelector = "a[href], button, input, select, textarea, summary, [contenteditable='true'], [tabindex]";
    const tabbable = () => Array.from(layer.querySelectorAll<HTMLElement>(focusableSelector)).filter(item => {
      const closedDetails = item.closest("details:not([open])");
      return item.tabIndex >= 0 && !item.matches(":disabled") && !item.closest("[hidden], [inert], [aria-hidden='true']")
        && (!closedDetails || closedDetails.querySelector(":scope > summary") === item)
        && item.getClientRects().length > 0 && getComputedStyle(item).visibility === "visible";
    });
    const focusEntry = () => {
      const items = tabbable();
      (items.find(item => item.matches("[data-modal-autofocus], [autofocus]")) || items[0] || layer).focus();
    };
    const onKeyDown = (event: KeyboardEvent) => {
      if (!isTopLayer() || event.defaultPrevented) return;
      if (event.key === "Escape") { event.preventDefault(); onCloseRef.current(); }
      if (event.key !== "Tab") return;
      const items = tabbable();
      const active = document.activeElement;
      const first = items[0] || layer;
      const last = items.at(-1) || layer;
      if (!items.some(item => item === active) || (event.shiftKey ? active === first : active === last)) {
        event.preventDefault();
        (event.shiftKey ? last : first).focus();
      }
    };
    const onFocusIn = (event: FocusEvent) => {
      if (isTopLayer() && event.target instanceof Node && !layer.contains(event.target)) focusEntry();
    };
    document.addEventListener("keydown", onKeyDown);
    document.addEventListener("focusin", onFocusIn);
    document.body.style.overflow = "hidden";
    // Set focus in the same commit, before the visible dialog can receive a Tab.
    if (!layer.contains(previouslyFocused)) focusEntry();
    return () => {
      document.removeEventListener("keydown", onKeyDown);
      document.removeEventListener("focusin", onFocusIn);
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
        tabIndex={-1}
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


function SearchFilterNotice({ source, language, onCopy }: { source: JobSearchSource; language: Language; onCopy?: () => void }) {
  return <aside className="search-mapping-summary" aria-label={language === "he" ? "מסננים בקישור LinkedIn" : "Filters in the LinkedIn link"}>
    {source.notApplied.length > 0 && <div className="search-unapplied" role="status"><strong>{language === "he" ? "לא יופעלו בקישור הזה:" : "Not applied in this link:"}</strong><ul>{source.notApplied.map((item) => <li key={item}>{item}</li>)}</ul></div>}
    {onCopy && <p className="search-source-limit">{language === "he" ? "לאחר הפתיחה בדקו את העיר והמסננים ב־LinkedIn. אם הם השתנו, בחרו אותם מחדש שם. CARVIO אינו יכול לאמת שהמקור הפעיל אותם." : "After opening, check the city and filters on LinkedIn. If they changed, select them again there. CARVIO cannot verify that the source applied them."}</p>}
    <details><summary>{language === "he" ? "מה נשלח בקישור?" : "What is sent in the link?"}</summary><ul>{source.applied.map((item) => <li key={item}>{item}</li>)}</ul><p>{language === "he" ? "מילות החיפוש שנשלחות:" : "Keywords sent:"}</p><code className="search-request-keywords" dir="auto">{source.query}</code>{onCopy && <button type="button" className="secondary-button search-copy-keywords" onClick={onCopy}><Copy className="h-4 w-4" />{language === "he" ? "העתקת מילות החיפוש" : "Copy search keywords"}</button>}<p>{language === "he" ? "אלה מילות חיפוש, לא אימות של תוצאות. יש לבחור את מסנני המיקום וההעסקה באתר המקור." : "These are keywords, not verified results. Set location and employment filters at the source."}</p></details>
  </aside>;
}

function Field({ label, children }: { label: string; children: ReactNode }) {
  return (
    <label className="block text-sm font-medium text-slate-200">
      {label}
      <span className="mt-2 block">{children}</span>
    </label>
  );
}

function ApplicationCalendarMenu({ application, language, onClose, onEdit }: { application: Application; language: Language; onClose: () => void; onEdit: () => void }) {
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

export default function Home() {
  return <WorkspaceAccessGate><WorkspaceHome /></WorkspaceAccessGate>;
}

function WorkspaceHome() {
  const accountId = useWorkspaceIdentity();
  const radarPreview=usePhase2RadarPreview();
  const [journey,setJourney]=useState<AccountJourney|null>(null);
  const [personalAlert,setPersonalAlert]=useState<Parameters<typeof journeySearch>[0]|null>(null);
  const readPersonalAlert=useCallback((owner:string, preferences:{role:string;country:string;city:string;seniority?:string;workModel?:string}|null)=>{
    if(owner!==accountId)return;
    setPersonalAlert(preferences?{q:preferences.role,country:preferences.country,city:preferences.city,seniority:preferences.seniority?.toLowerCase(),workMode:preferences.workModel?.toLowerCase()}:null);
  },[accountId]);
  const [contextCv,setContextCv]=useState<ContextJob|null>(null);
  const [savedView,setSavedView]=useState(false);
  const [statusAction,setStatusAction]=useState<{id:string;before:Application|null;status:ApplicationStatus;at:string}|null>(null);
  const [radarFirstSaved,setRadarFirstSaved]=useState<Application|null>(null);
  const pendingRadarSave=useRef<string|null>(null);
  const appliedTransition=useRef<Array<{id:string; verify:(a:Application)=>boolean; stage:ProductObservedStage}>>([]);
  const recommendedTarget=useRef<string|null>(null);
  const mobileScroll=useRef<Record<string,number>>({});
  const currentNav=useRef<WorkspaceNav>('home');
  const publicContextConsumed=useRef(false);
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
      const requested=workspaceNav(incoming.get('view'));
      if (requested) applyNavigationView(requested);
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
      setShowLanding(!accountId && landingVisibleForUrl(window.location.search));
      if(accountId&&!isDemo){try{
        const t=Date.now(),key=`carvio.account-visit.v1:${accountId}`;
        const started=Number(sessionStorage.getItem(key)||0);
        sessionStorage.setItem(key,String(t));
        setJourney(writeJourney(localStorage,accountId,prev=>enterJourney(prev,t,started>0&&t-started<30*60_000)));
      }catch{/* Do not show cross-account or unverified visit history. */}}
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
      const requested=workspaceNav(new URLSearchParams(window.location.search).get('view'))||'home';
      setShowLanding(!accountId&&landingVisibleForUrl(window.location.search));
      applyNavigationView(requested);
      setWorkspaceApplicationId(null);
      setShowAppearance(false);
        setActiveCalendarMenu(null);
      requestAnimationFrame(()=>window.scrollTo({top:mobileScroll.current[requested]||0,behavior:'instant'}));
    };
    window.addEventListener("popstate", syncRoute);
    return () => window.removeEventListener("popstate", syncRoute);
  }, [accountId]);

  useEffect(() => {
    if (!hydrated) return;
    try {
      workspaceStorage().setItem(APPLICATIONS_KEY, JSON.stringify(applications));
      const candidate=pendingRadarSave.current;
      if(candidate){pendingRadarSave.current=null;const saved=applications.find(a=>a.id===candidate);if(saved)queueMicrotask(()=>setRadarFirstSaved(saved));}
      const pending=appliedTransition.current.splice(0);
      if (!demoMode) for(const change of pending){if(applications.some(a=>a.id===change.id&&change.verify(a)))phase2Observe(change.stage);}
    } catch { appliedTransition.current=[]; }
  }, [applications, hydrated, demoMode]);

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
  const messageCoreFields = [
    { key: "recipientName", source: "recipient", label: language === "he" ? "שם הנמען" : "Recipient name", placeholder: "Dana" },
    { key: "company", source: "company", label: language === "he" ? "חברה" : "Company", placeholder: language === "he" ? "שם החברה" : "Company name" },
    { key: "role", source: "role", label: language === "he" ? "תפקיד היעד" : "Target role", placeholder: language === "he" ? "שם התפקיד" : "Role title" },
    { key: "senderName", source: "sender", label: language === "he" ? "השם שלך" : "Your name", placeholder: language === "he" ? "השם שלך" : "Your name" },
    { key: "value", source: "value", label: language === "he" ? "הערך המקצועי הרלוונטי ביותר" : "Your strongest relevant value", placeholder: language === "he" ? "לדוגמה: הובלת משאבי אנוש גלובלית" : "e.g. global HR leadership" },
  ] as const;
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

  function applyNavigationView(view:WorkspaceNav){
    currentNav.current=view;
    setSavedView(view==='saved');
    if(view==='saved'){setActiveView('applications');setApplicationScope('active');setApplicationStageFilter('all');setApplicationMeetingFilter('all');setApplicationQuery('');}
    else if(view==='insights'||view==='preferences'){setActiveView('more');setInsightPanel(view==='insights'?'analytics':'preferences');}
    else setActiveView(view);
  }

  function mobileNavigate(view:WorkspaceNav){
    const previous=currentNav.current;
    mobileScroll.current[previous]=window.scrollY;
    if(view!==previous||showLanding){
      const next=new URLSearchParams(window.location.search);
      next.set('workspace','1');next.set('view',view);next.set('lang',language);
      // Keep the research/demo flags, but never replay an already-consumed handoff.
      next.delete('start');next.delete('captureReview');next.delete('careerContext');
      window.history.pushState(window.history.state,'',`/?${next}`);
    }
    setShowLanding(false);
    applyNavigationView(view);
    requestAnimationFrame(()=>window.scrollTo({top:mobileScroll.current[view]||0,behavior:'instant'}));
  }

  function markJourney(activity:RecentActivity){
    if(!accountId||demoMode) return;
    try{if(localStorage.getItem(LOCAL_WORKSPACE_OWNER_KEY)===accountId)setJourney(writeJourney(localStorage,accountId,prev=>addActivity(prev,activity)));}catch{/* Optional history. */}
  }

  function visitApplication(id:string){
    markJourney({kind:'application',id,at:Date.now()});
    switchView('applications');setWorkspaceApplicationId(id);
  }

  function updateJourney(mutator:(p:AccountJourney)=>AccountJourney){
    if(!accountId||demoMode) return;
    try{if(localStorage.getItem(LOCAL_WORKSPACE_OWNER_KEY)===accountId)setJourney(writeJourney(localStorage,accountId,mutator));}catch{/* Keep the existing workspace usable. */}
  }

  function handleRecommendation(rec:Recommendation){
    if(rec.kind==='cv'){switchView('tools');openCareerTool('cv');return;}
    if(rec.kind==='task'&&rec.target){recommendedTarget.current=rec.target;navigateToSection('job-search');window.setTimeout(()=>document.getElementById(`search-task-${rec.target}`)?.focus(),140);return;}
    const app=applications.find(a=>a.id===rec.target);if(!app)return;
    recommendedTarget.current=app.id;
    if(rec.kind==='interview'){openInterviewPreparation(app);return;}
    if(rec.kind==='followup'){openOutreachForApplication(app,true);return;}
    visitApplication(app.id);
  }

  function continueJourney(activity:RecentActivity){
    if(activity.kind==='application'){visitApplication(activity.id);return;}
    if(activity.kind==='cv'){switchView('tools');openCareerTool('cv');return;}
    if(activity.kind==='job')window.location.assign(`/israel-jobs/job/${encodeURIComponent(activity.id)}?lang=${language}`);
  }

  function queuePersisted(id:string,stage:ProductObservedStage,verify:(a:Application)=>boolean){
    appliedTransition.current.push({id,stage,verify});
  }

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
    const tool = target === "message-studio" ? "studio" : target === "social-studio" ? "social" : target === "cv-lab" ? "cv" : target === "interview-prep" ? "interview" : target === "offer-decision" ? "offer" : target === "job-search" ? "search" : target === "analytics" ? "analytics" : null;
    const view: AppView = target === "job-search" ? "search" : target === "applications" ? "applications" : target === "networking" ? "networking" : tool && tool !== "analytics" ? "tools" : target === "dashboard" ? "home" : "more";
    setActiveView(view);
    if (view === "more") setInsightPanel(target === "carvio-reset" ? "reset" : target === "preferences" ? "preferences" : target === "pilot-feedback" ? "feedback" : "analytics");
    if (tool) setExpandedTools((current) => ({ ...current, [tool]: true }));
    window.setTimeout(() => document.getElementById(target)?.scrollIntoView({ behavior: window.matchMedia("(prefers-reduced-motion: reduce)").matches ? "auto" : "smooth", block: "start" }), 120);
  }

  function switchView(view: AppView) {
    currentNav.current=view;setSavedView(false);
    setActiveView(view);
    if (view === "more") {
      setInsightPanel("analytics");
    }
    window.scrollTo({ top: 0, behavior: window.matchMedia("(prefers-reduced-motion: reduce)").matches ? "auto" : "smooth" });
  }

  function openCareerTool(tool: CareerTool) {
    if(tool==='cv')markJourney({kind:'cv',at:Date.now()});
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
      return matchesScope && matchesQuery && matchesStage && matchesMeeting && (!savedView || (application.status==='Considering'&&!application.appliedDate));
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
  }, [applicationMeetingFilter, applicationQuery, applicationScope, applicationSort, applicationStageFilter, applications, savedView]);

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

  const captureHandoffConsumed = useRef(false);
  const firstUseCapture = useRef(false);
  const [firstUseSaved, setFirstUseSaved] = useState<Application | null>(null);
  const consumePublicCareerContext = useEffectEvent(() => {
    const params=new URLSearchParams(window.location.search);
    const tool=params.get('careerContext');
    if(!hydrated||publicContextConsumed.current||(tool!=='cv'&&tool!=='message'))return;
    publicContextConsumed.current=true;
    try{
      const job=readContextJob(sessionStorage.getItem(CONTEXT_JOB_KEY));
      sessionStorage.removeItem(CONTEXT_JOB_KEY);
      params.delete('careerContext');window.history.replaceState(window.history.state,'',`/?${params}`);
      if(!job)return;
      if(tool==='cv'){
        const identity=jobLinkIdentity(job.jobUrl);
        const existing=identity?applications.find(a=>jobLinkIdentity(a.jobUrl)===identity):undefined;
        setContextCv({...job,jobDescription:existing?.jobDescription||'',requirements:existing?.requirements||''});
        setExpandedTools(prev=>({...prev,cv:true}));navigateToSection('cv-lab');
        markJourney({kind:'cv',at:Date.now()});
      }else{
        const identity=jobLinkIdentity(job.jobUrl);
        const match=identity?applications.find(a=>jobLinkIdentity(a.jobUrl)===identity):undefined;
        if(match)openOutreachForApplication(match,true);
        else{
          setMessageProfile({...emptyMessageProfile,...savedCareerMessageFields(userProfile,{role:job.role}),company:job.company,role:job.role,recipientType:'Recruiter',intent:'Introduce myself'});
          setMessageContext({applicationLabel:`${job.role} · ${job.company}`,contactLabel:'',loadedFields:['company','role']});
          setExpandedTools(prev=>({...prev,studio:true}));navigateToSection('message-studio');
          phase2Observe('autofill_used');
        }
      }
    }catch{/* A missing handoff never creates or changes a workspace record. */}
  });
  useEffect(()=>{if(!hydrated)return;const timeout=window.setTimeout(()=>consumePublicCareerContext(),0);return()=>window.clearTimeout(timeout);},[hydrated]);
  const consumeCaptureHandoff = useEffectEvent(() => {
    if (!hydrated || captureHandoffConsumed.current) return;
    if (new URLSearchParams(window.location.search).get("captureReview") !== "1") return;
    try {
      const raw = sessionStorage.getItem("carvio.capture-handoff.v1");
      if (!raw) return;
      const pending = JSON.parse(raw);
      if(accountId&&pending.indexed&&pending.status==='Applied'&&cloudAccountStatus.syncState!=='saved'){
        if(cloudAccountStatus.syncState==='error')setNotice(language==='he'?'לא הצלחנו לבדוק אם המשרה כבר במעקב. סנכרנו את החשבון ונסו שוב.':'We couldn’t check whether you already track this job. Sync your workspace, then retry.');
        return;
      }
      captureHandoffConsumed.current = true;
      firstUseCapture.current = pending.firstUse === true;
      if (pending.quick) {
        // Public search page "add to tracking" form: the workspace gate has already checked ownership, so saving here is safe.
        const quick = quickAddDraft({ role: String(pending.role || ""), company: String(pending.company || ""), status: pending.status === "Applied" ? "Applied" : "Considering" });
        const handoffLanguage = pending.language === "he" ? "he" : "en";
        quick.nextStep = captureReviewAction(handoffLanguage);
        if (pending.indexed && typeof pending.url === "string") {
          const { jobUrl, source } = captureJobLink(pending.url);
          Object.assign(quick, { jobUrl, source, country:"Israel", location: typeof pending.location === "string" ? pending.location.slice(0, 240) : "" });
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
          if (pending.indexed&&quick.status==='Applied') {
            const key=jobLinkIdentity(quick.jobUrl), existing=key?applications.find(a=>jobLinkIdentity(a.jobUrl)===key):null;
            if(existing){
              if(existing.status==='Considering') updateApplicationStatus(existing,'Applied');
              visitApplication(existing.id);resetSmartCapture();
            } else saveSmartCapture(quick,handoffLanguage);
          } else if (pending.indexed) saveSmartCapture(quick, handoffLanguage);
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
  }, [hydrated,cloudAccountStatus.syncState]);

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
    if(savedApplication.status==='Applied')setStatusAction({id:savedApplication.id,before:null,status:'Applied',at:savedApplication.lastActivityAt||''});
    if(!applications.length&&savedApplication.status==='Considering'&&savedApplication.country&&radarPreview)pendingRadarSave.current=savedApplication.id;
    markJourney({kind:'application',id:savedApplication.id,at:Date.now()});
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
    if(recommendedTarget.current===application.id){recommendedTarget.current=null;queuePersisted(application.id,'recommended_action_completed',a=>!a.nextStep&&!a.nextStepDue);}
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
    queuePersisted(nextActionLoop.applicationId,'follow_up_created',a=>a.nextStepDue===nextActionLoop.due&&a.nextStep===nextActionLoop.nextAction.trim());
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
    const activityAt=new Date().toISOString();
    if(application&&patch.status&&patch.status!==application.status){queuePersisted(application.id,'application_status_updated',a=>a.status===patch.status);setStatusAction({id:application.id,before:application,status:patch.status,at:activityAt});}
    if(application&&patch.nextStepDue&&application.nextStep&&patch.nextStepDue!==application.nextStepDue)queuePersisted(application.id,'follow_up_created',a=>a.nextStepDue===patch.nextStepDue);
    const actionPatch = application && patch.status ? captureStageChange(application, patch.status, language) : {};
    setQuickUpdateDraft((current) => current ? { ...current, ...actionPatch, ...patch } : current);
    setApplications((items) => items.map((item) => item.id === quickUpdateId ? {
      ...item,
      ...(patch.status ? captureStageChange(item, patch.status, language) : {}),
      ...patch,
      ...(patch.nextStep !== undefined ? { captureNextStepEdited: true } : {}),
      ...(patch.status === "Applied" && !item.appliedDate ? { appliedDate: localDateKey() } : {}),
      lastActivityAt: activityAt,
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
    setEditingContactId(null);
    setContactDraft({ ...emptyContact, company: application.company, role: application.role, relationship: "Recruiter", linkedApplicationId: application.id, nextAction: language === "he" ? "תיעוד השיחה והגדרת צעד המשך" : "Log the conversation and define a follow-up" });
    setShowContactDetails(true);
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
    if(application.company&&application.role)phase2Observe('autofill_used');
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
    if(recommendedTarget.current===interviewPrepApplicationId){recommendedTarget.current=null;queuePersisted(interviewPrepApplicationId,'recommended_action_completed',a=>a.interviewPreparation.updatedAt===savedPreparation.updatedAt);}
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
    setContextCv(null);
    markJourney({kind:'cv',at:Date.now()});
    if(application.company&&application.role)phase2Observe('autofill_used');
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
      if(previousApplication&&previousApplication.status!==savedApplication.status){queuePersisted(savedApplication.id,'application_status_updated',a=>a.status===savedApplication.status);setStatusAction({id:savedApplication.id,before:previousApplication,status:savedApplication.status,at:savedApplication.lastActivityAt||''});}
      if(previousApplication&&savedApplication.nextStep&&savedApplication.nextStepDue&&previousApplication.nextStepDue!==savedApplication.nextStepDue)queuePersisted(savedApplication.id,'follow_up_created',a=>a.nextStepDue===savedApplication.nextStepDue);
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
    if (application.status===status) return;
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
    queuePersisted(application.id,'application_status_updated',a=>a.status===status);
    if(status==='Applied'&&updated.nextStepDue&&updated.nextStep&&updated.nextStepDue!==application.nextStepDue)queuePersisted(application.id,'follow_up_created',a=>a.nextStepDue===updated.nextStepDue);
    if (status === 'Accepted') setOfferClosureUndo(application);
    else setStatusAction({id:application.id,status,before:application,at:updated.lastActivityAt||''});
    setNotice(language==='he'?`עודכן לשלב: ${statusLabel(status)}`:`Moved to ${statusLabel(status)}.`);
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
    setShowContactDetails(!focusDueDate);
    setShowContactModal(true);
    if (focusDueDate) window.requestAnimationFrame(() => document.getElementById("contact-next-action-due")?.focus());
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
    emitProductEvent("search_submitted", { method: "standard" });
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
    emitProductEvent("search_submitted", { method: "broadened" });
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
    if(application.company&&application.role)phase2Observe('autofill_used');
    markJourney({kind:'application',id:application.id,at:Date.now()});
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

  function openOutreachForContact(contact: Contact) {
    const linkedApplication = applications.find((application) => application.id === contact.linkedApplicationId);
    const relationship = contact.relationship.toLowerCase();
    const recipientType: MessageProfile["recipientType"] = /recruit/.test(relationship)
      ? "Recruiter"
      : /hiring|manager/.test(relationship)
        ? "Hiring manager"
        : /referr/.test(relationship)
          ? "Referral"
          : "Networking contact";
    const evidence = firstApplicationEvidence(linkedApplication);
    const company = contact.company || linkedApplication?.company || "";
    const career = savedCareerMessageFields({ ...userProfile, targetRole: userProfile.targetRole || searchProfile.role }, { role: linkedApplication?.role, evidence });
    const role = career.role;
    const intent: MessageProfile["intent"] = linkedApplication && isSubmittedApplicationStatus(linkedApplication.status)
      ? "Follow up after applying"
      : recipientType === "Referral"
        ? "Ask for a referral"
        : "Request a conversation";
    setMessageProfile({
      ...emptyMessageProfile,
      recipientType,
      intent,
      recipientName: contact.name,
      recipientEmail: contact.email,
      recipientRole: contact.role,
      relationship: contact.relationship,
      company,
      ...career,
    });
    setMessageContext({
      applicationLabel: linkedApplication ? `${linkedApplication.role} · ${linkedApplication.company}` : "",
      applicationId: linkedApplication?.id,
      contactId: contact.id,
      contactLabel: `${contact.name}${contact.company ? ` · ${contact.company}` : ""}`,
      loadedFields: [contact.name && "recipient", contact.email && "email", company && "company", role && "role", career.senderName && "sender", career.value && (evidence ? "evidence" : "career summary")].filter(Boolean) as string[],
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
    if (!hasPersonalAnchor(messageProfile)) {
      setNotice(language === "he" ? "הוסיפו סיבה ספציפית לשיחה או ערך רלוונטי ומבוסס, או חקרו תחילה את האדם והחברה." : "Add one specific reason for this conversation or concrete relevant value, or research the person/company first.");
      document.getElementById("message-personal-anchor")?.focus();
      return;
    }
    phase2Observe('tool_started');
    const result=generateOutreachMessage(messageProfile,language);
    setGeneratedMessage(result);
    if(result.trim())phase2Observe('tool_completed');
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
      queuePersisted(target.id,'follow_up_created',a=>a.nextStep===action&&a.nextStepDue===due);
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
    if(accountId&&!demoMode){try{localStorage.removeItem(RETURNING_PREFIX+accountId);sessionStorage.removeItem(`carvio.account-visit.v1:${accountId}`);}catch{/* Existing trust controls remain. */}setJourney(null);}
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

  if (!hydrated) {
    return <main className="min-h-screen bg-slate-50" aria-label="Loading Carvio" />;
  }

  const languageSwitcher = (
    <button
      aria-label={language === "en" ? "Switch language to Hebrew" : "החלפת שפה לאנגלית"}
      className="carvio-language-switch"
      onClick={() => setLanguage(language === "en" ? "he" : "en")}
      type="button"
    >
      <Languages aria-hidden="true" className="h-4 w-4" />
      <span data-current={language === "en"} lang="en">English</span>
      <span data-current={language === "he"} lang="he">עברית</span>
    </button>
  );

  const renderFirstSaveInvite = (postSave = false) => firstSaveInviteId&&!cloudAccountStatus.email?<section className={`${postSave ? "mt-3 bg-white" : "my-4 bg-[#f0fdfa]"} rounded-2xl border border-teal-200 p-4 text-[#134e4a]`} aria-label={language==="he"?"שמירה וחזרה מכל מכשיר":"Save and return from any device"}>
    <h3 className="font-bold">{postSave ? (language === "he" ? "לחזור למשרה מכל מכשיר" : "Access this job on any device") : saveInviteCount>=2?(language==="he"?"2 מועמדויות שמורות רק בטלפון הזה. לשמור אותן בחשבון?":"2 applications are saved only on this device. Save them to an account?"):(language==="he"?"המשרה נשמרה במכשיר הזה. רוצה לחזור אליה מכל מכשיר?":"Your job is saved on this device. Want to return from any device?")}</h3>
    <p className={postSave ? "mt-1 text-sm" : undefined}>{postSave ? (language === "he" ? "אפשר לפתוח חשבון או להתחבר לחשבון קיים. בלי חשבון, המשרה נשארת בדפדפן הזה." : "Create an account or sign in. Without an account, this job stays in this browser.") : (language==="he"?"התחברו כדי לסנכרן את המשרה. בלי חשבון, היא והמשרות שכבר שמרתם נשארות בדפדפן הזה.":"Sign in to sync this job. Without an account, your saved jobs stay in this browser.")}</p>
    <WelcomeAccountAccess language={language} showEmailInitially={postSave} onContinueLocal={()=>setFirstSaveInviteId(null)} onBeforeSignIn={()=>{
      try{workspaceStorage().setItem(APPLICATIONS_KEY,JSON.stringify(applications));workspaceStorage().setItem(SEARCH_PROFILE_KEY,JSON.stringify(searchProfile));if(workspaceStorage().getItem(APPLICATIONS_KEY)!==JSON.stringify(applications))return false;localStorage.setItem(AUTH_RETURN_KEY,JSON.stringify({applicationId:firstSaveInviteId,language,expiresAt:Date.now()+86400000}));return true;}catch{return false;}
    }}/>
  </section>:null;
  const firstSaveInvite = renderFirstSaveInvite();

  function renderCareerToolsSection(where: "workspace" | "landing") {
    return (
      <section className="home-career-tools" id={where === "workspace" ? "home-career-tools" : "home-career-tools-landing"} aria-labelledby={`home-career-tools-title-${where}`}>
        <div className="home-career-tools-heading">
          <div>
            <div className="home-career-tools-eyebrow"><p className="home-career-tools-kicker"><Sparkles aria-hidden="true" /> CARVIO</p><span className="home-career-tools-free">{language === "he" ? "כל הכלים בחינם" : "All tools are free"}</span></div>
            <h2 id={`home-career-tools-title-${where}`}>{language === "he" ? "כל הכלים לקריירה שלך. בחינם." : "Free tools for your career."}</h2>
          </div>
          
        </div>
        <div className="home-career-tools-grid">
          {(HOME_TOOL_IDS.map(id => ({ id, ...careerToolMeta(language)[id] })) as { id: CareerTool; Icon: typeof MessagesSquare; title: string; detail: string }[]).map(({ id, Icon, title, detail }) => (
            <button key={id} type="button" data-home-career-tool={id} className="home-career-tool" onClick={() => { if (where === "landing") enterWorkspace(); switchView("tools"); openCareerTool(id); }}>
              <span className="home-career-tool-icon"><Icon aria-hidden="true" /></span>
              <span className="home-career-tool-copy"><strong>{title}</strong><small>{detail}</small></span>
              <ArrowUpRight className="home-career-tool-arrow" aria-hidden="true" />
            </button>
          ))}
        </div>
        <div className="flex flex-wrap gap-x-4"><button className="phase2-text-control" type="button" onClick={()=>{if(where==='landing')enterWorkspace();switchView('applications');}}>{language==='he'?'ניהול מועמדויות':'Track applications'}</button><button className="phase2-text-control" type="button" onClick={()=>{if(where==='landing')enterWorkspace();switchView('networking');}}>{language==='he'?'קשרים מקצועיים':'Networking tools'}</button></div>
      </section>
    );
  }

  function renderNextStepArea(where: "landing" | "workspace") {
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

  function renderMobileNavigation(isLanding: boolean) {
    const he=language==='he';
    const selected=activeView==='applications'&&savedView?'saved':activeView;
    const savedCount=hydrated?applications.filter(a=>a.status==='Considering'&&!a.appliedDate).length:0;
    const primary=[['saved',Bookmark,he?'שמורות':'Saved'],['applications',BriefcaseBusiness,he?'הגשות':'Applications'],['tools',Wrench,he?'כלים':'Tools']] as const;
    const search=journey?.activities.find(a=>a.kind==='search');
    const searchHref=search?.kind==='search'?`/find?${new URLSearchParams({lang:language,q:search.search.q,country:search.search.country,city:search.search.city,...(search.search.posted?{posted:search.search.posted}:{}),...(search.search.seniority?{seniority:search.search.seniority}:{}),...(search.search.workMode?{workMode:search.search.workMode}:{}),...(search.search.experience?{experience:search.search.experience}:{})})}`:`/find?lang=${language}`;
    return <nav aria-label={he?'ניווט במובייל':'Mobile navigation'} className="calm-mobile-nav phase2-mobile-nav">
      <a href={searchHref}><Search className="h-5 w-5" aria-hidden="true"/><span>{he?'חיפוש':'Search'}</span></a>
      {primary.map(([view,Icon,label])=><button type="button" key={view} aria-current={!isLanding&&selected===view?'page':undefined} className={!isLanding&&selected===view?'calm-mobile-tab-active':''} onClick={()=>mobileNavigate(view)}><Icon className="h-5 w-5" aria-hidden="true"/><span>{label}{view==='saved'&&savedCount>0&&<b className="phase2-nav-count" aria-label={he?`${savedCount} משרות שמורות`:`${savedCount} saved jobs`}>{savedCount>99?'99+':savedCount}</b>}</span></button>)}
    </nav>;
  }

  function renderMobileUtilities(){
    const he=language==='he';
    return <nav className="phase2-mobile-utility" aria-label={he?'קיצורי דרך בסביבת העבודה':'Workspace shortcuts'}>
      <button type="button" onClick={()=>mobileNavigate('home')} aria-label={he?'סקירה':'Overview'}><House size={18} aria-hidden="true"/><span>{he?'סקירה':'Overview'}</span></button>
      <button type="button" onClick={()=>mobileNavigate('networking')}><Users2 size={18} aria-hidden="true"/><span>{he?'קשרים':'Network'}</span></button>
      <button type="button" data-insights-tab onClick={()=>mobileNavigate('insights')}><BarChart3 size={18} aria-hidden="true"/><span>{he?'תובנות':'Insights'}</span></button>
      <button type="button" onClick={()=>mobileNavigate('preferences')}><Settings size={18} aria-hidden="true"/><span>{he?'הגדרות':'Settings'}</span></button>
    </nav>;
  }

  function statusActions(){
    if(!statusAction)return null;
    const app=applications.find(a=>a.id===statusAction.id);
    if(!app||app.status!==statusAction.status)return null;
    const he=language==='he';
    const undo=statusAction.before&&app.lastActivityAt===statusAction.at;
    const useful=app.status==='Applied'||app.status==='Interview';
    return <section className="mx-auto my-3 grid w-full max-w-3xl gap-2 rounded-2xl border border-teal-200 bg-teal-50 p-3 text-teal-950" data-phase2-status-actions>
      <p role="status" className="break-words text-sm font-semibold"><bdi>{app.company}</bdi> · {statusLabel(app.status)}</p>
      {useful&&<ContextualOffer id={`status:${app.id}:${app.status}`} label={app.status==='Interview'?(he?'יש לך ראיון? בואו נתכונן אליו יחד.':'Have an interview? Let’s get ready together.'):(he?'הצעד הבא אחרי ההגשה':'Your next step after applying')}><div className="flex flex-wrap gap-2">
        {app.status==='Interview'?<button type="button" className="phase2-text-control" onClick={()=>{phase2Observe('contextual_tool_opened');openInterviewPreparation(app);}}>{he?'הכנה לראיון בחינם':'Prepare for an interview for free'}</button>:<>
          <button type="button" className="phase2-text-control" onClick={()=>visitApplication(app.id)}>{he?'ניהול המועמדות':'Manage application'}</button>
          <button type="button" className="phase2-text-control" onClick={()=>openFollowupSetup(app)}>{app.nextStepDue?(he?'עריכת תזכורת מעקב':'Edit follow-up reminder'):(he?'יצירת תזכורת למעקב':'Add a follow-up reminder')}</button>
          <button type="button" className="phase2-text-control" onClick={()=>{phase2Observe('contextual_tool_opened');openOutreachForApplication(app,true);}}>{he?'הכנת הודעת מעקב':'Draft a follow-up'}</button>
        </>}
      </div></ContextualOffer>}
      <div className="flex gap-2">{undo&&<button className="phase2-text-control" type="button" onClick={()=>{
        const previous=statusAction.before;
        if(!previous)return;
        setApplications(items=>items.map(a=>a.id===app.id&&a.lastActivityAt===statusAction.at?previous:a));
        setStatusAction(null);setNotice(he?'שינוי הסטטוס בוטל.':'Status change undone.');
      }}>{he?'ביטול השינוי':'Undo status change'}</button>}<button type="button" className="phase2-text-control" onClick={()=>setStatusAction(null)}>{he?'סגירה':'Dismiss'}</button></div>
    </section>;
  }

  function openFollowupSetup(app:Application){
    setShowSmartCapture(false);setWorkspaceApplicationId(null);
    setNextActionLoop({applicationId:app.id,completedAction:'',nextAction:app.nextStep||(language==='he'?'לבדוק אם התקבלה תשובה למועמדות':'Check for a response to the application'),due:app.nextStepDue?(app.nextStepDue.includes('T')?app.nextStepDue:`${app.nextStepDue}T10:00`):nextActionDueTomorrow()});
  }

  if (showLanding) {
    const landingMine = demoMode || !hydrated ? [] : applications.map((application) => { const st = String(application.status); const tone = /interview/i.test(st) ? "interview" : /offer/i.test(st) ? "offer" : /reject|withdraw|accept|closed/i.test(st) ? "closed" : /save|wish/i.test(st) ? "saved" : /appl/i.test(st) ? "applied" : "waiting"; const next = application.nextStep ? `${application.nextStepDue ? `${formatDate(language, application.nextStepDue, true)} · ` : ""}${application.nextStep}` : undefined; return { id: application.id, role: application.role, company: application.company, statusText: statusLabel(application.status), tone, next } as const; });
    return (
      <main className={`carvio-welcome phase2-bottom-safe welcome-theme-${theme}`} dir={language === "he" ? "rtl" : "ltr"}>
        <PhaseOneLandingExposure />
        <header className="welcome-nav carvio-language-bar" dir="ltr">
          <strong>CARVIO</strong>
          {languageSwitcher}
        </header>
        <section className="welcome-hero">
          <div className="welcome-copy">
            <h1>{language === "he" ? "העבודה הבאה שלך מתחילה כאן." : "Your next job starts here."}</h1>
            <p className="welcome-value-line">{language === "he" ? "חיפוש משרות וכלים לקריירה, במקום אחד ובחינם." : "Job search and career tools, together and free."}</p>
            <LandingPublicSearch language={language} />
            <div className="mt-2 flex flex-wrap items-center justify-center gap-x-4" data-landing-intent={landingIntent}>
              <a href={`/find?lang=${language}`} className="inline-flex min-h-11 items-center text-sm font-bold text-teal-800 underline underline-offset-4" data-landing-action="search">{language === "he" ? "לכל אפשרויות החיפוש" : "All search options"}</a>
              <a href={`/find?lang=${language}#paste-job`} className="inline-flex min-h-11 items-center text-sm font-bold text-teal-800 underline underline-offset-4" data-landing-action="paste">{language === "he" ? "כבר יש לי קישור למשרה" : "I already have a job link"}</a>
            </div>
            <details className="welcome-signin-details mx-auto w-full max-w-sm" onToggle={(event) => { if (event.currentTarget.open) emitProductEvent("landing_cta_clicked", { method: "signin_toggle" }); }}>
              <summary className="mx-auto">{language === "he" ? "פתיחת חשבון חינם / כניסה" : "Create free account / Sign in"}</summary>
              <WelcomeAccountAccess language={language} onContinueLocal={enterWorkspace} compact />
            </details>
            {renderNextStepArea("landing")}
            <div className="my-3 flex justify-center"><WhatsAppChannelLink language={language} /></div>
            <HeroClimb language={language} /><SampleApplicationsBoard language={language} onAddFirst={() => { emitProductEvent("landing_cta_clicked", { method: "sample_board_add" }); enterWorkspace(); openQuickAdd(); }} mine={landingMine} onOpenRow={(applicationId) => { emitProductEvent("next_step_opened", { screen: "landing_board" }); enterWorkspace(); setShowSmartCapture(false); switchView("applications"); setWorkspaceApplicationId(applicationId); }} />
          </div>

          <div className="welcome-career-tools">{renderCareerToolsSection("landing")}</div>
          <figure className="carvio-art carvio-art-landing"><Image alt={language === "he" ? "איור של אדם שמסדר משרות, אנשי קשר וצעדים בדרך אחת ברורה" : "Illustration of a person organizing jobs, contacts and next steps along one clear path"} height={479} loading="lazy" sizes="(max-width: 640px) 78vw, 340px" src="/carvio-landing-journey-v7.webp" width={640} /></figure>
        </section>
        <JobAlertsLanding language={language} /><MarketCharts language={language} /><MySearchCharts language={language} applications={demoMode || !hydrated ? [] : applications} onAddFirst={() => { emitProductEvent("landing_cta_clicked", { method: "my_charts_add" }); enterWorkspace(); openQuickAdd(); }} />
        <section className="welcome-benefits">
          {[
            { Icon: BriefcaseBusiness, title: language === "he" ? "לארגן את החיפוש במקום אחד" : "Organize the search in one place", text: language === "he" ? "מועמדויות, קשרים, פגישות וצעדים הבאים נשארים בתמונה אחת ברורה." : "Keep applications, contacts, meetings, and next steps in one clear view." },
            { Icon: Target, title: language === "he" ? "לדעת מה הצעד הבא" : "Know the next move", text: language === "he" ? "Carvio מרכז את תשומת הלב בפעולה המועילה ביותר כרגע." : "Carvio focuses your attention on the most useful action right now." },
            { Icon: HeartHandshake, title: language === "he" ? "להחזיר את התנופה" : "Recover momentum", text: language === "he" ? "התקדמו לפי הפעולות שבשליטתכם, גם כשהתהליך אינו צפוי." : "Keep moving through the actions you control, even when the search is unpredictable." },
          ].map(({ Icon, title, text }) => <article key={title}><Icon className="h-5 w-5" /><h2>{title}</h2><p>{text}</p></article>)}
        </section>
        <footer className="welcome-footer"><a href={`/?workspace=1&demo=1&lang=${language}`}>{language === "he" ? "סיור עם נתוני דוגמה נפרדים" : "Explore with separate demo data"}</a><span>{language === "he" ? "Carvio · סביבת עבודה אישית לחיפוש עבודה" : "Carvio · Your personal job-search workspace"}</span></footer>
        {renderMobileNavigation(true)}
      </main>
    );
  }

  const hl = <T extends { label: string }>(data: T[]): T[] => language === "he" ? data.map((item) => ({ ...item, label: HE_CHART_LABELS[item.label] ?? item.label })) : data;
  const onInsights = activeView === "more" && insightPanel === "analytics";
  const lastJourneySearch=journey?.activities.find(a=>a.kind==='search');
  const priorSearch=lastJourneySearch?.kind==='search'?lastJourneySearch.search:searchProfile.lastSearchedAt?journeySearch({q:searchProfile.role,country:searchProfile.country,city:searchProfile.location,language}):personalAlert?journeySearch({...personalAlert,language}):null;
  const personalOverview=!!(accountId&&journey&&journey.previousVisit&&!demoMode&&hydrated);
  const phase2FirstJob=radarFirstSaved&&applications.find(a=>a.id===radarFirstSaved.id);
  const jobRadarEl = <JobRadar onActiveSearch={readPersonalAlert} contextualOffer={radarPreview?(phase2FirstJob?'first_save':showSearchResults&&submittedSearchProfile?'meaningful_search':null):undefined} language={language} profile={submittedSearchProfile || searchProfile} savedJob={(() => { const j = phase2FirstJob || uniqueSavedJobs(applications.filter(item => item.role.trim() && item.company.trim() && isActiveApplicationStatus(item.status)).sort((a, b) => (Date.parse(b.lastActivityAt || b.capturedAt || b.appliedDate || "") || 0) - (Date.parse(a.lastActivityAt || a.capturedAt || a.appliedDate || "") || 0)))[0]; return j ? { role: j.role, country: j.country, city: j.location, workModel: j.workModel } : null; })()} successfulSearch={showSearchResults && !!submittedSearchProfile} onSelectJob={job => {
        const existing=applications.find(item=>jobLinkIdentity(item.jobUrl)===jobLinkIdentity(job.source_url));
        if(existing){switchView("applications");setWorkspaceApplicationId(existing.id);return;}
        if(!job.is_active||Date.parse(job.expires_at)<=Date.now()){setNotice(language==="he"?"אין מועמדות שמורה למשרה הזו, והיא כבר אינה זמינה לשמירה חדשה.":"No saved application exists for this job, and it is no longer available to save.");return;}
        setApplicationDraft({...emptyApplication,role:job.title,company:job.company,location:job.location,jobUrl:job.source_url,source:job.provider==='lever'?'Lever':'Greenhouse'});
        setSmartCaptureError("");setSmartCaptureSavedId(null);setSmartCaptureStep("review");setShowSmartCapture(true);
      }} />;

  return (
    <main className={`carvio-shell phase2-bottom-safe min-h-screen px-4 py-6 text-slate-100 sm:px-6 sm:py-8 lg:px-8 ${theme === "light" ? "carvio-light" : theme === "ocean" ? "carvio-ocean" : theme === "plum" ? "carvio-plum" : ""}`} dir={language === "he" ? "rtl" : "ltr"}>
      <div className="carvio-language-bar carvio-workspace-language" dir="ltr">{languageSwitcher}</div>
      {renderMobileUtilities()}
      <a href={`/find?lang=${language}`} className="carvio-public-search-shortcut mx-auto mb-3 inline-flex min-h-11 items-center gap-2 rounded-full border border-teal-700 bg-teal-700 px-5 py-2 text-sm font-extrabold text-white shadow-lg transition hover:bg-teal-800"><Search className="h-4 w-4" />{language === "he" ? "חיפוש המשרות החדש ✦" : "New job search ✦"}</a>
      {firstUseSaved && <section data-first-use-saved className="mx-auto my-4 grid max-w-xl gap-3 rounded-2xl border border-teal-200 bg-[#f0fdfa] p-4 text-[#134e4a]">
        <div role="status" className="grid gap-1"><strong className="text-lg">{cloudAccountStatus.email ? (language === "he" ? "המשרה נשמרה למעקב" : "Job saved to tracking") : (language === "he" ? "המשרה נשמרה במכשיר הזה" : "Job saved on this device")}</strong><span className="break-words"><bdi>{firstUseSaved.role}</bdi> · <bdi>{firstUseSaved.company}</bdi></span><span data-testid="capture-saved-status" className="text-sm">{statusLabel(firstUseSaved.status)}</span></div>
        <button type="button" className="primary-button min-h-11 w-fit rounded-xl" onClick={() => { setActiveView("applications"); setWorkspaceApplicationId(firstUseSaved.id); setFirstUseSaved(null); setFirstSaveInviteId(null); }}>{language === "he" ? "למשרה ששמרתי" : "Open the job I saved"}</button>
        {firstSaveInvite && cloudAccountStatus.configured && <details data-post-save-signup className="group min-w-0">
          <summary className="flex min-h-11 w-fit max-w-full cursor-pointer list-none items-center gap-2 rounded-xl border border-teal-700 bg-white px-3 py-2 text-sm font-semibold text-teal-900 hover:bg-teal-50 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-teal-800 [&::-webkit-details-marker]:hidden">
            <Cloud aria-hidden="true" className="h-4 w-4 shrink-0" />
            <span>{language === "he" ? "פתיחת חשבון חינם לסנכרון המשרה" : "Create a free account to sync"}</span>
            <ChevronDown aria-hidden="true" className="h-4 w-4 shrink-0 group-open:rotate-180" />
          </summary>
          {renderFirstSaveInvite(true)}
        </details>}
        <ContextualOffer id={`saved-local:${firstUseSaved.id}`} label={language==='he'?'רוצה להגדיל את הסיכוי להגיע לראיון?':'Want a better chance of landing an interview?'}>
          <div className="flex flex-wrap gap-2" data-testid="capture-career-tools">
            <button type="button" className="min-h-11 rounded-xl border border-teal-700 px-3" onClick={() => { phase2Observe('contextual_tool_opened'); openCvSupport(firstUseSaved, true); setFirstUseSaved(null); setFirstSaveInviteId(null); }}>{language === "he" ? "התאמת קורות חיים" : "Match CV"}</button>
            <button type="button" className="min-h-11 rounded-xl border border-teal-700 px-3" onClick={() => { phase2Observe('contextual_tool_opened'); openOutreachForApplication(firstUseSaved); setFirstUseSaved(null); setFirstSaveInviteId(null); }}>{language === "he" ? "כתיבת פנייה" : "Write outreach"}</button>
          </div>
        </ContextualOffer>
      </section>}
      {statusActions()}
      {!demoMode && <RadarAttribution workspace/>}
      {!demoMode && !onInsights && !personalOverview && jobRadarEl}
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

        <header className={`calm-view dashboard-v2 ${activeView !== "home" ? "calm-view-hidden" : ""}`} id="dashboard">
          {activeView==='home'&&personalOverview&&journey&&<ReturningHome language={language} name={userProfile.name} journey={journey} hasCv={normalizeStudio(userProfile.cvStudio).docs.length>0} search={priorSearch} weekly={weeklyCounts(applications,actionEvents,Date.now())} applications={applications} tasks={searchTasks} now={Date.now()} onAction={handleRecommendation} onContinue={continueJourney} onSnooze={id=>updateJourney(p=>({...p,snoozed:{...p.snoozed,[id]:Date.now()+86_400_000}}))} onHideJob={id=>updateJourney(p=>({...p,hiddenJobs:[...p.hiddenJobs.filter(x=>x!==id),id].slice(-100)}))}/>}
          {personalOverview&&!onInsights&&jobRadarEl}
          <section className="home-search-first" aria-labelledby="home-search-first-title">
            <div className="home-search-first-copy"><h2 id="home-search-first-title">{language === "he" ? "חיפוש העבודה שלכם, במקום אחד" : "Your job search, all in one place"}</h2><p>{language === "he" ? "חפשו משרות באתרי דרושים, התאימו קורות חיים והתכוננו לראיונות — בחינם." : "Search on job sites, tailor your CV and prepare for interviews — for free."}</p></div>
            <form className="home-search-first-form" onSubmit={(event) => { event.preventDefault(); if (resolvedSearch.role && resolvedSearch.country && resolvedSearch.country !== "Other") { window.location.assign(`/find?lang=${language}&q=${encodeURIComponent(resolvedSearch.role)}&country=${encodeURIComponent(resolvedSearch.country)}&city=${encodeURIComponent(searchProfile.location || "")}&searchedAt=${encodeURIComponent(new Date().toISOString())}`); } }}>
              <label><span>{language === "he" ? "תפקיד" : "Role"}</span><input className="form-control" onChange={(event) => updateSearchRole(event.target.value)} placeholder={language === "he" ? "הקלד תפקיד" : "Enter job title"} value={searchProfile.role} /></label>
              <label><span>{language === "he" ? "מדינה" : "Country"}</span><select className="form-control" onChange={(event) => updateSearchProfile({ country: event.target.value, location: "" })} value={searchProfile.country === "Other" ? "" : searchProfile.country}><option value="" disabled>{language === "he" ? "בחרו מדינה" : "Choose a country"}</option>{countryOptions.filter((country) => country !== "Other").map((country) => <option key={country} value={country}>{countryLabel(country, language)}</option>)}</select></label>
              <label><span>{language === "he" ? "עיר (אופציונלי)" : "City (optional)"}</span><input className="form-control" onChange={(event) => updateSearchProfile({ location: event.target.value })} placeholder={language === "he" ? "הקלד עיר" : "Enter city"} value={searchProfile.location} /></label>
              <button className="home-search-first-cta" disabled={!(resolvedSearch.role && resolvedSearch.country && resolvedSearch.country !== "Other")} type="submit"><Search aria-hidden="true" className="h-4 w-4" />{language === "he" ? "חיפוש משרות" : "Search jobs"}</button>
            </form>
            {searchProfile.lastSearchedAt && <p className="home-search-first-note">{language === "he" ? "מולא מהחיפוש האחרון שלכם." : "Filled in from your last search."}</p>}
          </section>
          {renderCareerToolsSection("workspace")}
          {(applications.length > 0 || contacts.length > 0) && <section aria-label={language === "he" ? "החיפושים והמשרות השמורות שלכם" : "Your saved jobs and searches"} className="relative mb-7 overflow-hidden rounded-[30px] border border-slate-200 bg-slate-50 p-5 shadow-sm sm:p-8">
            <div className="relative flex flex-wrap items-start justify-between gap-3">
              <div>
                <p className="mb-2 flex items-center gap-2 text-xs font-extrabold tracking-wide text-teal-700"><Sparkles className="h-4 w-4" />{language === "he" ? "ההזדמנויות הבאות שלכם" : "YOUR NEXT OPPORTUNITIES"}</p>
                <h2 className="text-xl font-extrabold text-slate-900 sm:text-2xl">{language === "he" ? "המשרות והחיפושים שלכם, במקום אחד" : "Your saved jobs and searches in one place"}</h2>
                <p className="mt-2 text-sm leading-6 text-slate-600">{language === "he" ? "חזרו למשרות ששמרתם או פתחו חיפוש לפי ההעדפות שלכם." : "Your search is ready — pick a source to see live listings on its own website."}</p>
              </div>
              <div className="flex flex-wrap items-center gap-2">
                <button type="button" onClick={(event) => { event.currentTarget.focus({ preventScroll: true }); setShowSmartCapture(true); }} className="inline-flex min-h-11 items-center gap-2 rounded-xl bg-teal-700 px-4 py-3 text-sm font-bold !text-white transition hover:bg-teal-800 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-teal-700"><LinkIcon className="h-4 w-4" />{language === "he" ? "שמירת משרה מקישור" : "Save a job from a link"}</button>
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
          {!personalOverview && applications.length > 0 && <section aria-label={language === "he" ? "המשך מהנקודה שבה עצרתם" : "Pick up where you left off"} className="mb-4 rounded-2xl border border-emerald-400/25 bg-emerald-500/10 p-4 sm:p-5">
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
          {!personalOverview&&renderNextStepArea("workspace")}
          {!personalOverview && returningVisit && (applications.length > 0 || contacts.length > 0) && <section className="returning-user-card" aria-label={language === "he" ? "המשך מהביקור הקודם" : "Continue from your last visit"}><div><span>{language === "he" ? "טוב שחזרתם" : "Welcome back"}</span><strong>{language === "he" ? "יש לכם צעד ברור להמשך." : "A clear next step is ready."}</strong><small>{todayActionPresentation.headline}</small></div><button onClick={() => { emitProductEvent("return_card_continued", { screen: "home" }); setReturningVisit(false); executeTodayPrimaryAction(); }} type="button">{language === "he" ? "המשך מהמקום שבו עצרתי" : "Continue where I left off"}<ArrowUpRight className="h-4 w-4" /></button><button aria-label={language === "he" ? "סגירת הודעת החזרה" : "Dismiss welcome back message"} onClick={() => { emitProductEvent("return_card_dismissed", { screen: "home" }); setReturningVisit(false); }} type="button"><X className="h-4 w-4" /></button></section>}
          {!personalOverview && weeklySavedOpportunities > 0 && <section className="search-return-capture" aria-label={language === "he" ? "התקדמות בשבעת הימים האחרונים" : "Progress in the last seven days"}><strong>{language === "he" ? "התקדמתם השבוע" : "Your progress this week"}</strong><p>{language === "he" ? `נשמרו ${weeklySavedOpportunities} הזדמנויות בשבעת הימים האחרונים. זה צעד ממשי בתהליך.` : `${weeklySavedOpportunities} opportunities recorded in the last seven days. That's real progress.`}</p><small>{language === "he" ? "מבוסס על תאריכי המשרות השמורות בלבד, לא על הגשות שבוצעו." : "Based on saved job dates only, not submitted applications."}</small><button type="button" className="secondary-button" onClick={() => switchView("search")}>{language === "he" ? "למצוא את ההזדמנות הבאה" : "Find your next opportunity"}<ArrowUpRight className="h-4 w-4" /></button></section>}
          {!personalOverview && (applications.length > 0 || contacts.length > 0) && <section className="dashboard-v2-today" aria-labelledby="dashboard-v2-today-title">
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

        {activeView !== "home" && <section className={`calm-page-header ${activeView === "applications" ? "applications-v2-page-header" : ""}`}><div><p className="eyebrow text-cyan-300">Carvio</p><h1 className="text-2xl font-semibold">{activeView === "search" ? copy.search : activeView === "applications" ? copy.applications : activeView === "networking" ? copy.networking : activeView === "tools" ? copy.careerTools : insightPanel === "preferences" ? (language === "he" ? "הגדרות וגיבוי" : "Settings and backup") : copy.support}</h1><p className="mt-1 text-sm text-slate-400">{activeView === "search" ? (language === "he" ? "בחרו תפקיד ומיקום, הפעילו חיפוש ופתחו את התוצאות במקור." : "Choose a role and location, run the search, then open results at the source.") : activeView === "applications" ? (language === "he" ? "דעו מה פעיל, למה מחכים ומה דורש מכם פעולה." : "Know what’s active, what’s waiting, and what needs you next.") : activeView === "networking" ? copy.networkingIntro : activeView === "tools" ? copy.toolsIntro : insightPanel === "preferences" ? (language === "he" ? "שפה, תצוגה והמידע שלכם—במקום אחד." : "Language, appearance and your data, in one place.") : copy.supportIntro}</p></div><figure className={`screen-illustration screen-illustration-${activeView}`}><Image alt={screenIllustration.alt} fill sizes="(max-width: 767px) 104px, 216px" src={screenIllustration.src} /></figure>{activeView === "search" ? (!showSearchResults || searchDraftChanged) && <button className="primary-button" onClick={() => setShowSmartCapture(true)} type="button"><Plus className="h-4 w-4" />{language === "he" ? "שמירת משרה מקישור" : "Save a job from a link"}</button> : activeView !== "applications" && activeView !== "networking" ? <button className="icon-button" onClick={() => setShowQuickAdd(true)} type="button" aria-label={language === "he" ? "הוספה מהירה" : "Quick add"}><Plus className="h-5 w-5" /></button> : null}</section>}

        <section className={`calm-view insights-hub ${activeView !== "more" ? "calm-view-hidden" : ""}`} aria-label="Insights and support overview">
          <div className="insights-hub-grid">
            {([
              ["analytics", "📊", "תובנות החיפוש", "Search insights", "התקדמות והפעולה הבאה", "Progress and your next move"],
              ["reset", "🌿", "רגע לעצמכם", "Carvio Reset", "עצירה ובחירת צעד קטן", "Pause and choose a small next step"],
              ["preferences", "🎨", "הגדרות", "Settings", "מראה, שפה ופרטיות", "Appearance, language and privacy"],
              ["feedback", "💬", "שליחת משוב", "Send feedback", "עזרו לשפר את Carvio", "Help improve Carvio"],
            ] as const).map(([panel, icon, heTitle, enTitle, heDetail, enDetail]) => <button aria-pressed={insightPanel === panel} key={panel} onClick={() => setInsightPanel(panel)} type="button"><span aria-hidden="true">{icon}</span><strong>{language === "he" ? heTitle : enTitle}</strong><small>{language === "he" ? heDetail : enDetail}</small></button>)}
          </div>
        </section>

        <section className={`calm-view reset-panel ${activeView !== "more" || insightPanel !== "reset" ? "calm-view-hidden" : ""}`} id="carvio-reset">
          <div className="pointer-events-none absolute right-4 top-3 text-7xl opacity-10" aria-hidden="true">🌿</div>
          <div className="relative grid gap-6 lg:grid-cols-[1.15fr_0.85fr] lg:items-center">
            <div>
              <p className="eyebrow flex items-center gap-2 text-emerald-300"><HeartHandshake className="h-4 w-4" /> Carvio Reset</p>
              <h2 className="mt-3 text-2xl font-semibold sm:text-3xl">A closed process is not a verdict on your value.</h2>
              <p className="mt-3 max-w-2xl text-base leading-7 text-slate-300">Some opportunities matter, and rejection can hurt. Reset gives you room to pause, keep the progress that belongs to you, and choose one manageable next step—when you are ready.</p>
              <div className="mt-5 flex flex-wrap gap-2"><span className="reset-chip">🫶 No forced positivity</span><span className="reset-chip">🧭 One next step</span><span className="reset-chip">🔒 Private on this device</span></div>
            </div>
            <div className="reset-inner-card">
              <div className="flex items-center justify-between"><div><p className="text-xs font-semibold uppercase tracking-wider text-emerald-300">Progress that stays with you</p><p className="mt-2 text-3xl font-semibold">{applications.filter((item) => item.status === "Interview" || item.status === "Offer" || item.status === "Accepted" || item.status === "Rejected").length}</p><p className="text-sm text-slate-400">processes that created interview experience or learning</p></div><span className="emoji-bounce text-4xl">🌱</span></div>
              {recoveryEntries[0] && <div className="mt-4 rounded-xl border border-emerald-400/15 bg-emerald-400/5 p-3"><p className="text-xs text-emerald-300">Your saved next step</p><p className="mt-1 text-sm text-slate-200">{recoveryEntries[0].nextAction}</p></div>}
              <button className="primary-button mt-4 w-full bg-emerald-500 hover:bg-emerald-400" onClick={() => openRecovery()} type="button"><HeartHandshake className="h-4 w-4" /> {recoveryEntries.length ? "Open my reset plan" : "Start a gentle reset"}</button>
              <p className="mt-3 text-center text-xs leading-5 text-slate-500">This is reflective career support, not medical or mental-health care.</p>
            </div>
          </div>
        </section>

        <section className={`calm-view applications-v2 ${activeView !== "applications" ? "calm-view-hidden" : ""}`} data-phase2-workspace-saved={savedView||undefined}>
          {savedView&&<h2 className="phase2-saved-title">{language==='he'?'המשרות ששמרתם':'Your saved jobs'}</h2>}
          {savedView&&visibleApplications.length===0&&<p role="status" className="phase2-saved-title">{language==='he'?'המשרה הראשונה שתשמרו תופיע כאן.':'The first job you save will show up here.'}</p>}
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
                                <td><span className="applications-v2-next-action"><strong>{application.nextStep || (language === "he" ? "לא הוגדרה פעולה" : "No next action set")}</strong>{application.nextStepDue && <small className={daysPast(application.nextStepDue) > 0 && daysPast(application.nextStepDue) <= 21 ? "is-overdue" : ""}>{daysPast(application.nextStepDue) > 21 ? (language === "he" ? "נדרש עדכון" : "Review status") : isPast(application.nextStepDue) ? (language === "he" ? "באיחור" : "Overdue") : (language === "he" ? "מתוכנן" : "Planned")}</small>}</span></td>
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

        <section className={`calm-view panel ${activeView !== "networking" ? "calm-view-hidden" : ""}`} id="networking">
          <div className="section-heading">
            <div><p className="eyebrow text-teal-700">{copy.networking}</p><h2 className="section-title">{copy.networkingTitle}</h2><p className="mt-2 text-sm text-slate-400">{language === "he" ? "ראו עם מי כדאי לדבר עכשיו ומה הצעד הבא." : "See who to talk to now and what to do next."}</p></div>
            <button className="primary-button bg-teal-700 hover:bg-teal-700" onClick={openNewContact} type="button"><Plus className="h-4 w-4" /> {copy.addContact}</button>
          </div>
          {networkingFocus.length > 0 && <section className="applications-focus-strip networking-focus" aria-label={language === "he" ? "הקשרים החשובים עכשיו" : "Networking focus"}>
            <header><span>{language === "he" ? "מיקוד עכשיו" : "Focus now"}</span><strong>{language === "he" ? "עד שלושה קשרים שכדאי לקדם" : "Up to three relationships worth moving forward"}</strong></header>
            <div>{networkingFocus.map((item, index) => <button key={item.contact.id} onClick={() => item.intent === "message" ? openOutreachForContact(item.contact) : openEditContact(item.contact)} type="button"><span>{String(index + 1).padStart(2, "0")}</span><span><strong>{item.label}</strong><small>{item.detail}</small></span><ArrowUpRight className="h-4 w-4" /></button>)}</div>
          </section>}
          <div className={`application-toolbar networking-table-toolbar ${showContactFilters ? "mobile-filters-expanded" : ""}`} aria-label={language === "he" ? "סינון ומיון אנשי קשר" : "Filter and sort contacts"}>
            <label className="application-search"><Search className="h-4 w-4" /><span className="sr-only">{language === "he" ? "חיפוש אנשי קשר" : "Search contacts"}</span><input aria-label={language === "he" ? "חיפוש אנשי קשר" : "Search contacts"} onChange={(event) => setContactQuery(event.target.value)} placeholder={language === "he" ? "חיפוש לפי שם, חברה, תפקיד או פעולה…" : "Search name, company, role or next action…"} type="search" value={contactQuery} /></label>
            <button aria-expanded={showContactFilters} className="mobile-filter-toggle" onClick={() => setShowContactFilters((current) => !current)} type="button"><SlidersHorizontal className="h-4 w-4" />{language === "he" ? "סינון ומיון" : "Filter & sort"}<ChevronDown className={`h-4 w-4 transition ${showContactFilters ? "rotate-180" : ""}`} /></button>
            <select aria-label={language === "he" ? "סינון לפי מצב קשר" : "Filter by relationship health"} className="application-filter" onChange={(event) => setContactHealthFilter(event.target.value as "all" | TrafficLight)} value={contactHealthFilter}>
              <option value="all">{language === "he" ? "כל המצבים" : "All signals"}</option>
              <option value="green">{language === "he" ? "מתקדם" : "Progressing"}</option>
              <option value="yellow">{language === "he" ? "ממתין" : "Waiting"}</option>
              <option value="red">{language === "he" ? "דורש טיפול" : "Needs attention"}</option>
              <option value="none">{language === "he" ? "ללא סטטוס" : "No signal"}</option>
            </select>
            <select aria-label={language === "he" ? "סינון פגישות נטוורקינג" : "Filter networking meetings"} className="application-filter" onChange={(event) => setContactMeetingFilter(event.target.value as ContactMeetingFilter)} value={contactMeetingFilter}>
              <option value="all">{language === "he" ? "כל הפגישות" : "All meetings"}</option>
              <option value="upcoming">{language === "he" ? "פגישות קרובות" : "Upcoming"}</option>
              <option value="past">{language === "he" ? "פגישות שהתקיימו" : "Past"}</option>
              <option value="unscheduled">{language === "he" ? "ללא פגישה" : "Unscheduled"}</option>
            </select>
            <label className="application-sort-control"><span>{language === "he" ? "מיון לפי" : "Sort by"}</span><select aria-label={language === "he" ? "מיון אנשי קשר" : "Sort contacts"} className="application-filter" onChange={(event) => setContactSort(event.target.value as ContactSort)} value={contactSort}>
              <option value="next-action">{language === "he" ? "מיון: הפעולה הקרובה" : "Sort: Next action"}</option>
              <option value="meeting-soonest">{language === "he" ? "מיון: הפגישה הקרובה" : "Sort: Meeting soonest"}</option>
              <option value="recent-contact">{language === "he" ? "מיון: קשר אחרון" : "Sort: Last contacted"}</option>
              <option value="name-az">{language === "he" ? "מיון: שם א–ת" : "Sort: Name A–Z"}</option>
              <option value="company-az">{language === "he" ? "מיון: חברה א–ת" : "Sort: Company A–Z"}</option>
              <option value="health">{language === "he" ? "מיון: דורש טיפול" : "Sort: Needs attention"}</option>
            </select></label>
            <span className="application-results-count">{language === "he" ? `${visibleContacts.length} מתוך ${contacts.length}` : `${visibleContacts.length} of ${contacts.length}`}</span>
          </div>
          {contacts.length === 0 ? (
            <div className="mt-5"><EmptyState icon={<Users2 className="h-6 w-6" />} title={language === "he" ? "עדיין אין אנשי קשר" : "No contacts yet"} text={language === "he" ? "הוסיפו אדם שחשוב לכם לשמור איתו על קשר מקצועי." : "Add someone you want to keep in touch with."} action={copy.addContact} onAction={openNewContact} art={{ src: "/carvio-networking-conversation-v1.jpg", alt: language === "he" ? "איור של שיחה מקצועית וחמה" : "Illustration of a warm professional conversation" }} /></div>
          ) : visibleContacts.length === 0 ? (
            <div className="application-no-results">
              <Search className="h-5 w-5" />
              <div><p className="font-semibold">{language === "he" ? "לא נמצאו אנשי קשר" : "No matching contacts"}</p><p>{language === "he" ? "נסו לשנות את החיפוש או הסינון." : "Try changing the search or filters."}</p></div>
              <button className="text-button" onClick={() => { setContactQuery(""); setContactHealthFilter("all"); setContactMeetingFilter("all"); }} type="button">{language === "he" ? "ניקוי סינון" : "Clear filters"}</button>
            </div>
          ) : (
            <>
            <div className="mobile-record-list">
              {visibleContacts.map((contact) => {
                const isExpanded = expandedContactId === contact.id;
                return <article className="mobile-record-card mobile-contact-card" key={contact.id}>
                  <div className="mobile-record-head"><span className="networking-avatar">{contact.name.slice(0, 1).toUpperCase()}</span><div><strong>{contact.name}</strong><small>{contact.role || contact.relationship || (language === "he" ? "קשר מקצועי" : "Professional contact")}{contact.company ? ` · ${contact.company}` : ""}</small></div><span className={`mobile-signal mobile-signal-${contact.trafficLight}`} /></div>
                  <p className="mobile-record-next"><small>{language === "he" ? "הפעולה הבאה" : "Next move"}</small><strong>{contact.nextAction || (language === "he" ? "לא הוגדרה" : "Not set")}</strong></p>
                  <div className="mobile-record-meta"><span>{contact.nextActionDue ? `⏱ ${formatDate(language, contact.nextActionDue)}` : contact.nextAction ? <button className="text-button" onClick={() => openEditContact(contact, true)} type="button">{language === "he" ? "קביעת תאריך יעד" : "Set follow-up date"}</button> : (language === "he" ? "ללא מועד" : "No date")}</span>{contact.eventDateTime && <span>📅 {formatDate(language, contact.eventDateTime, true)}</span>}</div>
                  {isExpanded && <div className="mobile-record-details"><span>{contact.email || contact.phone || "—"}</span><p>{contact.notes || (language === "he" ? "אין הערות" : "No notes")}</p></div>}
                  <div className="mobile-record-actions"><button onClick={() => openOutreachForContact(contact)} type="button"><MessagesSquare className="h-4 w-4" />{language === "he" ? "הודעה" : "Message"}</button><button onClick={() => openEditContact(contact)} type="button"><Pencil className="h-4 w-4" />{language === "he" ? "עריכה" : "Edit"}</button>{contact.eventDateTime && <button onClick={() => downloadICS(`${contact.eventType} with ${contact.name}`, contact.eventDateTime, contact.notes || contact.nextAction, contact.company)} type="button"><CalendarPlus className="h-4 w-4" />{language === "he" ? "יומן" : "Calendar"}</button>}<button aria-expanded={isExpanded} onClick={() => setExpandedContactId(isExpanded ? null : contact.id)} type="button">{language === "he" ? "פרטים" : "Details"}<ChevronDown className={`h-4 w-4 transition ${isExpanded ? "rotate-180" : ""}`} /></button></div>
                </article>;
              })}
            </div>
            <div className="application-table-shell networking-table-shell desktop-record-table">
              <div className="application-table-scroll">
                <table className="application-table networking-table">
                  <thead><tr>
                    <th>{language === "he" ? "איש קשר" : "Contact"}</th>
                    <th>{language === "he" ? "הקשר" : "Context"}</th>
                    <th>{language === "he" ? "הפעולה הבאה" : "Next action"}</th>
                    <th>{language === "he" ? "תזמון" : "Timing"}</th>
                    <th className="application-actions-heading">{language === "he" ? "פעולות" : "Actions"}</th>
                  </tr></thead>
                  <tbody>
                    {visibleContacts.map((contact) => {
                      const isExpanded = expandedContactId === contact.id;
                      return <Fragment key={contact.id}>
                        <tr className={`application-table-row ${isExpanded ? "application-table-row-expanded" : ""}`}>
                          <td className="networking-contact-cell"><span className="networking-avatar">{contact.name.slice(0, 1).toUpperCase()}</span><span><strong>{contact.name}</strong><small>{[contact.role, contact.company].filter(Boolean).join(" · ") || (language === "he" ? "קשר מקצועי" : "Professional contact")}</small></span></td>
                          <td><span className="networking-context"><strong>{contact.relationship || (language === "he" ? "קשר מקצועי" : "Professional contact")}</strong><select aria-label={`${language === "he" ? "מצב הקשר עם" : "Relationship health for"} ${contact.name}`} className="networking-health-select" onChange={(event) => setContacts((items) => items.map((item) => item.id === contact.id ? { ...item, trafficLight: event.target.value as TrafficLight } : item))} value={contact.trafficLight}><option value="none">{language === "he" ? "ללא סטטוס" : "No signal"}</option><option value="green">{language === "he" ? "🟢 מתקדם" : "🟢 Progressing"}</option><option value="yellow">{language === "he" ? "🟡 ממתין" : "🟡 Waiting"}</option><option value="red">{language === "he" ? "🔴 דורש טיפול" : "🔴 Needs attention"}</option></select></span></td>
                          <td><span className="networking-next-action"><strong>{contact.nextAction || (language === "he" ? "הגדירו צעד הבא" : "Set a next move")}</strong>{contact.nextActionDue && <small className={daysPast(contact.nextActionDue) > 0 && daysPast(contact.nextActionDue) <= 21 ? "text-rose-300" : ""}>{daysPast(contact.nextActionDue) > 21 ? (language === "he" ? "נדרש עדכון" : "Review status") : isPast(contact.nextActionDue) ? (language === "he" ? "באיחור · " : "Overdue · ") : ""}{formatDate(language, contact.nextActionDue)}</small>}{contact.nextAction && !contact.nextActionDue && <button className="text-button" onClick={() => openEditContact(contact, true)} type="button">{language === "he" ? "קביעת תאריך יעד" : "Set follow-up date"}</button>}</span></td>
                          <td>{contact.eventDateTime && !isPast(contact.eventDateTime) ? <span className="application-meeting-cell"><CalendarClock className="h-4 w-4" /><span><strong>{language === "he" ? "פגישה קרובה" : "Upcoming meeting"}</strong><small>{formatDate(language, contact.eventDateTime, true)}</small></span></span> : contact.nextActionDue ? <span className={`application-meeting-cell ${daysPast(contact.nextActionDue) > 21 ? "application-timing-muted" : ""}`}><Clock3 className="h-4 w-4" /><span><strong>{daysPast(contact.nextActionDue) > 21 ? (language === "he" ? "בדיקת סטטוס" : "Status check") : (language === "he" ? "יעד לפעולה" : "Action date")}</strong><small>{formatDate(language, contact.nextActionDue)}</small></span></span> : contact.lastContactDate ? <span className="application-meeting-cell application-timing-muted"><span><strong>{language === "he" ? "קשר אחרון" : "Last contact"}</strong><small>{formatDate(language, contact.lastContactDate)}</small></span></span> : <span className="application-timing-empty">{language === "he" ? "ללא מועד" : "No date"}</span>}</td>
                          <td className="application-row-actions"><button className="application-open-button" onClick={() => contact.nextAction ? openOutreachForContact(contact) : openEditContact(contact)} type="button">{contact.nextAction ? <MessagesSquare className="h-4 w-4" /> : <Plus className="h-4 w-4" />}{contact.nextAction ? (language === "he" ? "הודעה" : "Message") : (language === "he" ? "צעד הבא" : "Next move")}</button><button aria-expanded={isExpanded} className="application-details-button" onClick={() => setExpandedContactId(isExpanded ? null : contact.id)} type="button"><span>{isExpanded ? (language === "he" ? "סגירה" : "Close") : (language === "he" ? "פרטים" : "Details")}</span><ChevronDown className={`h-4 w-4 transition ${isExpanded ? "rotate-180" : ""}`} /></button></td>
                        </tr>
                        {isExpanded && <tr className="application-detail-row"><td colSpan={5}>
                          <div className="application-detail-grid">
                            <div className="application-detail-block"><span>{language === "he" ? "פרטי קשר" : "Contact details"}</span><strong>{contact.email || contact.phone || (language === "he" ? "לא נוספו פרטים" : "No details added")}</strong><small>{contact.linkedInUrl ? "LinkedIn profile available" : (language === "he" ? "ללא קישור LinkedIn" : "No LinkedIn link")}</small></div>
                            <div className="application-detail-block"><span>{language === "he" ? "פגישה" : "Meeting"}</span><strong>{contact.eventType || (language === "he" ? "לא הוגדר סוג אירוע" : "No event type")}</strong><small>{contact.eventDateTime ? formatDate(language, contact.eventDateTime, true) : (language === "he" ? "לא נקבע מועד" : "Not scheduled")}</small></div>
                            <div className="application-detail-block application-detail-notes"><span>{language === "he" ? "הערות" : "Notes"}</span><p>{contact.notes || (language === "he" ? "אין הערות" : "No notes")}</p></div>
                          </div>
                          <div className="application-detail-actions">
                            <button className="text-button text-cyan-300" onClick={() => openOutreachForContact(contact)} type="button"><MessagesSquare className="h-4 w-4" />{language === "he" ? "כתיבת הודעה" : "Write message"}</button>
                            <button className="text-button" onClick={() => openEditContact(contact)} type="button"><Pencil className="h-4 w-4" />{language === "he" ? "עריכה" : "Edit"}</button>
                            {contact.email && <a className="text-button text-cyan-300" href={`mailto:${contact.email}`}><Mail className="h-4 w-4" />{language === "he" ? "מייל" : "Email"}</a>}
                            {contact.phone && <a className="text-button text-emerald-300" href={`tel:${contact.phone}`}><Phone className="h-4 w-4" />{language === "he" ? "שיחה" : "Call"}</a>}
                            {contact.linkedInUrl && <a className="text-button text-sky-300" href={contact.linkedInUrl} rel="noreferrer" target="_blank"><LinkIcon className="h-4 w-4" />LinkedIn</a>}
                            <button className="text-button text-teal-700" onClick={() => { if (contact.eventDateTime) downloadICS(`${contact.eventType} with ${contact.name}`, contact.eventDateTime, contact.notes || contact.nextAction, contact.company); else { openEditContact(contact); setNotice(language === "he" ? "הוסיפו תאריך ושעה כדי להפעיל את היומן." : "Add a date and time to enable calendar export."); } }} type="button"><CalendarPlus className="h-4 w-4" />{language === "he" ? "הוספה ליומן" : "Add to calendar"}</button>
                            {contact.eventDateTime && <button className="text-button text-teal-700" onClick={() => openGoogleCalendar(`${contact.eventType} with ${contact.name}`, contact.eventDateTime, contact.notes || contact.nextAction, contact.company)} type="button"><CalendarPlus className="h-4 w-4" />Google Calendar</button>}
                            <button className="text-button text-rose-300" onClick={() => deleteContact(contact)} type="button"><Trash2 className="h-4 w-4" />{language === "he" ? "מחיקה" : "Delete"}</button>
                          </div>
                        </td></tr>}
                      </Fragment>;
                    })}
                  </tbody>
                </table>
              </div>
              <p className="application-table-hint"><span>↔</span>{language === "he" ? "בטלפון ניתן להחליק לצדדים כדי לראות את כל העמודות." : "On mobile, swipe sideways to see every column."}</p>
            </div></>
          )}
        </section>

        <section className={`calm-view panel tools-hub ${activeView !== "tools" ? "calm-view-hidden" : ""}`} id="career-tools">
          <div className="tools-hub-heading"><div><p className="eyebrow"><Wrench className="h-4 w-4" />{language === "he" ? "כלי קריירה" : "Career tools"}</p><h2>{language === "he" ? "מה תרצו לעשות עכשיו?" : "What do you want to do now?"}</h2><p>{language === "he" ? "בחרו משימה אחת. רק הכלי הנחוץ ייפתח." : "Choose one task. Only the tool you need will open."}</p></div></div>
          <div className="tools-picker" role="list">
            {PICKER_TOOL_IDS.map(id => { const meta = careerToolMeta(language)[id]; return <button key={id} onClick={() => openCareerTool(id)} role="listitem" type="button"><span className="tools-picker-icon tools-picker-icon-pink"><meta.Icon className="h-5 w-5" /></span><span><strong>{meta.title}</strong><small>{meta.detail}</small></span></button>; })}
          </div>
        </section>

        <section className={`calm-view message-studio-panel message-premium ${activeView !== "tools" || !expandedTools.studio ? "calm-view-hidden" : ""}`} id="message-studio">
          <header className="message-premium-header">
            <div className="message-premium-icon"><MessagesSquare className="h-5 w-5" /></div>
            <div><p className="message-premium-kicker">CARVIO · {copy.studio}</p><h2>{language === "he" ? "פנייה מקצועית, בהתאמה אישית" : "Personalized professional outreach"}</h2><p>{language === "he" ? "בוחרים משרה, משלימים רק את החסר ומקבלים טיוטה מוכנה לעריכה." : "Choose an opportunity, fill only what is missing, and get an editable draft."}</p></div>
            <button aria-label={language === "he" ? (expandedTools.studio ? "סגירת הסטודיו" : "פתיחת הסטודיו") : (expandedTools.studio ? "Close studio" : "Open studio")} aria-expanded={expandedTools.studio} className="secondary-button" onClick={() => setExpandedTools(current => ({ ...current, studio: !current.studio, social: false, cv: false, interview: false, offer: false }))} type="button">{language === "he" ? (expandedTools.studio ? "סגירה" : "פתיחה") : (expandedTools.studio ? "Close" : "Open")}<ChevronDown className="h-4 w-4" /></button>
          </header>
          {expandedTools.studio && (
          <div className="message-studio-workspace message-premium-workspace">
            <div className="message-premium-input">
              <div className="message-step-heading"><span>01</span><div><h3>{language === "he" ? "המשרה וההקשר" : "Opportunity and context"}</h3><p>{language === "he" ? "פרטים מהחיפוש, הפרופיל והמשרות השמורות." : "Details from your search, profile and saved jobs."}</p></div></div>
              <Field label={language === "he" ? "קישור הטיוטה למשרה (בחירה מפורשת)" : "Link draft to an application (explicit choice)"}><select className="form-control" value={messageContext?.applicationId || ""} onChange={(event) => { const selected = applications.find(item => item.id === event.target.value); if (!selected) { setMessageContext(current => current ? { ...current, applicationId: undefined, applicationLabel: "" } : null); return; } if (!messageContext?.applicationId && (generatedMessage || messageProfile.context.trim() || (!messageContext?.contactId && messageProfile.recipientName.trim())) && !window.confirm(language === "he" ? "לעבור למשרה שנבחרה ולהחליף את הטיוטה הנוכחית?" : "Switch to this role and replace the current draft?")) return; const existingContact = contacts.find(item => item.id === messageContext?.contactId && item.company.trim().toLowerCase() === selected.company.trim().toLowerCase()); openOutreachForApplication(selected, true, existingContact); }}><option value="">{language === "he" ? "ללא קישור" : "No linked application"}</option>{applications.filter(item => !isClosedApplicationStatus(item.status) || item.id === messageContext?.applicationId).map(item => <option key={item.id} value={item.id}>{item.role} · {item.company}</option>)}</select></Field>
              {messageContext && <div className="message-premium-context"><div className="message-context-badge"><CheckCircle2 className="h-4 w-4" />{language === "he" ? "פרטים נטענו מהמידע השמור" : "Saved details loaded"}</div><strong>{[messageProfile.role, messageProfile.company].filter(Boolean).join(" · ") || (language === "he" ? "פרופיל הקריירה שלך" : "Your career profile")}</strong>{messageProfile.recipientName && <span>{language === "he" ? "איש קשר:" : "Contact:"} {messageProfile.recipientName}</span>}<div><small>{language === "he" ? `${messageContext.loadedFields.length} פרטים מולאו אוטומטית` : `${messageContext.loadedFields.length} details prefilled`}</small><button className="message-text-button" onClick={clearMessageContext} type="button">{language === "he" ? "התחלת הודעה ריקה" : "Start a blank message"}</button></div></div>}
              <div className="message-step-heading"><span>02</span><div><h3>{language === "he" ? "מטרת הפנייה" : "Message intent"}</h3><p>{language === "he" ? "בחרו את הנמען ואת הפעולה הרצויה." : "Choose the recipient and your goal."}</p></div></div>
              <fieldset><legend className="text-sm font-semibold text-slate-200">{language === "he" ? "1. למי פונים?" : "1. Who are you contacting?"}</legend><div aria-label={language === "he" ? "סוג הנמען" : "Recipient type"} className="message-choice-grid message-compact-options" role="radiogroup">{([{"label":"Recruiter","emoji":"🧲"},{"label":"Hiring manager","emoji":"🎯"},{"label":"Referral","emoji":"🤝"},{"label":"Networking contact","emoji":"☕"}] as { label: MessageProfile["recipientType"]; emoji: string }[]).map((item) => <button aria-checked={messageProfile.recipientType === item.label} className={`choice-card ${messageProfile.recipientType === item.label ? "choice-card-active" : ""}`} key={item.label} onClick={() => updateMessageProfile({ recipientType: item.label })} role="radio" type="button"><span>{language === "he" ? ({ Recruiter: "מגייס או מגייסת", "Hiring manager": "מנהל או מנהלת מגייסת", Referral: "בקשת הפניה", "Networking contact": "איש קשר מקצועי" } as Record<MessageProfile["recipientType"], string>)[item.label] : item.label}</span></button>)}</div></fieldset>
              <fieldset><legend className="text-sm font-semibold text-slate-200">{language === "he" ? "2. מה מטרת הפנייה?" : "2. What do you want?"}</legend><div aria-label={language === "he" ? "מטרת הפנייה" : "Message goal"} className="message-pill-group message-compact-options" role="radiogroup">{(["Introduce myself", "Ask for a referral", "Follow up after applying", "Request a conversation", "Thank them"] as MessageProfile["intent"][]).map((intent) => <button aria-checked={messageProfile.intent === intent} className={`message-pill ${messageProfile.intent === intent ? "message-pill-active" : ""}`} key={intent} onClick={() => updateMessageProfile({ intent })} role="radio" type="button">{language === "he" ? ({ "Introduce myself": "להציג את עצמי", "Ask for a referral": "לבקש הפניה", "Follow up after applying": "פעולת המשך לאחר הגשה", "Request a conversation": "לבקש שיחה", "Thank them": "להודות" } as Record<MessageProfile["intent"], string>)[intent] : intent}</button>)}</div></fieldset>
              {messageCoreFields.some(field => !messageFieldIsPrefilled(field.source)) && <div className="message-missing-fields"><h4>{language === "he" ? "השלימו רק את הפרטים החסרים" : "Complete only missing details"}</h4><div className="grid gap-3 sm:grid-cols-2">{messageCoreFields.filter(field => !messageFieldIsPrefilled(field.source)).map(field => <Field key={field.key} label={field.label}><input className="form-control" dir="auto" value={messageProfile[field.key]} placeholder={field.placeholder} onChange={event => updateMessageProfile({ [field.key]: event.target.value })} /></Field>)}</div></div>}
              {careerCvOptions(resumes.find(item => item.id === selectedResumeId)?.extractedText || resumes[0]?.extractedText || "").length > 0 && <Field label={language === "he" ? "בחירת משפט מקורות החיים (רשות)" : "Choose a line from your saved CV (optional)"}><select className="form-control" value="" onChange={event => { if (event.target.value) updateMessageProfile({ value: event.target.value }); }}><option value="">{language === "he" ? "בחרו דוגמה אמיתית, רק אם רלוונטית" : "Choose a real example only if relevant"}</option>{careerCvOptions(resumes.find(item => item.id === selectedResumeId)?.extractedText || resumes[0]?.extractedText || "").map(line => <option key={line} value={line}>{line}</option>)}</select></Field>}
              <Field label={language === "he" ? "סיבה אישית לשיחה או שאלה ספציפית" : "Personal reason or specific question"}><textarea id="message-personal-anchor" className="form-control min-h-20 resize-y" onChange={(event) => updateMessageProfile({ context: event.target.value })} placeholder={language === "he" ? "קשר משותף, שיחה קודמת או סיבה ממוקדת לפנייה…" : "A shared connection, recent conversation, or specific reason for reaching out…"} value={messageProfile.context} /></Field>
              <details className="message-premium-disclosure"><summary>{language === "he" ? "עריכת הפרטים השמורים והעדפות נוספות" : "Edit saved details and preferences"}</summary>
                <div className="grid gap-3 sm:grid-cols-2">{messageCoreFields.filter(field => messageFieldIsPrefilled(field.source)).map(field => <Field key={field.key} label={field.label}><input className="form-control" dir="auto" value={messageProfile[field.key]} placeholder={field.placeholder} onChange={event => updateMessageProfile({ [field.key]: event.target.value })} /></Field>)}<Field label={language === "he" ? "כתובת המייל של הנמען" : "Recipient email"}><input className="form-control" dir="ltr" onChange={(event) => updateMessageProfile({ recipientEmail: event.target.value })} placeholder="dana@company.com" type="email" value={messageProfile.recipientEmail} /></Field><Field label={language === "he" ? "תפקיד איש הקשר — מ־Networking" : "Contact role — from Networking"}><input className="form-control" value={messageProfile.recipientRole || ""} onChange={event => updateMessageProfile({ recipientRole: event.target.value })} /></Field><Field label={language === "he" ? "הקשר עם האדם — מ־Networking" : "Relationship — from Networking"}><input className="form-control" value={messageProfile.relationship || ""} onChange={event => updateMessageProfile({ relationship: event.target.value })} /></Field></div>
                <fieldset><legend className="text-sm font-semibold text-slate-200">{language === "he" ? "בחירת הטון" : "Choose your tone"}</legend><div aria-label={language === "he" ? "טון ההודעה" : "Message tone"} className="message-pill-group mt-3 flex flex-wrap gap-2" role="radiogroup">{(["Warm & professional", "Direct & confident", "Friendly & concise", "Senior & strategic"] as MessageProfile["tone"][]).map((tone) => <button aria-checked={messageProfile.tone === tone} className={`message-pill ${messageProfile.tone === tone ? "message-pill-active" : ""}`} key={tone} onClick={() => updateMessageProfile({ tone })} role="radio" type="button">{language === "he" ? ({ "Warm & professional": "חם ומקצועי", "Direct & confident": "ישיר ובטוח", "Friendly & concise": "ידידותי ותמציתי", "Senior & strategic": "בכיר ואסטרטגי" } as Record<MessageProfile["tone"], string>)[tone] : tone}</button>)}</div></fieldset>
              </details>
              {(() => { const he = language === "he"; const anchor = hasPersonalAnchor(messageProfile); const empty = [!messageProfile.recipientName.trim() && (he ? "שם הנמען" : "recipient name"), !messageProfile.company.trim() && (he ? "חברה" : "company")].filter(Boolean) as string[]; return <p className="flow-next-step" data-state={anchor ? "ready" : "needed"} role="status"><strong>{anchor ? (he ? "מוכן ליצירה." : "Ready to create.") : (he ? "נדרש עכשיו:" : "Needed now:")}</strong> {anchor ? (empty.length ? (he ? `אפשר ליצור עכשיו. להוספת ${empty.join(" ו")} הפנייה תהיה אישית יותר.` : `You can create it now. Adding ${empty.join(" and ")} makes it more personal.`) : (he ? "לחצו על יצירה, ואז ערכו כל מילה." : "Press Create, then edit any word.")) : (he ? "דוגמה אמיתית מקורות החיים או סיבה אישית אחת." : "One real example from your CV or one personal reason.")}</p>; })()}
              <button className="primary-button message-generate-button w-full" onClick={createOutreachDraft} type="button"><WandSparkles className="h-4 w-4" />{language === "he" ? "יצירת הפנייה" : "Create my message"}</button>
              <p className="message-template-caption">{language === "he" ? "טיוטה מקומית, על בסיס המידע שלכם. תוכלו לערוך כל מילה." : "Local template based on your information. Every word is editable."}</p>
            </div>
            <div className="message-preview message-draft-panel">
              <div className="message-draft-heading"><div className="flex items-center gap-3"><div className="rounded-xl bg-teal-700/10 p-2.5 text-teal-700"><MessagesSquare className="h-5 w-5" /></div><div><h3 className="font-semibold">{language === "he" ? "טיוטת הפנייה שלך" : "Your outreach draft"}</h3><p className="text-xs text-slate-500">{language === "he" ? "הנושא וגוף ההודעה ניתנים לעריכה מלאה" : "Subject and message are fully editable"}</p></div></div>{generatedMessage && <span aria-live="polite" className="message-draft-count">{generatedMessage.trim() ? generatedMessage.trim().split(/\s+/).length : 0} {language === "he" ? "מילים" : "words"} · {generatedMessage.length} {language === "he" ? "תווים" : "characters"}</span>}</div>
              {generatedMessage ? <>
                <details className="message-premium-disclosure message-provenance-disclosure"><summary>{language === "he" ? "על מה מבוססת הטיוטה?" : "What is this draft based on?"}</summary><MessageTrustCard snapshot={draftProvenance} changed={Boolean(draftProvenance && messageInputsChanged(draftProvenance, messageProfile, language))} edited={draftManuallyEdited} language={language} /></details>
                <label className="message-subject-field"><span>{language === "he" ? "נושא" : "Subject"}</span><input className="form-control" dir={language === "he" ? "rtl" : "ltr"} onChange={(event) => { setMessageSubjectDraft(event.target.value); setDraftManuallyEdited(true); }} value={messageSubjectDraft} /></label>
                <textarea aria-label={language === "he" ? "טיוטת פנייה ניתנת לעריכה" : "Editable outreach message"} className="form-control message-draft-editor" dir={language === "he" ? "rtl" : "ltr"} onChange={(event) => { setGeneratedMessage(event.target.value); setDraftManuallyEdited(true); recordActionEvent("message_draft_edited", messageContext?.applicationId || messageContext?.contactId || "draft"); }} ref={messageDraftRef} value={generatedMessage} />
                <div className="outreach-ai" data-outreach-ai>
                  <div className="outreach-ai-actions">
                    <button className="secondary-button" disabled={outreachAi.status === "busy"} onClick={() => { void improveOutreachWithAi("polish"); }} type="button" data-outreach-ai-polish><Sparkles className="h-4 w-4" />{outreachAi.status === "busy" ? (language === "he" ? "מנסחים…" : "Writing…") : (language === "he" ? "ליטוש חכם" : "Polish with AI")}</button>
                    <button className="secondary-button" disabled={outreachAi.status === "busy"} onClick={() => { void improveOutreachWithAi("shorter"); }} type="button" data-outreach-ai-shorter>{language === "he" ? "גרסה קצרה" : "Make it shorter"}</button>
                  </div>
                  <small>{language === "he" ? "שירות AI חינמי מלטש את הטיוטה שלכם. פרטי קשר מוסרים לפני השליחה, ושום דבר לא נשלח לנמען." : "A free AI service polishes your draft. Contact details are removed first, and nothing is sent to the recipient."}</small>
                  {outreachAi.status === "error" && <p className="outreach-ai-note" role="status">{outreachAiErrorText(outreachAi.error || "")}</p>}
                  {outreachAi.suggestion && <div className="outreach-ai-suggestion" role="status">
                    <strong>{language === "he" ? "ההצעה לטיוטה" : "Suggested version"}</strong>
                    <p className="outreach-ai-subject" dir={language === "he" ? "rtl" : "ltr"}>{outreachAi.suggestion.subject}</p>
                    <pre dir={language === "he" ? "rtl" : "ltr"}>{outreachAi.suggestion.body}</pre>
                    <div className="outreach-ai-actions">
                      <button className="primary-button" onClick={() => { const next = outreachAi.suggestion; if (!next) return; setGeneratedMessage(next.body); setMessageSubjectDraft(next.subject); setDraftManuallyEdited(true); setOutreachAi({ status: "idle" }); setNotice(language === "he" ? "ההצעה הוחלפה בטיוטה. אפשר לערוך כל מילה." : "Suggestion applied. Every word is still editable."); }} type="button">{language === "he" ? "להשתמש בהצעה" : "Use this version"}</button>
                      <button className="secondary-button" onClick={() => setOutreachAi({ status: "idle" })} type="button">{language === "he" ? "להשאיר את שלי" : "Keep mine"}</button>
                    </div>
                  </div>}
                </div>
                <div className="message-draft-actions">
                  <button className="secondary-button" onClick={() => { void copyMessageText(false); }} type="button"><Copy className="h-4 w-4" /> {language === "he" ? "העתקת ההודעה" : "Copy message"}</button>
                  <div className="email-handoff-control">
                    <button aria-expanded={showEmailHandoff} aria-haspopup="menu" className="primary-button" onClick={() => setShowEmailHandoff((current) => !current)} type="button"><Mail className="h-4 w-4" /> {language === "he" ? "פתיחה בדוא״ל" : "Open in email"}<ChevronDown className={`h-4 w-4 transition ${showEmailHandoff ? "rotate-180" : ""}`} /></button>
                    {showEmailHandoff && <div aria-label={language === "he" ? "אפשרויות פתיחה בדוא״ל" : "Email handoff options"} className="email-handoff-menu" role="menu">
                      <button onClick={() => { void openEmailProvider("gmail"); }} role="menuitem" type="button"><ExternalLink className="h-4 w-4" /><span><strong>Gmail</strong><small>{language === "he" ? "פתיחת כתיבה בדפדפן" : "Compose in your browser"}</small></span></button>
                      <button onClick={() => { void openEmailProvider("outlook"); }} role="menuitem" type="button"><ExternalLink className="h-4 w-4" /><span><strong>Outlook</strong><small>{language === "he" ? "פתיחת Outlook באינטרנט" : "Compose in Outlook web"}</small></span></button>
                      <button onClick={() => { void openEmailProvider("default"); }} role="menuitem" type="button"><Mail className="h-4 w-4" /><span><strong>{language === "he" ? "אפליקציית ברירת המחדל" : "Default email app"}</strong><small>{language === "he" ? "שימוש ב־mailto במכשיר" : "Use the device mailto handler"}</small></span></button>
                      <button onClick={() => { void copyMessageText(true); setShowEmailHandoff(false); }} role="menuitem" type="button"><Copy className="h-4 w-4" /><span><strong>{language === "he" ? "העתקת הדוא״ל" : "Copy email"}</strong><small>{language === "he" ? "העתקת הנושא וגוף ההודעה" : "Copy subject and message"}</small></span></button>
                    </div>}
                  </div>
                  <button className="secondary-button" onClick={planMessageFollowUp} type="button"><CalendarClock className="h-4 w-4" /> {language === "he" ? "תכנון פעולת המשך" : "Plan follow-up"}</button>
                </div>
                {messageProfile.intent === "Thank them" && messageApplication && <div className={`thank-you-send-status ${messageApplication.interviewPreparation.thankYouSentAt ? "thank-you-send-status-complete" : ""}`}>
                  <div>{messageApplication.interviewPreparation.thankYouSentAt ? <CheckCircle2 className="h-5 w-5" /> : <Clock3 className="h-5 w-5" />}<span><strong>{messageApplication.interviewPreparation.thankYouSentAt ? (language === "he" ? "הודעת התודה סומנה כנשלחה" : "Thank-you marked as sent") : (language === "he" ? "שלחתם את ההודעה בשירות הדוא״ל?" : "Sent the message from your email service?")}</strong><small>{messageApplication.interviewPreparation.thankYouSentAt ? `${language === "he" ? "תועד בתאריך" : "Recorded"} ${formatDate(language, messageApplication.interviewPreparation.thankYouSentAt, true)} · ${language === "he" ? "מעקב" : "Follow-up"} ${formatDate(language, messageApplication.interviewPreparation.thankYouFollowUpDue)}` : (language === "he" ? "Carvio לא מניח שההודעה נשלחה עד שתאשרו זאת." : "Carvio will not assume delivery until you confirm it.")}</small></span></div>
                  {!messageApplication.interviewPreparation.thankYouSentAt && <button className="secondary-button" onClick={markThankYouSent} type="button"><CheckCircle2 className="h-4 w-4" />{language === "he" ? "סימון כנשלחה ותכנון מעקב" : "Mark sent & plan follow-up"}</button>}
                </div>}
                <p className="message-email-help">{language === "he" ? "הטיוטה לא נשלחה. בדקו את הנוסח ושלחו באמצעות שירות הדוא״ל שבחרתם." : "The draft has not been sent. Review it and send through your chosen email service."}</p>
              </> : <div className="message-draft-empty"><WandSparkles className="h-9 w-9" /><p>{language === "he" ? "הפנייה המלוטשת תופיע כאן" : "Your polished message will appear here"}</p><span>{language === "he" ? "בחרו נמען ומטרה, ואז צרו טיוטה. תוכלו לערוך אותה כאן." : "Choose a recipient and goal, then create an editable draft here."}</span></div>}
            </div>
          </div>
          )}
        </section>

        <section hidden={!SOCIAL_POST_ENABLED} className={`calm-view social-studio-panel ${!SOCIAL_POST_ENABLED || activeView !== "tools" || !expandedTools.social ? "calm-view-hidden" : ""}`} id="social-studio">
          <div className="section-heading tool-card-heading relative">
            <div className="tool-card-copy">
              <p className="eyebrow flex items-center gap-2 text-orange-300"><Send className="h-4 w-4" /> {language === "he" ? "סטודיו פוסטים חכם" : "Smart Post Studio"}</p>
              <h2 className="section-title">{language === "he" ? "הפכו רעיון לפוסט שאנשים ירצו לקרוא" : "Turn an idea into a post people want to read"}</h2>
              <p className="mt-2 max-w-2xl text-sm leading-6 text-slate-300">{language === "he" ? "בחרו פלטפורמה, קהל, מטרה וטון. Carvio תיצור טיוטה מותאמת שתוכלו לערוך, לשתף ולפרסם." : "Choose the platform, audience, purpose and tone. Carvio creates a platform-aware draft you can edit, share and publish."}</p>
            </div>
            <figure className="tool-card-illustration tool-card-illustration-social"><Image alt={language === "he" ? "איור אנושי מופשט של הפיכת רעיון אחד למספר פוסטים" : "Abstract human illustration of turning one idea into several social posts"} fill sizes="(max-width: 767px) 92px, 176px" src="/carvio-smart-post-studio-v2.webp" /><span aria-hidden="true"><Send className="h-4 w-4" /></span></figure>
            <div className="tool-card-actions"><button aria-expanded={expandedTools.social} className="secondary-button" onClick={() => setExpandedTools((current) => ({ ...current, social: !current.social, studio: false, cv: false, interview: false, offer: false }))} type="button">{expandedTools.social ? (language === "he" ? "סגירת הסטודיו" : "Close studio") : (language === "he" ? "פתיחת הסטודיו" : "Open studio")}<ChevronDown className={`h-4 w-4 transition ${expandedTools.social ? "rotate-180" : ""}`} /></button></div>
          </div>
          {expandedTools.social && (
            <div className="relative mt-6 grid gap-6 xl:grid-cols-[0.95fr_1.05fr]">
              <div className="space-y-5">
                <fieldset>
                  <legend className="text-sm font-semibold text-slate-200">{language === "he" ? "1. איפה מפרסמים?" : "1. Where are you posting?"}</legend>
                  <div className="mt-3 grid grid-cols-3 gap-2">{([["LinkedIn", Briefcase], ["Instagram", Camera], ["Facebook", MessageCircle]] as [SocialPlatform, typeof Briefcase][]).map(([platform, PlatformIcon]) => <button aria-pressed={postProfile.platform === platform} className={`social-platform-card ${postProfile.platform === platform ? "social-platform-card-active" : ""}`} key={platform} onClick={() => setPostProfile({ ...postProfile, platform })} type="button"><PlatformIcon aria-hidden="true" className="h-6 w-6" /><span>{platform}</span></button>)}</div>
                </fieldset>
                <div className="grid gap-4 sm:grid-cols-2">
                  <Field label={language === "he" ? "נושא הפוסט" : "Post topic"}><input className="form-control" onChange={(event) => setPostProfile({ ...postProfile, topic: event.target.value })} placeholder={language === "he" ? "למשל: מנהיגות בתקופה של שינוי" : "Leading through change"} value={postProfile.topic} /></Field>
                  <Field label={language === "he" ? "למי הפוסט מיועד?" : "Who should this resonate with?"}><input className="form-control" onChange={(event) => setPostProfile({ ...postProfile, audience: event.target.value })} placeholder={language === "he" ? "מנהלים, אנשי HR, מחפשי עבודה..." : "Leaders, HR peers, job seekers…"} value={postProfile.audience} /></Field>
                  <Field label={language === "he" ? "מטרת הפוסט" : "Post goal"}><select className="form-control" onChange={(event) => setPostProfile({ ...postProfile, goal: event.target.value as PostProfile["goal"] })} value={postProfile.goal}>{(["Share expertise", "Tell a story", "Start a conversation", "Celebrate a milestone", "Job-search visibility"] as PostProfile["goal"][]).map((goal) => <option key={goal} value={goal}>{language === "he" ? ({ "Share expertise": "שיתוף מומחיות", "Tell a story": "סיפור אישי", "Start a conversation": "פתיחת שיחה", "Celebrate a milestone": "ציון הישג", "Job-search visibility": "חשיפה בחיפוש עבודה" } as Record<PostProfile["goal"], string>)[goal] : goal}</option>)}</select></Field>
                  <Field label={language === "he" ? "אורך" : "Length"}><select className="form-control" onChange={(event) => setPostProfile({ ...postProfile, length: event.target.value as PostProfile["length"] })} value={postProfile.length}><option value="Short">{language === "he" ? "קצר" : "Short"}</option><option value="Medium">{language === "he" ? "בינוני" : "Medium"}</option><option value="Long">{language === "he" ? "ארוך" : "Long"}</option></select></Field>
                </div>
                <fieldset><legend className="text-sm font-semibold text-slate-200">{language === "he" ? "2. בחירת סגנון" : "2. Choose the voice"}</legend><div className="mt-3 flex flex-wrap gap-2">{(["Thoughtful", "Bold", "Warm", "Practical", "Inspirational"] as PostProfile["tone"][]).map((tone) => <button aria-pressed={postProfile.tone === tone} className={`message-pill ${postProfile.tone === tone ? "message-pill-active" : ""}`} key={tone} onClick={() => setPostProfile({ ...postProfile, tone })} type="button">{language === "he" ? ({ Thoughtful: "מעורר מחשבה", Bold: "נועז", Warm: "חם ואישי", Practical: "מעשי", Inspirational: "מעורר השראה" } as Record<PostProfile["tone"], string>)[tone] : tone}</button>)}</div></fieldset>
                <Field label={language === "he" ? "המסר המרכזי" : "The one point people should remember"}><textarea className="form-control min-h-24 resize-y" onChange={(event) => setPostProfile({ ...postProfile, keyPoint: event.target.value })} placeholder={language === "he" ? "כתבו במשפט אחד מה תרצו שהקורא ייקח מהפוסט" : "Write the core takeaway in one sentence"} value={postProfile.keyPoint} /></Field>
                <Field label={language === "he" ? "קריאה לפעולה (אופציונלי)" : "Call to action (optional)"}><input className="form-control" onChange={(event) => setPostProfile({ ...postProfile, callToAction: event.target.value })} placeholder={language === "he" ? "למשל: מה דעתכם?" : "What do you think?"} value={postProfile.callToAction} /></Field>
                <button className="primary-button social-generate-button w-full sm:w-auto" onClick={createPostDraft} type="button"><WandSparkles className="h-4 w-4" /> {language === "he" ? "יצירת פוסט" : "Create my post"}</button>
              </div>
              <div className="social-preview">
                <div className="flex items-center justify-between gap-3"><div><p className="text-xs font-semibold uppercase tracking-wider text-orange-300">{postProfile.platform} preview</p><h3 className="mt-1 font-semibold">{language === "he" ? "הפוסט שלך" : "Your post draft"}</h3><p className="mt-1 text-xs text-slate-500">{language === "he" ? "אפשר לערוך כל מילה לפני הפרסום" : "Edit every word before publishing"}</p></div>{(() => { const PlatformIcon = postProfile.platform === "LinkedIn" ? Briefcase : postProfile.platform === "Instagram" ? Camera : MessageCircle; return <PlatformIcon aria-hidden="true" className="h-8 w-8" />; })()}</div>
                <textarea aria-label="Social post draft" className="form-control mt-5 min-h-96 resize-y text-base leading-7" onChange={(event) => setGeneratedPost(event.target.value)} placeholder={language === "he" ? "אפשר לכתוב כאן פוסט באופן עצמאי, או להשתמש באשף ליצירת טיוטה." : "Write your own post here, or use the assistant to create a draft."} value={generatedPost} />
                <div className="mt-4 flex flex-wrap gap-2">
                  <button className="secondary-button" disabled={!generatedPost.trim()} onClick={() => { void navigator.clipboard.writeText(generatedPost); setNotice(language === "he" ? "הפוסט הועתק 📋" : "Post copied 📋"); }} type="button"><Copy className="h-4 w-4" /> {language === "he" ? "העתקה" : "Copy"}</button>
                  <button className="primary-button bg-orange-500 hover:bg-orange-400" disabled={!generatedPost.trim()} onClick={() => { void sharePost(); }} type="button"><Send className="h-4 w-4" /> {language === "he" ? "שיתוף מהטלפון" : "Share from device"}</button>
                  <button className="secondary-button" onClick={() => { void openSocialPlatform(); }} type="button"><ExternalLink className="h-4 w-4" /> {language === "he" ? `פתיחת ${postProfile.platform}` : `Open ${postProfile.platform}`}</button>
                </div>
                <div className="mt-4 rounded-xl border border-orange-400/15 bg-orange-400/5 p-3 text-xs leading-5 text-slate-400"><strong className="text-orange-200">{language === "he" ? "פרסום בשליטתך:" : "You stay in control:"}</strong> {language === "he" ? "Carvio תעתיק את הפוסט ותפתח את הפלטפורמה. מטעמי פרטיות ובטיחות, רק אתם מאשרים את הפרסום הסופי." : "Carvio copies the post and opens the platform. For privacy and safety, only you approve the final publication."}</div>
              </div>
            </div>
          )}
        </section>

        <section className={`calm-view panel overflow-hidden ${activeView !== "tools" || !expandedTools.cv ? "calm-view-hidden" : ""}`} id="cv-lab">
          {expandedTools.cv && contextCv && <ContextJobEditor key={contextCv.id} job={contextCv} onChange={patch=>setContextCv(c=>c?{...c,...patch}:c)} language={language}/>}
          {expandedTools.cv && <CvStudio language={language} contextJobId={contextCv?.id} signedIn={Boolean(cloudAccountStatus.email)} resumes={resumes.map(item => ({ id: item.id, name: item.name, extractedText: item.extractedText }))} jobs={[...applications.map(item => ({ id: item.id, role: item.role, company: item.company, requirements: item.requirements, jobDescription: item.jobDescription })),...(contextCv?[contextCv]:[])]} profile={{ name: userProfile.name, targetRole: userProfile.targetRole, seniority: userProfile.seniority, professionalSummary: userProfile.professionalSummary, cvStudio: userProfile.cvStudio, careerDna: userProfile.careerDna }} storage={workspaceStorage} extractFile={async (file) => { if (file.size > 10_000_000) throw new Error("too-large"); return extractResumeText(file); }} onSaveResume={(name, text) => setResumes((items) => items.some((item) => item.extractedText === text) || items.length >= 6 ? items : [...items, { id: makeId("resume"), name, size: text.length, type: "text/plain", addedAt: new Date().toISOString(), extractedText: text, readState: "ready" }])} onProfile={(patch) => setUserProfile((current) => ({ ...current, ...patch }))} />}
          <details className="panel" id="cv-evidence-details"><summary>{language === "he" ? "מיפוי ראיות למשרה" : "Map evidence to an application"}</summary><Field label={language === "he" ? "בחירת משרה לראיה" : "Choose an application for evidence"}><select className="form-control" value={cvEvidenceApplicationId} onChange={event => setCvEvidenceApplicationId(event.target.value)}><option value="">{language === "he" ? "בחירה" : "Choose"}</option>{applications.map(item => <option key={item.id} value={item.id}>{item.role} · {item.company}</option>)}</select></Field>{applications.filter(item => item.id === cvEvidenceApplicationId).map(item => { const he = language === "he"; const reqs = item.requirementEvidence?.length ? item.requirementEvidence.map(r => r.requirement) : item.requirements?.trim() ? splitRequirementText(item.requirements) : extractJobRequirements(item.jobDescription || ""); const fit = buildCvJobFit(reqs, resumeText, userProfile.professionalSummary || ""); return <section className="cv-job-fit" key={"fit-" + item.id} aria-label={he ? "התאמה בין קורות החיים למשרה" : "CV fit for this job"}>
            <h4>{he ? "התאמת קורות החיים למשרה" : "CV fit for this job"}</h4>
            {!reqs.length ? <><p>{he ? "אם הדרישות לא מופיעות כאן, אפשר להדביק אותן ידנית." : "If the requirements do not appear here, you can paste them manually."}</p><button type="button" className="secondary-button" onClick={() => openEditApplication(item)}>{he ? "הדבקת דרישות המשרה" : "Paste job requirements"}</button></> : !resumeText.trim() ? <ul data-cv-saved-requirements aria-label={he ? "דרישות מהמשרה השמורה" : "Requirements from the saved job"}>{reqs.map((requirement, index) => <li key={index} dir="auto">{requirement}</li>)}</ul> : <>
              <p className="cv-job-fit-note">{he ? "בחירה וסידור מחדש של שורות מקורות החיים שלכם, בלי שינוי ניסוח. התאמת מילים אינה הוכחה." : "Selects and reorders your own CV lines without rewording. A word match is not proof."}</p>
              <h5>{he ? "שורות שנראות רלוונטיות" : "Lines that look relevant"}</h5>
              <ul>{fit.matches.map(m => <li key={m.requirement + m.line}><strong>{m.requirement}</strong><span dir="auto">{m.line}</span><small>{he ? "מילים תואמות: " : "Matched words: "}{m.shared.join(", ")}</small></li>)}</ul>
              {fit.gaps.length > 0 && <><h5>{he ? "דרישות ללא שורה תואמת" : "Requirements with no matching line"}</h5><ul>{fit.gaps.map(g => <li key={g}><strong>{g}</strong><small>{he ? "הוסיפו ניסיון רק אם הוא נכון." : "Add experience only if it is true."}</small></li>)}</ul></>}
              {fit.keywordsMissing.length > 0 && <p><strong>{he ? "מילים מהמשרה שלא מופיעות בקורות החיים: " : "Job words not found in your CV: "}</strong><span dir="auto">{fit.keywordsMissing.join(", ")}</span></p>}
              <h5>{he ? "סדר מוצע לקורות החיים (ניתן לעריכה)" : "Suggested CV order (editable)"}</h5>
              <textarea className="form-control" dir="auto" key={"order-" + item.id + "-" + fit.reordered.length} defaultValue={fit.reordered} rows={8} aria-label={he ? "סדר מוצע לקורות החיים" : "Suggested CV order"} />
            </>}
          </section>; })}{applications.filter(item => item.id === cvEvidenceApplicationId).map(item => <Fragment key={item.id}><AiEvidenceForm language={language} requirements={item.requirementEvidence} onSave={(text, ids) => saveAiEvidence(item.id, text, ids)} /><EvidenceLinksEditor applicationId={item.id} items={item.evidenceItems || []} requirements={item.requirementEvidence} language={language} onSave={(id, ids) => updateEvidenceLinks(item.id, id, ids)} /></Fragment>)}</details>
          <div className="section-heading tool-card-heading">
            <div className="tool-card-copy"><p className="eyebrow flex items-center gap-2 text-emerald-300"><FileText className="h-4 w-4" /> {copy.cv}</p><h2 className="section-title">{language === "he" ? "הפכו כל גרסה של קורות החיים לסיפור מקצועי חזק יותר" : "Turn every CV version into a stronger story"}</h2><p className="mt-2 max-w-2xl text-sm leading-6 text-slate-400">{language === "he" ? "שמרו עד שש גרסאות, קבלו בדיקת מבנה פרטית ובנו שכתוב אמין בלי להמציא ניסיון." : "Keep up to six versions, receive a private structure review, and build a grounded rewrite without inventing experience."}</p></div>
            <figure className="tool-card-illustration tool-card-illustration-cv"><Image alt={language === "he" ? "איור של השוואת מספר גרסאות קורות חיים ושיפורן בהדרגה" : "Illustration of comparing several CV versions and improving them step by step"} fill sizes="(max-width: 767px) 92px, 176px" src="/carvio-cv-review-versions-v2.webp" /><span aria-hidden="true"><FileCheck2 className="h-4 w-4" /></span></figure>
            <div className="tool-card-actions"><label className={`primary-button ${resumes.length >= 6 || resumeProcessing ? "pointer-events-none opacity-50" : ""}`}>{resumeProcessing ? <LoaderCircle className="h-4 w-4 animate-spin" /> : <UploadCloud className="h-4 w-4" />} {language === "he" ? (resumeProcessing ? "קורא את קורות החיים…" : "העלאת קורות חיים") : (resumeProcessing ? "Reading CV…" : "Upload CV")}<input accept=".pdf,.docx,.txt,.md,.rtf,text/*,application/pdf,application/vnd.openxmlformats-officedocument.wordprocessingml.document" className="sr-only" disabled={resumes.length >= 6 || resumeProcessing} multiple onChange={(event) => { void uploadResumes(event.target.files); event.target.value = ""; }} type="file" /></label><button aria-expanded={expandedTools.cv} className="secondary-button" onClick={() => setExpandedTools((current) => ({ ...current, cv: !current.cv, studio: false, social: false, interview: false, offer: false }))} type="button">{language === "he" ? (expandedTools.cv ? "הסתרת הבדיקה" : "פתיחת מעבדת קורות החיים") : (expandedTools.cv ? "Hide review" : "Explore CV Lab")}<ChevronDown className={`h-4 w-4 transition ${expandedTools.cv ? "rotate-180" : ""}`} /></button></div>
          </div>
          {expandedTools.cv && (() => { const he = language === "he"; const hasCv = Boolean(resumeText.trim()); const hasJob = Boolean(cvEvidenceApplicationId); const openEvidence = () => { const d = document.getElementById("cv-evidence-details") as HTMLDetailsElement | null; if (d) { d.open = true; d.scrollIntoView({ behavior: "auto", block: "start" }); } }; const steps: { label: string; hint: string; state: "done" | "now" | "next"; action?: () => void; cta?: string }[] = [
            { label: he ? "קורות חיים" : "Your CV", state: hasCv ? "done" : "now", hint: hasCv ? (he ? "נטענו וניתנים לעריכה." : "Loaded and editable.") : (he ? "העלו קובץ או הדביקו טקסט." : "Upload a file or paste the text.") },
            { label: he ? "בחירת משרה" : "Choose the job", state: !hasCv ? "next" : hasJob ? "done" : "now", hint: hasJob ? (he ? "המשרה נבחרה." : "Job selected.") : (he ? "ההשוואה נעשית מול דרישות המשרה שנשמרו." : "The comparison uses the requirements you saved."), action: hasCv && !hasJob ? openEvidence : undefined, cta: he ? "בחירת משרה" : "Choose a job" },
            { label: he ? "התאמה וסדר השורות" : "Fit and line order", state: hasCv && hasJob ? "now" : "next", hint: he ? "שורות רלוונטיות, פערים וסדר מוצע. הניסוח לא משתנה." : "Relevant lines, gaps and a suggested order. Wording is not changed.", action: hasCv && hasJob ? openEvidence : undefined, cta: he ? "מעבר להתאמה" : "Go to the fit" },
          ]; return <ol className="flow-steps" aria-label={he ? "שלבי התאמת קורות החיים" : "CV tailoring steps"}>{steps.map((st, i) => <li key={st.label} data-state={st.state}><span className="flow-steps-dot" aria-hidden="true">{st.state === "done" ? "✓" : i + 1}</span><span className="flow-steps-copy"><strong>{st.label}</strong><small>{st.hint}</small></span>{st.action && st.state === "now" && <button type="button" className="flow-steps-cta" onClick={st.action}>{st.cta}</button>}</li>)}</ol>; })()}
          {expandedTools.cv && (
          <div className="mt-6 grid gap-5 xl:grid-cols-[0.8fr_1.2fr]">
            <div className="space-y-3">
              <div className="flex items-center justify-between text-sm"><span className="text-slate-400">{language === "he" ? "גרסאות שמורות" : "Saved versions"}</span><span className="rounded-full bg-emerald-400/10 px-2.5 py-1 text-xs text-emerald-300">{resumes.length}/6</span></div>
              {resumes.length === 0 ? <div className="rounded-2xl border border-dashed border-emerald-400/20 bg-emerald-400/5 p-8 text-center"><FileText className="mx-auto h-9 w-9 text-emerald-300" /><p className="mt-3 font-medium">{language === "he" ? "העלאת קורות החיים הראשונים" : "Upload your first CV"}</p><p className="mt-2 text-sm leading-6 text-slate-400">{language === "he" ? "ניתן לקרוא PDF עם טקסט, DOCX וקובצי טקסט במכשיר. מקבצים סרוקים יש להדביק טקסט." : "Text-based PDF, DOCX, and text files can be read on this device. For scanned files, paste the text."}</p></div> : resumes.map((resume) => <div className={`content-card flex w-full items-center gap-3 text-left ${selectedResumeId === resume.id ? "border-emerald-400/35 bg-emerald-400/5" : ""}`} key={resume.id}><button className="flex min-w-0 flex-1 items-center gap-3 text-left" onClick={() => selectResume(resume)} type="button"><div className="rounded-xl bg-emerald-400/10 p-2.5 text-emerald-300"><FileCheck2 className="h-5 w-5" /></div><div className="min-w-0 flex-1"><p className="truncate text-sm font-semibold text-slate-100">{resume.name}</p><p className="mt-1 text-xs text-slate-500"><bdi>{formatFileSize(resume.size)}</bdi> · {language === "he" ? (resume.extractedText ? "מוכן לבדיקה" : "נדרש טקסט לעריכה") : (resume.extractedText ? "Review ready" : "Needs editable text")}</p></div></button><button aria-label={language === "he" ? "הסרת קורות החיים" : "Remove CV"} className="icon-button h-8 w-8" onClick={() => removeResume(resume)} type="button"><X className="h-4 w-4" /></button></div>)}
            </div>
            <div className="cv-review-surface rounded-2xl border border-white/10 bg-slate-950/55 p-5">
              <div className="flex items-center gap-3"><div className="rounded-xl bg-teal-700/10 p-2.5 text-teal-700"><WandSparkles className="h-5 w-5" /></div><div><h3 className="font-semibold">{language === "he" ? "בדיקה מקצועית של קורות החיים" : "Professional CV review"}</h3><p className="text-xs text-slate-500">{language === "he" ? "בדיקת פיילוט פרטית, מבוססת כללים, במכשיר הזה" : "Private, rules-based pilot review on this device"}</p></div></div>
              <div className="mt-5 rounded-2xl border border-emerald-400/20 bg-emerald-400/5 p-4" role="status">
                {!resumeProcessing && !resumeText.trim() && selectedResumeReadState && <p className="text-sm">{selectedResumeReadState === "too-large" ? (language === "he" ? "הקובץ גדול מ־10MB. העלו קובץ קטן יותר או הדביקו טקסט." : "This file exceeds 10 MB. Upload a smaller file or paste text.") : selectedResumeReadState === "unsupported" ? (language === "he" ? "פורמט הקובץ אינו נתמך. הדביקו את התוכן כטקסט." : "This file format is unsupported. Paste its text instead.") : selectedResumeReadState === "error" ? (language === "he" ? "קריאת הקובץ נכשלה. אפשר לנסות קובץ אחר או להדביק טקסט." : "The file couldn’t be read. Try another file or paste text.") : (language === "he" ? "לא נמצא טקסט קריא; ייתכן שזהו קובץ סרוק." : "No readable text was found; this may be a scanned file.")}</p>}
                <p className="text-sm font-semibold">{resumeProcessing ? (language === "he" ? "קוראים את הקובץ…" : "Reading your file…") : resumeText.trim() ? (language === "he" ? "הטקסט מוכן לבדיקה" : "Your text is ready for review") : selectedResumeId ? (language === "he" ? "לא חולץ טקסט מהקובץ שנבחר" : "No text could be extracted from the selected file") : (language === "he" ? "העלו קובץ או הדביקו טקסט כדי להתחיל" : "Upload a file or paste text to begin")}</p>
                <p className="mt-1 text-xs leading-5 text-slate-400">{language === "he" ? "ניתן לקרוא PDF עם טקסט, DOCX וקובצי טקסט. PDF סרוק, תמונות וקובצי Word ישנים מצריכים הדבקת טקסט. הקובץ המקורי נשאר במכשיר." : "Text-based PDF, DOCX, and text files are supported. Scanned PDFs, images, and older Word files need pasted text. The original file stays on your device."}</p>
              </div>
              <details className="mt-4" open><summary className="cursor-pointer text-sm font-medium text-slate-400 hover:text-slate-200">{language === "he" ? "הדבקת טקסט או עריכת הטקסט שחולץ" : "Paste text or edit extracted text"}</summary><Field label={language === "he" ? "טקסט קורות החיים לבדיקה" : "CV text for review"}><textarea className="form-control mt-1 min-h-44 resize-y" onChange={(event) => setResumeText(event.target.value)} placeholder={language === "he" ? "הדביקו את טקסט קורות החיים כאן" : "Paste CV text here if the file is scanned or could not be read."} value={resumeText} /></Field></details><button className="secondary-button mt-2" type="button" disabled={!resumeText.trim() || !hydrated || resumeProcessing} onClick={savePastedResume}>{language === "he" ? "שמירת גרסת קורות חיים" : "Save CV version"}</button>
              <div className="mt-4 grid gap-3 sm:grid-cols-2">{reviewResumeText(resumeText, language).map((item, index) => <div className="insight-box" key={item}><p className="text-xs font-semibold text-cyan-300">{language === "he" ? `נקודת בדיקה ${index + 1}` : `Review point ${index + 1}`}</p><p className="mt-2 text-sm leading-6 text-slate-300">{item}</p></div>)}</div>
              <div className="mt-5 flex flex-wrap items-center gap-3"><button className="primary-button bg-teal-700 hover:bg-teal-700" disabled={!rewriteReady} onClick={createRewriteDraft} type="button"><WandSparkles className="h-4 w-4" /> {language === "he" ? "יצירת טיוטה נקייה" : "Create clean draft"}</button><span className="text-xs leading-5 text-slate-500">{language === "he" ? "עריכת ריווח בלבד, ללא שינוי עובדות או שכתוב באמצעות AI." : "Spacing cleanup only; no factual changes or AI rewriting."}</span></div>
              {rewriteStorageError && <p className="mt-3 text-sm" role="alert">{language === "he" ? "לא ניתן לקרוא או לשמור את הטיוטה במכשיר. הטיוטה השמורה לא הוחלפה. בדקו את האחסון ורעננו לפני ניסיון נוסף." : "The draft could not be read or saved on this device. The saved draft was not replaced. Check storage and reload before retrying."}</p>}
              {rewriteState.previous !== null && <details className="mt-4 rounded-2xl border border-teal-700/20 p-4" data-cv-draft-recovery><summary className="cursor-pointer font-medium">{language === "he" ? "עותק קודם ושחזור טיוטה" : "Previous copy and draft recovery"}</summary><p className="my-3 text-sm">{language === "he" ? "עותק קודם אחד נשמר במכשיר, גם לאחר רענון. שחזור מחליף את הטיוטה הנוכחית ושומר אותה כעותק הקודם." : "One previous copy is saved on this device, including after refresh. Restoring replaces the current draft and keeps it as the previous copy."}</p><Field label={language === "he" ? "תצוגת העותק הקודם" : "Previous draft preview"}><textarea className="form-control min-h-32" readOnly value={rewriteState.previous} /></Field><button className="secondary-button mt-3" disabled={!rewriteReady} onClick={restoreRewriteDraft} type="button">{language === "he" ? "שחזור הטיוטה הקודמת" : "Restore previous draft"}</button></details>}
              {rewriteDraft && <div className="mt-5"><Field label={language === "he" ? "טיוטה נקייה להעתקה" : "Clean draft to copy"}><textarea className="form-control min-h-64 resize-y" onChange={(event) => { saveRewriteState({ ...rewriteState, current: event.target.value }); }} value={rewriteDraft} /></Field><button className="secondary-button mt-3" onClick={() => { void navigator.clipboard.writeText(rewriteDraft); setNotice(language === "he" ? "הטיוטה הועתקה." : "Draft copied."); }} type="button">📋 {language === "he" ? "העתקת טיוטה" : "Copy draft"}</button></div>}
            </div>
          </div>
          )}
        </section>

        <section className={`calm-view panel interview-prep-panel ${activeView !== "tools" || !expandedTools.interview ? "calm-view-hidden" : ""}`} id="interview-prep">
          <div className="section-heading tool-card-heading">
            <div className="tool-card-copy"><p className="eyebrow flex items-center gap-2 text-amber-300"><Target className="h-4 w-4" />{language === "he" ? "הכנה ממוקדת־ראיות" : "Evidence-led preparation"}</p><h2 className="section-title">{language === "he" ? "הגיעו לראיון עם סיפורים שמוכיחים התאמה" : "Enter the interview with stories that prove your fit"}</h2><p className="mt-2 max-w-2xl text-sm leading-6 text-slate-400">{language === "he" ? "Carvio מחבר בין דרישות המשרה, ראיות אמיתיות ופערים שכדאי להסביר—ללא המצאת ניסיון." : "Carvio connects role requirements, real proof points, and gaps worth explaining—without inventing experience."}</p></div>
            <figure className="tool-card-illustration"><Image alt={language === "he" ? "איור של הכנה לראיון מקצועי" : "Illustration of professional interview preparation"} fill sizes="(max-width: 767px) 92px, 176px" src="/carvio-interview-preparation-v1.jpg" /></figure>
            <div className="tool-card-actions"><button aria-expanded={expandedTools.interview} className="secondary-button" onClick={() => setExpandedTools((current) => ({ ...current, interview: !current.interview, cv: false, offer: false, studio: false, social: false }))} type="button">{expandedTools.interview ? (language === "he" ? "סגירת ההכנה" : "Close preparation") : (language === "he" ? "פתיחת הכנת ראיון" : "Open interview preparation")}<ChevronDown className={`h-4 w-4 transition ${expandedTools.interview ? "rotate-180" : ""}`} /></button></div>
          </div>
          {expandedTools.interview && <div className="interview-prep-workspace"><div><h3>{language === "he" ? "מסמך ההכנה שלכם" : "Your preparation brief"}</h3><p>{language === "he" ? "ערכו את הסיפורים והשאלות עד שהם מדויקים, קצרים ואמיתיים." : "Edit the stories and questions until they are specific, concise, and true."}</p></div><InterviewRolePicker roles={applications.map((item) => ({ id: item.id, role: item.role, company: item.company, closed: isClosedApplicationStatus(item.status) }))} language={language} onOpen={(id) => { const application = applications.find((item) => item.id === id); if (application) openInterviewPreparation(application); }} onCreate={createPracticeRole} />{interviewPrepDraft ? <><textarea aria-label={language === "he" ? "מסמך הכנה לראיון" : "Interview preparation brief"} className="form-control" onChange={(event) => setInterviewPrepDraft(event.target.value)} value={interviewPrepDraft} /><div className="workspace-context-actions"><button className="secondary-button" onClick={() => { void navigator.clipboard.writeText(interviewPrepDraft); setNotice(language === "he" ? "מסמך ההכנה הועתק." : "Preparation brief copied."); }} type="button"><Copy className="h-4 w-4" />{language === "he" ? "העתקה" : "Copy brief"}</button></div></> : <div className="interview-prep-empty"><Target className="h-7 w-7" /><strong>{language === "he" ? "בחרו משרה כדי להתחיל" : "Choose a role to start"}</strong><p>{language === "he" ? "ההכנה נבנית אוטומטית ממה ששמרתם: משרה, דרישות וקורות חיים." : "Your brief is built automatically from what you saved: role, requirements and CV."}</p></div>}</div>}
        </section>

        <section hidden={!OFFER_REVIEW_ENABLED} className={`calm-view panel interview-prep-panel offer-decision-panel ${!OFFER_REVIEW_ENABLED || activeView !== "tools" || !expandedTools.offer ? "calm-view-hidden" : ""}`} id="offer-decision">
          <div className="section-heading tool-card-heading">
            <div className="tool-card-copy"><p className="eyebrow flex items-center gap-2 text-emerald-300"><Scale className="h-4 w-4" />{language === "he" ? "החלטה מבוססת־מידע" : "Grounded offer decision"}</p><h2 className="section-title">{language === "he" ? "הבינו את ההצעה לפני שאתם משיבים" : "Understand the offer before you respond"}</h2><p className="mt-2 max-w-2xl text-sm leading-6 text-slate-400">{language === "he" ? "Carvio מרכז את מה שכבר נשמר, מציף פרטים חסרים ומכין שאלות לשיחה—בלי להמציא תנאים." : "Carvio brings together what you saved, surfaces missing terms, and prepares questions for the conversation—without inventing details."}</p></div>
            <div className="offer-decision-visual" aria-hidden="true"><Scale className="h-8 w-8" /><span>{language === "he" ? "בהירות לפני החלטה" : "Clarity before commitment"}</span></div>
            <div className="tool-card-actions"><button aria-expanded={expandedTools.offer} className="secondary-button" onClick={() => setExpandedTools((current) => ({ ...current, offer: !current.offer, interview: false, cv: false, studio: false, social: false }))} type="button">{expandedTools.offer ? (language === "he" ? "סגירת המסמך" : "Close decision brief") : (language === "he" ? "פתיחת מסמך החלטה" : "Open decision brief")}<ChevronDown className={`h-4 w-4 transition ${expandedTools.offer ? "rotate-180" : ""}`} /></button></div>
          </div>
          <Field label={language === "he" ? "בחירת הצעה לבדיקה" : "Choose an offer to review"}><select className="form-control" value={offerDecisionApplicationId} onChange={(event) => { const application = applications.find((item) => item.id === event.target.value); if (application) openOfferDecision(application); }}><option value="">{language === "he" ? "בחרו הצעה…" : "Choose an offer…"}</option>{applications.filter((item) => item.status === "Offer").map((item) => <option key={item.id} value={item.id}>{item.role} · {item.company}</option>)}</select></Field>{!applications.some((item) => item.status === "Offer") && <button className="secondary-button" onClick={() => switchView("applications")} type="button">{language === "he" ? "למועמדויות ולעדכון שלב" : "Review applications and update a stage"}</button>}
          {expandedTools.offer && <div className="interview-prep-workspace offer-decision-workspace"><div><h3>{language === "he" ? "מסמך ההחלטה שלכם" : "Your offer decision brief"}</h3><p>{language === "he" ? "השלימו את החסר, כתבו מה חשוב לכם ואמתו כל תנאי מול ההצעה הרשמית." : "Fill the gaps, capture what matters to you, and verify every term against the official offer."}</p></div>{offerDecisionApplicationId ? <><textarea aria-label={language === "he" ? "מסמך החלטה על הצעה" : "Offer decision brief"} className="form-control" onChange={(event) => { const value = event.target.value; setOfferDecisionDraft(value); setApplications((items) => items.map((item) => item.id === offerDecisionApplicationId ? { ...item, offerDetails: { ...item.offerDetails, decisionBrief: value, decisionBriefUpdatedAt: new Date().toISOString() } } : item)); }} value={offerDecisionDraft} /><p role="status">{language === "he" ? "העריכה נשמרת אוטומטית בתוך המשרה שנבחרה." : "Edits are saved automatically inside the selected role."}</p><div className="workspace-context-actions"><button className="secondary-button" onClick={() => { void navigator.clipboard.writeText(offerDecisionDraft); setNotice(language === "he" ? "מסמך ההחלטה הועתק." : "Offer decision brief copied."); }} type="button"><Copy className="h-4 w-4" />{language === "he" ? "העתקה" : "Copy brief"}</button></div></> : <div className="interview-prep-empty"><Scale className="h-7 w-7" /><strong>{language === "he" ? "פתחו הצעה כדי להתחיל" : "Open an offer to begin"}</strong><p>{language === "he" ? "מתוך סביבת מועמדות בשלב הצעה, בחרו ‘בדיקת ההצעה’." : "From an application at Offer stage, choose ‘Review offer’."}</p></div>}</div>}
        </section>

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
          {searchTasks.length > 0 && <section className="mt-5 space-y-3" aria-label={language === "he" ? "משימות החיפוש" : "Search tasks"}><h3>{language === "he" ? "משימות החיפוש שלכם" : "Your search tasks"}</h3>{searchTasks.map((task) => <article className="content-card" key={task.id} id={`search-task-${task.id}`} tabIndex={-1}><strong>{task.role} · {task.location}</strong><p>{task.action}</p><small>{task.due ? formatDate(language, task.due, true) : (language === "he" ? "ללא מועד" : "No date")}</small><button className="secondary-button" onClick={() => {
    const next=searchTasks.map(item=>item.id===task.id?{...item,completed:!item.completed}:item);
    if(recommendedTarget.current===task.id&&!task.completed){try{workspaceStorage().setItem(SEARCH_TASKS_KEY,JSON.stringify(next));phase2Observe('recommended_action_completed');recommendedTarget.current=null;}catch{/* No completion event on a failed write. */}}
    setSearchTasks(next);
  }} type="button">{task.completed ? (language === "he" ? "בוצע · פתיחה מחדש" : "Done · reopen") : (language === "he" ? "סימון כבוצע" : "Mark done")}</button></article>)}</section>}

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
            <Field label={language === "he" ? "מדינה" : "Country"}><select className="form-control" onChange={(event) => updateSearchProfile({ country: event.target.value, location: "" })} value={searchProfile.country}><option value="" disabled>{language === "he" ? "בחרו מדינה" : "Choose a country"}</option>{searchProfile.country === "Other" && <option value="Other" disabled>{language === "he" ? "בחרו מדינה נתמכת — חיפוש גלובלי אינו זמין" : "Choose a supported country — global search is unavailable"}</option>}{countryOptions.filter((country) => country !== "Other").map((country) => <option key={country} value={country}>{countryLabel(country, language)}</option>)}</select></Field>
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

        <section className={`calm-view compact-feedback-card ${activeView !== "more" || insightPanel !== "feedback" ? "calm-view-hidden" : ""}`} id="pilot-feedback">
          <div><span aria-hidden="true">🧪</span><div><strong>{copy.pilotQuestion}</strong><p>{copy.pilotHelp}</p></div></div>
          <button className="primary-button" onClick={() => { setFeedbackError(""); setShowFeedbackModal(true); }} type="button"><MessageCircleMore className="h-4 w-4" /> {copy.shareFeedback}</button>
        </section>
      </div>

      {renderMobileNavigation(false)}

      {notice && <div aria-atomic="true" aria-live="polite" className="toast" role="status"><CheckCircle2 className="h-5 w-5 shrink-0 text-emerald-300" /><span>{notice}</span>{offerClosureUndo && <button className="toast-undo" onClick={undoOfferClosure} type="button">{language === "he" ? "ביטול" : "Undo"}</button>}<button aria-label={language === "he" ? "סגירת ההודעה" : "Dismiss notification"} className="ml-1 rounded-full p-1 text-slate-400 transition hover:bg-white/10 hover:text-white" onClick={() => { setNotice(""); setOfferClosureUndo(null); }} type="button"><X className="h-4 w-4" /></button></div>}

      <button aria-label={language === "he" ? "חזרה לראש העמוד ולהגדרות" : "Back to top and settings"} className={`back-to-top ${showBackToTop ? "back-to-top-visible" : ""}`} onClick={() => document.getElementById("dashboard")?.scrollIntoView({ behavior: window.matchMedia("(prefers-reduced-motion: reduce)").matches ? "auto" : "smooth", block: "start" })} tabIndex={showBackToTop ? 0 : -1} type="button"><ArrowUp className="h-5 w-5" /><span>{language === "he" ? "למעלה" : "Top"}</span></button>

      {showTrustCenter && (
        <Modal title={language === "he" ? "גיבוי ופרטיות" : "Backup and privacy"} description={demoMode ? (language === "he" ? "זהו גיבוי של נתוני הדמו בלבד, בנפרד מהסביבה האישית." : "This backs up demo data only, separate from your personal workspace.") : (language === "he" ? "הורידו עותק של המידע שלכם או שחזרו קובץ גיבוי קודם." : "Download a copy of your data or restore a previous backup file.")} closeLabel={language === "he" ? "סגירת החלון" : "Close modal"} onClose={() => setShowTrustCenter(false)}>
          <div className="space-y-4">
            <div className="trust-status"><ShieldCheck className="h-7 w-7 shrink-0 text-emerald-300" /><div><p className="font-semibold">{language === "he" ? "המידע נשמר קודם במכשיר הזה" : "Your data is saved on this device first"}</p><p className="mt-1 text-sm leading-6 text-slate-400">{language === "he" ? "לאחר התחברות, המידע מסתנכרן עם אותו חשבון בין מכשירים, באופן אוטומטי. בדקו שחיווי הענן מציג שהמידע סונכרן. הסנכרון עשוי לכלול תוכן ששמרתם בקורות החיים." : "After sign-in, your workspace syncs across devices using the same account automatically. Check that the cloud indicator confirms it is synced. Sync may include saved CV text."}</p></div></div>
            <div className="grid gap-3 sm:grid-cols-2"><button className="secondary-button min-h-14" onClick={exportCarvioData} type="button"><Download className="h-5 w-5" />{language === "he" ? "הורדת קובץ גיבוי" : "Download backup file"}</button><label className="secondary-button min-h-14"><UploadCloud className="h-5 w-5" />{language === "he" ? "שחזור מקובץ גיבוי" : "Restore from backup file"}<input accept="application/json,.json" className="sr-only" onChange={(event) => { void importCarvioData(event); }} type="file" /></label></div>
            <div className="rounded-2xl border border-amber-400/15 bg-amber-400/5 p-4 text-sm leading-6 text-slate-400">{language === "he" ? "קובץ הגיבוי עשוי לכלול קורות חיים ומידע אישי. שמרו אותו במקום בטוח. ניקוי נתוני הדפדפן עלול למחוק מידע מקומי; שחזור מקובץ מחליף את המשרות ואנשי הקשר בסביבה הנוכחית." : "Backups may contain CV text and personal information. Keep them safe. Clearing browser data can remove local information; restoring a file replaces applications and contacts in this workspace."}</div>
            <div className="border-t border-white/10 pt-4"><button className="text-button text-rose-300 hover:text-rose-200" onClick={() => setShowDeleteLocalConfirm(true)} type="button"><Trash2 className="h-4 w-4" />{language === "he" ? "מחיקת נתוני חיפוש העבודה מהמכשיר הזה" : "Delete job-search data from this device"}</button></div>
          </div>
        </Modal>
      )}

      {showQuickAdd && (
        <Modal title={language === "he" ? "מה תרצו להוסיף? ✨" : "What would you like to add? ✨"} description={language === "he" ? "בחרו פעולה מהירה אחת. תמיד אפשר להשלים פרטים בהמשך." : "Choose one quick action. You can add more details later."} closeLabel={language === "he" ? "סגירת החלון" : "Close modal"} onClose={() => setShowQuickAdd(false)}>
          <div className="grid gap-3 sm:grid-cols-2">
            <button className="quick-add-card" onClick={() => { setShowQuickAdd(false); openQuickAdd(); }} type="button"><span>💼</span><strong>{language === "he" ? "מועמדות" : "Application"}</strong><small>{language === "he" ? "תיעוד הזדמנות חדשה" : "Track a new opportunity"}</small></button>
            <button className="quick-add-card" onClick={() => { setShowQuickAdd(false); openNewContact(); }} type="button"><span>🤝</span><strong>{language === "he" ? "איש קשר" : "Contact"}</strong><small>{language === "he" ? "שמירת קשר מקצועי חשוב" : "Save a warm connection"}</small></button>
            <button className="quick-add-card" onClick={() => { setShowQuickAdd(false); setEditingApplicationId(null); setApplicationDraft({ ...emptyApplication, status: "Interview", eventType: "Interview", nextStep: "Prepare for interview" }); setShowApplicationDetails(true); setShowApplicationModal(true); }} type="button"><span>📅</span><strong>{language === "he" ? "ראיון" : "Interview"}</strong><small>{language === "he" ? "הוספה והכנה רגועה" : "Add it and prepare calmly"}</small></button>
            <button className="quick-add-card" onClick={() => { setShowQuickAdd(false); setEditingApplicationId(null); setApplicationDraft({ ...emptyApplication, status: "Applied", nextStep: language === "he" ? "שליחת הודעת מעקב" : "Send a follow-up" }); setShowApplicationDetails(false); setShowApplicationModal(true); }} type="button"><span>✉️</span><strong>{language === "he" ? "פעולת המשך" : "Follow-up"}</strong><small>{language === "he" ? "תיעוד הצעד הבא" : "Capture the next move"}</small></button>
          </div>
        </Modal>
      )}
      {showStaleReview && <Modal title={language === "he" ? "סקירה מהירה של תהליכים ישנים" : "Quick review of old processes"} description={language === "he" ? "בחרו החלטה אחת לכל תהליך. שום פריט לא נמחק." : "Choose one decision for each process. Nothing is deleted."} closeLabel={language === "he" ? "סגירת הסקירה" : "Close review"} onClose={() => setShowStaleReview(false)} wide>
        <div className="stale-review-list">
          {staleApplications.length ? staleApplications.map(({ application, age }) => <article className="stale-review-item" key={application.id}>
            <div><span>{language === "he" ? `${age} ימים ללא פעילות` : `${age} days without activity`}</span><strong>{application.role} · {application.company}</strong><p>{application.nextStep || (language === "he" ? "לא הוגדרה פעולה הבאה" : "No next action is defined")}</p></div>
            <div className="stale-review-actions"><button onClick={() => resolveStaleApplication(application, "active")} type="button"><CheckCircle2 className="h-4 w-4" />{language === "he" ? "עדיין פעיל" : "Still active"}</button><button onClick={() => resolveStaleApplication(application, "later")} type="button"><Clock3 className="h-4 w-4" />{language === "he" ? "להזכיר בעוד שבוע" : "Remind in a week"}</button><button onClick={() => resolveStaleApplication(application, "withdrawn")} type="button">{language === "he" ? "סגירה כ־Withdrawn" : "Close as Withdrawn"}</button></div>
          </article>) : <div className="dashboard-v2-empty"><CheckCircle2 className="h-5 w-5" /><span><strong>{language === "he" ? "הסקירה הושלמה" : "Review complete"}</strong><small>{language === "he" ? "אין עוד תהליכים ישנים שמחכים להחלטה." : "No old processes are waiting for a decision."}</small></span></div>}
        </div>
      </Modal>}

      {nextActionLoop && nextActionLoopApplication && <Modal title={nextActionLoop.completedAction?(language === "he" ? "מה הצעד הבא?" : "What’s the next move?"):(language==='he'?'תזכורת למעקב':'Follow-up reminder')} description={`${nextActionLoopApplication.role} · ${nextActionLoopApplication.company}`} onClose={dismissCompletionLoop} closeLabel={language === "he" ? "סגירת בחירת הפעולה הבאה" : "Close next-action choice"}>
        <div className="completion-loop">
          {nextActionLoop.completedAction&&<div className="completion-loop-success"><CheckCircle2 className="h-5 w-5" /><span><strong>{language === "he" ? "הפעולה הושלמה" : "Action completed"}</strong><small>{nextActionLoop.completedAction}</small></span></div>}
          <fieldset><legend>{language === "he" ? "בחרו פעולה אחת" : "Choose one next move"}</legend><div className="completion-loop-options">{nextActionLoopOptions.map((option) => <button aria-pressed={nextActionLoop.nextAction === option} className={nextActionLoop.nextAction === option ? "is-selected" : ""} key={option} onClick={() => setNextActionLoop((current) => current ? { ...current, nextAction: option } : current)} type="button">{option}</button>)}</div></fieldset>
          <Field label={language === "he" ? "או כתבו פעולה משלכם" : "Or write your own"}><input autoFocus className="form-control" onChange={(event) => setNextActionLoop((current) => current ? { ...current, nextAction: event.target.value } : current)} value={nextActionLoop.nextAction} /></Field>
          <Field label={language === "he" ? "מתי ממשיכים?" : "When will you continue?"}><input className="form-control" onChange={(event) => setNextActionLoop((current) => current ? { ...current, due: event.target.value } : current)} type="datetime-local" value={nextActionLoop.due} /></Field>
          <p>{language === "he" ? "הפעולה תופיע בסקירה כשתחזרו." : "This move will be waiting in Overview when you return."}</p>
          <div className="modal-actions"><button className="secondary-button" onClick={dismissCompletionLoop} type="button">{language === "he" ? "לא עכשיו" : "Not now"}</button><button className="primary-button" disabled={!nextActionLoop.nextAction.trim() || !nextActionLoop.due} onClick={saveCompletionLoopAction} type="button"><CalendarPlus className="h-4 w-4" />{language === "he" ? "קביעת הפעולה הבאה" : "Schedule next move"}</button></div>
        </div>
      </Modal>}

      {pendingFollowUp && <Modal title={language === "he" ? "להחליף את הפעולה המתוכננת?" : "Replace the planned action?"} description={pendingFollowUp.label} onClose={() => setPendingFollowUp(null)} closeLabel={language === "he" ? "ביטול ההחלפה" : "Cancel replacement"}>
        <div className="space-y-4">
          <div><strong>{language === "he" ? "הפעולה הקיימת" : "Existing action"}</strong><p>{pendingFollowUp.existing}</p><p>{pendingFollowUp.existingDue ? formatDate(language, pendingFollowUp.existingDue) : (language === "he" ? "ללא תאריך יעד" : "No due date")}</p></div>
          <div><strong>{language === "he" ? "התזכורת המוצעת" : "Proposed reminder"}</strong><p>{pendingFollowUp.action}</p><p>{formatDate(language, pendingFollowUp.due)}</p></div>
          <p>{language === "he" ? "רק הפעולה ותאריך היעד יוחלפו. ההודעה לא תסומן כנשלחה." : "Only the action and due date will change. The message will not be marked as sent."}</p>
          <div className="flex flex-wrap gap-3"><button autoFocus className="secondary-button" onClick={() => setPendingFollowUp(null)} type="button">{language === "he" ? "ביטול" : "Cancel"}</button><button className="primary-button" onClick={confirmMessageFollowUp} type="button">{language === "he" ? "החלפת התזכורת" : "Replace reminder"}</button></div>
        </div>
      </Modal>}
      {showGoalTarget && <Modal title={language === "he" ? "ההזדמנות הבאה שלי" : "My next opportunity"} onClose={() => setShowGoalTarget(false)} closeLabel={language === "he" ? "סגירה" : "Close"}>
        <Field label={language === "he" ? "תפקיד יעד" : "Target role"}><input className="form-control" value={userProfile.targetRole} onChange={(event) => setUserProfile((current) => ({ ...current, targetRole: event.target.value }))} /></Field>
        <Field label={language === "he" ? "תקציר מקצועי לשימוש בכלי הקריירה (רשות)" : "Professional summary for career tools (optional)"}><textarea className="form-control" value={userProfile.professionalSummary || ""} maxLength={500} onChange={event => setUserProfile(current => ({ ...current, professionalSummary: event.target.value }))} placeholder={language === "he" ? "ניסיון והישגים שאפשר להשתמש בהם בפניות מקצועיות" : "Real experience and achievements you can reuse in outreach"} /></Field>
        <Field label={language === "he" ? "מה חשוב לי ולא ארצה להתפשר עליו?" : "What are my non-negotiables?"}><textarea className="form-control" value={userProfile.nonNegotiables || ""} onChange={(event) => setUserProfile((current) => ({ ...current, nonNegotiables: event.target.value }))} /></Field>
        <p>{language === "he" ? "היעדים נשמרים בפרופיל. בחירתם אינה משנה מסנני חיפוש או משרות קיימות." : "Saved to your profile; this does not change search filters or existing jobs."}</p>
        <button type="button" className="primary-button" onClick={() => setShowGoalTarget(false)}>{language === "he" ? "סיום ושמירה" : "Done and saved"}</button>
      </Modal>}
      {showSmartCapture && (
        <Modal title={smartCaptureStep === "success" ? (language === "he" ? "המשרה נשמרה" : "Job saved") : smartCaptureStep === "quick" ? (language === "he" ? "ניהול מועמדויות" : "Manage applications") : (language === "he" ? "שמירת משרה ב־CARVIO" : "Save a job to CARVIO")} description={smartCaptureStep === "quick" ? (language === "he" ? "תפקיד וחברה מספיקים. את השאר אפשר להשלים אחר כך." : "Role and company are enough. You can fill in the rest later.") : smartCaptureStep === "link" ? (language === "he" ? "הדביקו קישור למשרה. בשלב הבא תבדקו את הפרטים לפני השמירה." : "Paste a job link. You will review the details before saving.") : smartCaptureStep === "review" ? (language === "he" ? "בדקו רק את הפרטים החשובים. אפשר להשלים את השאר בהמשך." : "Review only the essentials. You can complete everything else later.") : (language === "he" ? "ההזדמנות נוספה ל־CARVIO." : "The opportunity is now in CARVIO.")} closeLabel={language === "he" ? "סגירת החלון" : "Close modal"} onClose={resetSmartCapture}>
          <div className="smart-capture">
            {smartCaptureStep !== "quick" && <ol hidden={smartCaptureStep === "success"} aria-label={language === "he" ? "שלבי שמירת המשרה" : "Job save steps"} className="smart-capture-steps"><li aria-current={smartCaptureStep === "link" ? "step" : undefined}><span>1</span>{language === "he" ? "קישור" : "Link"}</li><li aria-current={smartCaptureStep === "review" ? "step" : undefined}><span>2</span>{language === "he" ? "בדיקה" : "Review"}</li><li aria-current={smartCaptureStep === "success" ? "step" : undefined}><span>3</span>{language === "he" ? "שמירה" : "Save"}</li></ol>}
            {smartCaptureStep === "quick" ? <>
              <JobTrackFields language={language} idPrefix="quick-add" value={{ role: applicationDraft.role, company: applicationDraft.company, status: applicationDraft.status === "Applied" ? "Applied" : "Considering" }} onChange={updateQuickAdd} error={smartCaptureError} />
              <div className="job-track-actions"><button className="primary-button job-track-submit" onClick={() => saveQuickAdd()} type="button"><CheckCircle2 className="h-4 w-4" />{applicationDraft.status === "Applied" ? (language === "he" ? "שמירה וסימון כהוגשה" : "Save as applied") : (language === "he" ? "שמירה למעקב" : "Save to tracking")}</button></div>
            </> : smartCaptureStep === "link" ? <>
              <div className="smart-capture-icon"><WandSparkles className="h-7 w-7" /></div>
              <Field label={language === "he" ? "קישור למשרה" : "Job URL"}><input data-modal-autofocus className="form-control" onChange={(event) => { setSmartCaptureUrl(event.target.value); setSmartCaptureError(""); }} onKeyDown={(event) => { if (event.key === "Enter") smartCaptureApplication(); }} placeholder="https://www.linkedin.com/jobs/view/…" type="url" value={smartCaptureUrl} /></Field>
              <button type="button" className="secondary-button w-full" onClick={async () => { try { const value = await navigator.clipboard.readText(); if (!/^https?:\/\//i.test(value.trim())) { setSmartCaptureError(language === "he" ? "בלוח ההעתקה לא נמצא קישור למשרה." : "No job URL found on your clipboard."); return; } setSmartCaptureUrl(value.trim()); setSmartCaptureError(""); } catch { setSmartCaptureError(language === "he" ? "לא ניתן לקרוא מהלוח. הדביקו את הקישור בשדה למעלה." : "Clipboard access unavailable. Paste the link above."); } }} >{language === "he" ? "הדבקת קישור מהלוח" : "Paste link from clipboard"}</button>
              <p className="text-xs text-slate-400">{language === "he" ? "בחלק מאתרי המשרות CARVIO יכול לזהות תפקיד ומיקום באופן אוטומטי. אם המידע אינו זמין, משלימים רק את החסר." : "CARVIO can detect role and location from some job boards. Fill only what cannot be verified."}</p>
              <details className="smart-capture-optional"><summary>{language === "he" ? "הוספת תיאור המשרה (אופציונלי)" : "Add the job description (optional)"}</summary><Field label={language === "he" ? "תיאור המשרה" : "Job description"}><textarea className="form-control smart-capture-description" onChange={(event) => setSmartCaptureText(event.target.value)} placeholder={language === "he" ? "אפשר להדביק את תוכן המודעה כדי לשמור צילום מצב ולזהות דרישות." : "Paste the listing to keep a snapshot and detect requirements."} value={smartCaptureText} /></Field></details>
              {smartCaptureText.trim() && <div className="smart-capture-detection"><span>{extractJobRequirements(smartCaptureText).length ? (language === "he" ? `${extractJobRequirements(smartCaptureText).length} דרישות זוהו מקומית. בדקו אותן לפני השמירה.` : `${extractJobRequirements(smartCaptureText).length} requirements detected locally. Review before saving.`) : (language === "he" ? "אין מספיק מידע לזיהוי דרישות ברורות. אפשר להדביק את סעיף הדרישות או להוסיף אותן ידנית." : "Not enough information to identify clear requirements. Paste the requirements section or add them manually.")}</span></div>}
              {smartCaptureError && <p id="capture-error" role="alert" className="form-error">{smartCaptureError}</p>}
              <p>{language === "he" ? "הקישור נשמר כמקור. CARVIO לא ימציא פרטים שלא נמצאו." : "The link stays as the source. CARVIO will not invent missing details."}</p>
              <button className="primary-button w-full" onClick={() => smartCaptureApplication()} type="button"><ArrowRight className="h-4 w-4" />{language === "he" ? "בדיקת הפרטים" : "Review details"}</button>
            </> : smartCaptureStep === "review" ? <>
              <div className="smart-capture-review-heading"><CheckCircle2 className="h-5 w-5" /><div><strong>{language === "he" ? "הקישור נקלט" : "Link captured"}</strong><small>{localizedSearchFilter(applicationDraft.source, language)} · {language === "he" ? "בדקו ותקנו לפי הצורך" : "Review and correct as needed"}</small></div></div>
              {activeView === "search" && !searchDraftChanged && submittedSearch?.role && <p className="text-sm text-slate-500">{language === "he" ? "בדקו את הפרטים המוצעים מול המודעה. כאשר הפרטים זמינים במקור, נציג אותם במקום פרטי החיפוש." : "Check suggested details against the listing. When the source provides details, they replace the search suggestions."}</p>}
              <div className="smart-capture-review-grid">
                <Field label={language === "he" ? "מקור (ניתן לתיקון)" : "Source (editable)"}><input list="capture-source-options" className="form-control" value={language === "he" && ["Company careers", "Company careers page"].includes(applicationDraft.source) ? localizedSearchFilter(applicationDraft.source, language) : applicationDraft.source} onChange={(event) => { const value = event.target.value; setApplicationDraft((current) => ({ ...current, source: language === "he" && value === localizedSearchFilter("Company careers", language) ? (["Company careers", "Company careers page"].includes(current.source) ? current.source : "Company careers") : value })); }} /><datalist id="capture-source-options">{["LinkedIn", "Google", "Company careers", "Manual", "Referral", "Recruiter", "Other"].map(source => <option key={source} value={source} label={localizedSearchFilter(source, language)} />)}</datalist></Field>
                <Field label={language === "he" ? "תפקיד (חובה)" : "Role (required)"}><input autoFocus={!applicationDraft.role} id="capture-role" aria-invalid={Boolean(smartCaptureError) && !applicationDraft.role.trim()} aria-describedby={smartCaptureError ? "capture-error" : undefined} className="form-control" onChange={(event) => { captureEditedFields.current.add("role"); setApplicationDraft((current) => ({ ...current, role: event.target.value })); setSmartCaptureError(""); }} placeholder={language === "he" ? "למשל: מנהל/ת משאבי אנוש" : "Senior HR Business Partner"} value={applicationDraft.role} /></Field>
                <Field label={language === "he" ? "חברה (חובה)" : "Company (required)"}><input autoFocus={Boolean(applicationDraft.role)} id="capture-company" aria-invalid={Boolean(smartCaptureError) && !applicationDraft.company.trim()} aria-describedby={smartCaptureError ? "capture-error" : undefined} className="form-control" onChange={(event) => { captureEditedFields.current.add("company"); setApplicationDraft((current) => ({ ...current, company: event.target.value })); setSmartCaptureError(""); }} placeholder={language === "he" ? "שם החברה" : "Company name"} value={applicationDraft.company} /></Field>
                <Field label={language === "he" ? "מיקום (אופציונלי)" : "Location (optional)"}><input className="form-control" onChange={(event) => { captureEditedFields.current.add("location"); setApplicationDraft((current) => ({ ...current, location: event.target.value })); }} placeholder={language === "he" ? "עיר או אזור" : "City or area"} value={applicationDraft.location} /></Field>
                <Field label={language === "he" ? "שלב" : "Stage"}><select className="form-control" onChange={(event) => setApplicationDraft((current) => ({ ...current, status: event.target.value as ApplicationStatus }))} value={applicationDraft.status}>{["Considering", "Applied"].map((status) => <option key={status} value={status}>{statusLabel(status as ApplicationStatus)}</option>)}</select></Field>
                <Field label={applications.length === 0 ? (language === "he" ? "הפעולה הבאה (חובה)" : "Next action (required)") : (language === "he" ? "הפעולה הבאה (אופציונלי)" : "Next action (optional)")}><input className="form-control" onChange={(event) => setApplicationDraft((current) => ({ ...current, nextStep: event.target.value, captureNextStepEdited: true }))} value={applicationDraft.nextStep} /></Field>
                <Field label={applications.length === 0 ? (language === "he" ? "מתי ממשיכים? (חובה)" : "When will you continue? (required)") : (language === "he" ? "תאריך ושעת יעד (אופציונלי)" : "Due date and time (optional)")}><input className="form-control" type="datetime-local" onInput={(event) => { const nextStepDue = event.currentTarget.value; setApplicationDraft((current) => ({ ...current, nextStepDue })); }} value={applicationDraft.nextStepDue} /></Field>
              </div>
              {applicationDraft.jobDescription.trim() && <div className="rounded-xl border border-emerald-400/30 bg-emerald-500/10 p-3"><p className="text-sm font-semibold text-emerald-200">{language === "he" ? "תיאור המשרה יישמר עם המועמדות" : "Job description will be saved with this application"}</p><p className="mt-1 text-xs text-slate-300">{language === "he" ? "כך תוכלו לחזור לדרישות גם אם המודעה תוסר. התוכן מבוסס על הטקסט שהדבקתם." : "Revisit the requirements even if the listing disappears. Based on the text you pasted."}</p><details className="mt-2"><summary className="cursor-pointer text-sm text-white">{language === "he" ? "תצוגה מקדימה של התיאור" : "Preview description"}</summary><p className="mt-2 max-h-40 overflow-y-auto whitespace-pre-wrap text-xs text-slate-200">{applicationDraft.jobDescription}</p></details></div>}
              {!applicationDraft.jobDescription.trim() && <p className="text-xs text-amber-200">{language === "he" ? "לא נשמר תיאור משרה. אם תרצו לחזור לדרישות גם אחרי שהמודעה תוסר, חזרו לשלב הקודם והדביקו את תיאור המשרה." : "No job description saved. To retain requirements after the listing disappears, go back and paste the description."}</p>}
              {smartCaptureError && <p id="capture-error" role="alert" className="form-error">{smartCaptureError}</p>}
              <div className="smart-capture-review-actions"><button className="secondary-button" onClick={() => { setSmartCaptureStep("link"); setSmartCaptureError(""); }} type="button">{language === "he" ? "חזרה" : "Back"}</button><button className="secondary-button" onClick={openCapturedApplicationDetails} type="button">{language === "he" ? "פרטים נוספים" : "More details"}</button><button className="primary-button" onClick={() => saveSmartCapture()} type="button"><CheckCircle2 className="h-4 w-4" />{language === "he" ? "שמירת המשרה" : "Save job"}</button></div>
              <JobAvailabilityCheck url={applicationDraft.jobUrl} language={language} onVerifiedDetails={applyVerifiedCaptureDetails} />
            </> : <div className="smart-capture-success">{firstSaveInvite}<div className="smart-capture-success-icon"><CheckCircle2 className="h-9 w-9" /></div><div><strong>{applicationDraft.role}</strong><span>{applicationDraft.company}</span></div><p className="job-track-status-line" data-testid="capture-saved-status">{language === "he" ? "נוספה ללוח המעקב · מצב: " : "Added to your board · Status: "}<strong>{statusLabel(applicationDraft.status)}</strong></p><p>{applicationDraft.nextStep.trim() ? (language === "he" ? `הצעד הבא שלכם מוכן: ${applicationDraft.nextStep}` : `Your next move is ready: ${applicationDraft.nextStep}`) : (language === "he" ? "המשרה נשמרה. אפשר להגדיר פעולה הבאה כשתהיו מוכנים." : "Your job is saved. Set a next action when you are ready.")}{applicationDraft.nextStepDue && <small style={{ display: "block", marginTop: 4 }}><bdi dir={language === "he" ? "rtl" : "ltr"} style={{ whiteSpace: "nowrap" }}>{formatDate(language, applicationDraft.nextStepDue, true)}</bdi> · {language === "he" ? "כשתחזרו, הפעולה תחכה לכם בסקירה." : "When you return, this move will be waiting in Overview."}</small>}</p><div className="grid gap-3" data-testid="capture-career-tools">
<button className="primary-button" type="button" onClick={() => { resetSmartCapture(); openCvSupport(applicationDraft as Application, true); }}>{language === "he" ? "התאמת קורות חיים" : "Match CV"}</button>
<button className="secondary-button" type="button" onClick={() => { resetSmartCapture(); openOutreachForApplication(applicationDraft as Application); }}>{language === "he" ? "כתיבת פנייה" : "Write outreach"}</button>
<button className="secondary-button" type="button" onClick={() => { resetSmartCapture(); openInterviewPreparation(applicationDraft as Application, "workspace"); }}>{language === "he" ? "הכנה לראיון" : "Prepare for interview"}</button>
</div><button className="primary-button" onClick={openSavedCapture} type="button">{language === "he" ? "פתיחת המועמדות בלוח" : "Open it on my board"}<ArrowRight className="h-4 w-4" /></button><div className="smart-capture-share"><span>{language === "he" ? "מכירים מישהו שזה יעזור לו?" : "Know someone this could help?"}</span><button onClick={() => void shareCarvio("whatsapp")} type="button">WhatsApp</button><button onClick={() => void shareCarvio("copy")} type="button">{language === "he" ? "העתקת קישור" : "Copy link"}</button></div><button className="smart-capture-not-now" onClick={resetSmartCapture} type="button">{language === "he" ? "חזרה לסקירה" : "Back to overview"}</button></div>}
          </div>
        </Modal>
      )}

      {quickUpdateId && quickUpdateDraft && (
        <Modal title={language === "he" ? "עדכון מהיר" : "Quick update"} description={language === "he" ? "עדכנו רק את מה שהשתנה. כל שינוי נשמר מיד ומעדכן את לוח הבקרה והתובנות." : "Change only what moved. Every update saves immediately and refreshes the dashboard and Insights."} closeLabel={language === "he" ? "סגירת החלון" : "Close modal"} onClose={() => { setQuickUpdateId(null); setQuickUpdateDraft(null); }}>
          <div className="quick-update-panel">
            <figure className="workflow-illustration workflow-illustration-compact"><Image alt={language === "he" ? "איור של כרטיס תהליך ורמזור ברור" : "Illustration of a process card and clear traffic light"} fill sizes="150px" src="/carvio-quick-update-v1.jpg" /></figure>
            <div className="quick-update-fields">
              <Field label={language === "he" ? "שלב הגיוס" : "Hiring stage"}><select className="form-control" onChange={(event) => applyQuickUpdate({ status: event.target.value as ApplicationStatus })} value={quickUpdateDraft.status}>{applicationStatuses.filter((status) => status !== "Follow-up due" || quickUpdateDraft.status === status).map((status) => <option key={status} value={status}>{statusLabel(status)}</option>)}</select></Field>
              <TrafficLightPicker label={language === "he" ? "מצב השלב" : "Stage signal"} language={language} onChange={(trafficLight) => applyQuickUpdate({ trafficLight })} value={quickUpdateDraft.trafficLight} />
              <div className="grid gap-3 sm:grid-cols-[1fr_190px]"><Field label={language === "he" ? "הפעולה הבאה" : "Next action"}><input className="form-control" onChange={(event) => applyQuickUpdate({ nextStep: event.target.value })} value={quickUpdateDraft.nextStep} /></Field><Field label={language === "he" ? "תאריך ושעת יעד" : "Due date and time"}><input className="form-control" onChange={(event) => applyQuickUpdate({ nextStepDue: event.target.value })} type="datetime-local" value={quickUpdateDraft.nextStepDue} /></Field></div>
              <div className="quick-update-meeting"><div><CalendarPlus className="h-4 w-4" /><strong>{language === "he" ? "ראיון או פגישה" : "Interview or meeting"}</strong></div><div className="grid gap-3 sm:grid-cols-2"><Field label={language === "he" ? "סוג האירוע" : "Event type"}><input className="form-control" list="application-event-options" onChange={(event) => applyQuickUpdate({ eventType: event.target.value })} value={quickUpdateDraft.eventType} /></Field><Field label={language === "he" ? "תאריך ושעה" : "Date and time"}><input className="form-control" onChange={(event) => applyQuickUpdate({ eventDateTime: event.target.value })} type="datetime-local" value={quickUpdateDraft.eventDateTime} /></Field></div></div>
            </div>
            <div className="quick-update-actions"><button className="secondary-button" onClick={() => { const application = applications.find((item) => item.id === quickUpdateId); if (application) completeApplicationAction(application); setQuickUpdateDraft((current) => current ? { ...current, nextStep: "", nextStepDue: "" } : current); }} type="button"><CheckCircle2 className="h-4 w-4" />{language === "he" ? "סימון פעולת ההמשך כבוצעה" : "Mark follow-up complete"}</button><button className="primary-button" onClick={() => { setNotice(language === "he" ? "העדכון נשמר ומתבטא בכל Carvio." : "Update saved across Carvio."); setQuickUpdateId(null); setQuickUpdateDraft(null); }} type="button">{language === "he" ? "סיום" : "Done"}</button></div>
          </div>
        </Modal>
      )}

      {interviewPrepApplication && (
        <Modal title={language === "he" ? "מרכז הכנה לראיון" : "Interview preparation workspace"} description={`${interviewPrepApplication.role} · ${interviewPrepApplication.company}`} closeLabel={language === "he" ? "סגירת מרכז ההכנה" : "Close preparation workspace"} onClose={() => { setInterviewPrepApplicationId(null); if (interviewPrepFromWorkspace) setWorkspaceApplicationId(interviewPrepApplication.id); }} wide>
          <div className="interview-preparation-editor">
            <header><div><span>{language === "he" ? "הכנה ממוקדת ואמיתית" : "Focused, evidence-led preparation"}</span><h3>{interviewPrepApplication.eventType || (language === "he" ? "הראיון הבא" : "Your next interview")}</h3><p>{interviewPrepApplication.eventDateTime ? formatDate(language, interviewPrepApplication.eventDateTime, true) : (language === "he" ? "לא נקבע מועד — אפשר להתחיל להתכונן כבר עכשיו." : "No date is set—you can still start preparing now.")}</p></div><figure className="workflow-illustration workflow-illustration-compact"><Image alt={language === "he" ? "איור של הכנה רגועה לראיון" : "Illustration of calm interview preparation"} fill sizes="150px" src="/carvio-interview-preparation-v1.jpg" /></figure></header>
            {(() => {
              const he = language === "he";
              const cvForStatus = (interviewPrepApplication.linkedResumeId ? resumes.find(item => item.id === interviewPrepApplication.linkedResumeId)?.extractedText : "") || (resumes.find(item => item.id === selectedResumeId)?.extractedText || "") || (resumes.length === 1 ? resumes[0].extractedText : "") || resumeText || "";
              const r = interviewBriefReadiness(interviewPrepApplication, userProfile, cvForStatus);
              const pct = r.total ? Math.round((r.withSource / r.total) * 100) : 0;
              const items: [string, boolean][] = [[he ? "תפקיד וחברה" : "Role and company", r.hasRole], [he ? "דרישות המשרה" : "Job requirements", r.total > 0], [he ? "קורות חיים שמורים" : "Saved CV", r.hasCv], [he ? "תקציר מקצועי" : "Professional summary", r.hasSummary], [he ? "מועד הראיון" : "Interview date", r.hasDate]];
              const needs = [r.total - r.withOutcome > 0 ? (he ? `תוצאה מוכחת ב־${r.total - r.withOutcome} מתוך ${r.total} דרישות (מה השתנה בעקבות העבודה)` : `A stated result for ${r.total - r.withOutcome} of ${r.total} requirements (what changed because of your work)`) : "", !r.hasSummary ? (he ? "תקציר מקצועי להצגה עצמית" : "A professional summary for your introduction") : "", !r.hasDate ? (he ? "מועד הראיון (לא חובה)" : "Interview date (optional)") : "", he ? "מידע על החברה: לאמת מקורות לפני הראיון" : "Company facts: verify from sources before the interview"].filter(Boolean);
              return <section className="interview-status-panel" aria-label={he ? "מצב ההכנה" : "Preparation status"}>
                <div className="interview-status-head"><Sparkles className="h-4 w-4" /><strong>{he ? "מה כבר נמצא במידע השמור" : "What we found in your saved information"}</strong></div>
                <p className="interview-status-note">{he ? "טיוטות שנבנו ממה ששמור. מה שחסר מסומן, ואותו תשלימו." : "Drafts built from what you saved. Whatever is missing is marked, and only that is left for you."}</p>
                <ul className="interview-status-list">{items.map(([label, ok]) => <li data-ok={ok ? "true" : "false"} key={label}>{ok ? <CheckCircle2 className="h-4 w-4" aria-hidden="true" /> : <span className="interview-status-dash" aria-hidden="true">–</span>}<span>{label}</span><small>{ok ? (he ? "נמצא" : "Found") : (he ? "חסר" : "Missing")}</small></li>)}</ul>
                <h5>{he ? "מה עדיין חסר ממך" : "Still needed from you"}</h5>
                <ul className="interview-status-needs">{needs.map(n => <li key={n}>{n}</li>)}</ul>
              </section>;
            })()}
            <section className="workspace-evidence-map interview-quick-panel" aria-label={language === "he" ? "הכנה מהירה לראיון" : "Quick interview preparation"}>
              <h4>{language === "he" ? "ערכת הכנה אישית בלחיצה" : "Your personalized interview brief"}</h4>
              <p>{language === "he" ? "המשרה, הדרישות, הדוגמאות והתקציר המקצועי השמור נטענים אוטומטית. בחרו רק את סוג הראיון והשפה. הכלי מכין שאלות לתרגול ולא חוזה את שאלות המראיינים." : "Your saved role, requirements, examples and career summary are reused. Just choose the interview type and language. These are practice prompts, not predicted questions."}</p>
              <div className="grid gap-3 sm:grid-cols-2">
                <Field label={language === "he" ? "סוג הראיון" : "Interview type"}><select className="form-control" value={interviewPreparationDraft.quickKind || "General"} onChange={event => updateQuickInterviewChoice(interviewPrepApplication, { quickKind: event.target.value as InterviewKind })}>{interviewKinds.map(kind => <option key={kind} value={kind}>{language === "he" ? ({ General: "כללי", Recruiter: "משאבי אנוש / גיוס", "Hiring manager": "מנהל מגייס", Executive: "הנהלה בכירה", Professional: "מקצועי" } as Record<InterviewKind,string>)[kind] : kind}</option>)}</select></Field>
                <Field label={language === "he" ? "שפת הראיון" : "Interview language"}><select className="form-control" value={interviewPreparationDraft.quickLanguage || language} onChange={event => updateQuickInterviewChoice(interviewPrepApplication, { quickLanguage: event.target.value as Language })}><option value="he">עברית</option><option value="en">English</option></select></Field>
              </div>
              <button className="primary-button" type="button" onClick={() => { if (interviewPreparationDraft.quickBrief && interviewPreparationDraft.quickBrief !== interviewPreparationDraft.quickBriefAutoText && !window.confirm(language === "he" ? "להחליף את ערכת ההכנה הנוכחית? השדות האחרים יישמרו." : "Replace this brief? Your other preparation fields will be preserved.")) return; setInterviewPreparationDraft(current => ({ ...current, quickKind: current.quickKind || "General", quickLanguage: current.quickLanguage || language, quickBriefLanguage: current.quickLanguage || language, quickBriefAutoText: undefined, quickBrief: buildInterviewQuickBrief(interviewPrepApplication, userProfile, current.quickKind || "General", current.quickLanguage || language, (interviewPrepApplication.linkedResumeId ? resumes.find(item => item.id === interviewPrepApplication.linkedResumeId)?.extractedText : "") || (resumes.find(item => item.id === selectedResumeId)?.extractedText || "") || (resumes.length === 1 ? resumes[0].extractedText : "") || resumeText || "") })); }}><WandSparkles className="h-4 w-4" />{language === "he" ? "הכנת ערכת הראיון שלי" : "Create my interview brief"}</button>
              {interviewPreparationDraft.quickBrief !== undefined && <div className="interview-brief-result">
                <div className="interview-brief-toolbar"><div><strong>{language === "he" ? "ערכת ההכנה שלך" : "Your interview brief"}</strong><small>{language === "he" ? "מבוססת על המידע ששמרתם" : "Based on your saved information"}</small></div><button className="secondary-button" type="button" onClick={async () => { try { await navigator.clipboard.writeText(interviewPreparationDraft.quickBrief || ""); setNotice(language === "he" ? "ערכת ההכנה הועתקה." : "Interview brief copied."); } catch { setNotice(language === "he" ? "אפשר לסמן ולהעתיק את הטקסט ידנית." : "Select and copy the text manually."); } }}><Copy className="h-4 w-4" />{language === "he" ? "העתקה" : "Copy brief"}</button></div>
                <div className="interview-brief-cards" dir={(interviewPreparationDraft.quickBriefLanguage || interviewPreparationDraft.quickLanguage || language) === "he" ? "rtl" : "ltr"}>{interviewPreparationDraft.quickBrief.split(/\n\n+/).filter(Boolean).map((section,index) => { const [heading,...body] = section.split("\n"); if (index < 2) return <article className="interview-brief-card interview-brief-meta" key={index}><h5>{heading}</h5>{body.length > 0 && <p>{body.join("\n")}</p>}</article>; const Icon = [UserIcon, MessageSquareIcon, StarIcon, FileText, Target, CircleHelp, BuildingIcon][Math.min(index - 2, 6)]; return <details className="interview-brief-row" key={index} open={index === 2}><summary><span className="interview-brief-icon"><Icon className="h-4 w-4" aria-hidden="true" /></span><span>{heading}</span><ChevronDown className="interview-brief-chevron h-4 w-4" aria-hidden="true" /></summary><p>{body.join("\n")}</p></details>; })}</div>
                <details className="message-premium-disclosure interview-brief-edit"><summary>{language === "he" ? "עריכת ערכת ההכנה" : "Edit interview brief"}</summary><Field label={language === "he" ? "ערכת הכנה אישית לעריכה" : "Editable personal interview brief"}><textarea dir={(interviewPreparationDraft.quickBriefLanguage || interviewPreparationDraft.quickLanguage || language) === "he" ? "rtl" : "ltr"} rows={12} className="form-control resize-y" value={interviewPreparationDraft.quickBrief} onChange={event => setInterviewPreparationDraft(current => ({ ...current, quickBrief: event.target.value }))} /></Field></details>
                <p className="message-template-caption">{language === "he" ? "הערכה נשמרת עם המועמדות בעת שמירת ההכנה." : "Save preparation to keep this brief with your application."}</p>
              </div>}
            </section>
            <InterviewStudio application={interviewPrepApplication} kind={(interviewPreparationDraft.quickKind || "General") as InterviewKind} interviewLanguage={(interviewPreparationDraft.quickLanguage || language) as Language} uiLanguage={language} cvText={[(interviewPrepApplication.linkedResumeId ? resumes.find(item => item.id === interviewPrepApplication.linkedResumeId)?.extractedText : "") || (resumes.length === 1 ? resumes[0].extractedText : "") || resumeText || "", userProfile.professionalSummary || "", ...dnaEvidenceLines(userProfile as never)].filter(Boolean).join("\n")} summary={userProfile.professionalSummary || ""} />
            <section className="workspace-evidence-map" aria-label={language === "he" ? "הצעות הכנה לעריכה" : "Editable preparation suggestions"}>
              <h4>{language === "he" ? "הצעות הכנה מהדרישות והדוגמאות השמורות" : "Preparation suggestions from saved requirements and examples"}</h4>
              <p>{language === "he" ? "שאלות לתרגול, לא תחזית לשאלות החברה או הערכה של היכולות שלכם. דוגמה חסרה פירושה שלא נשמרה דוגמה מקושרת. הוסיפו הצעה לשדות למטה, ערכו ושמרו." : "Practice prompts, not predicted company questions or an assessment of your abilities. A missing example means no linked example is saved. Add a suggestion to the fields below, edit, and save."}</p>
              <div className="workspace-evidence-list">
                {interviewSuggestions(interviewPrepApplication, language).map((suggestion, index) => <article key={index}>
                  <div><strong>{suggestion.requirement}</strong><p className="whitespace-pre-wrap">{suggestion.question}</p><p className="whitespace-pre-wrap">{suggestion.context}</p>
                    <button className="secondary-button" type="button" aria-controls={`interview-preparation-${suggestion.field}`} onClick={() => addInterviewSuggestion(suggestion)}>{language === "he" ? "הוספה להכנה לעריכה" : "Add to preparation for editing"}</button>
                  </div>
                </article>)}
                {!interviewPrepApplication.requirementEvidence.length && <p>{language === "he" ? "שמרו דרישות במשרה כדי לקבל הצעות ממוקדות." : "Save role requirements to get focused suggestions."}</p>}
              </div>
            </section>
            <div className="interview-preparation-grid">
              <Field label={language === "he" ? "מחקר על החברה והתפקיד" : "Company and role research"}><textarea className="form-control" onChange={(event) => setInterviewPreparationDraft((current) => ({ ...current, companyResearch: event.target.value }))} placeholder={language === "he" ? "המוצר, השוק, הצוות, האתגר המרכזי ומה ידוע על המראיינים…" : "Product, market, team, core challenge, and what you know about the interviewers…"} value={interviewPreparationDraft.companyResearch} /></Field>
              <Field label={language === "he" ? "סיפורי STAR שכדאי לספר" : "STAR stories to prepare"}><textarea id="interview-preparation-starStories" className="form-control" onChange={(event) => setInterviewPreparationDraft((current) => ({ ...current, starStories: event.target.value }))} placeholder={language === "he" ? "מצב · משימה · פעולה · תוצאה. השתמשו רק בדוגמאות אמיתיות." : "Situation · Task · Action · Result. Use only real examples."} value={interviewPreparationDraft.starStories} /></Field>
              <Field label={language === "he" ? "שאלות למראיינים" : "Questions for the interviewers"}><textarea className="form-control" onChange={(event) => setInterviewPreparationDraft((current) => ({ ...current, interviewerQuestions: event.target.value }))} placeholder={language === "he" ? "איך נראית הצלחה? מהו האתגר המרכזי? כיצד הצוות עובד יחד?" : "What does success look like? What is the main challenge? How does the team work together?"} value={interviewPreparationDraft.interviewerQuestions} /></Field>
              <Field label={language === "he" ? "פערים שכדאי להסביר בכנות" : "Gaps to explain honestly"}><textarea id="interview-preparation-gapsToExplain" className="form-control" onChange={(event) => setInterviewPreparationDraft((current) => ({ ...current, gapsToExplain: event.target.value }))} placeholder={language === "he" ? "מה עדיין לא עשיתם ישירות, ואיזה ניסיון משיק או יכולת למידה כן קיימים?" : "What have you not done directly, and what adjacent experience or learning ability can you show?"} value={interviewPreparationDraft.gapsToExplain} /></Field>
              <div className="interview-debrief-heading"><MessagesSquare className="h-5 w-5" /><div><h4>{language === "he" ? "סיכום לאחר הראיון" : "Post-interview debrief"}</h4><p>{language === "he" ? "כתבו עובדות כשהן עדיין טריות, ואז הגדירו צעד המשך אחד." : "Capture facts while they are fresh, then choose one follow-up action."}</p></div></div>
              <Field label={language === "he" ? "מה נשאל ומה למדתי" : "What was asked and what I learned"}><textarea className="form-control" onChange={(event) => setInterviewPreparationDraft((current) => ({ ...current, questionsAsked: event.target.value }))} placeholder={language === "he" ? "שאלות מרכזיות, נושאים שחזרו ומידע חדש על התפקיד או הצוות…" : "Key questions, recurring themes, and new information about the role or team…"} value={interviewPreparationDraft.questionsAsked} /></Field>
              <Field label={language === "he" ? "סימנים חיוביים" : "Positive signals"}><textarea className="form-control" onChange={(event) => setInterviewPreparationDraft((current) => ({ ...current, positiveSignals: event.target.value }))} placeholder={language === "he" ? "עניין הדדי, בהירות לגבי השלב הבא, התאמה לצוות או לתפקיד…" : "Mutual interest, clarity about next steps, team or role alignment…"} value={interviewPreparationDraft.positiveSignals} /></Field>
              <Field label={language === "he" ? "חששות או נקודות לבדיקה" : "Concerns or points to verify"}><textarea className="form-control" onChange={(event) => setInterviewPreparationDraft((current) => ({ ...current, concerns: event.target.value }))} placeholder={language === "he" ? "מידע חסר, ציפיות לא ברורות או שאלות שדורשות אימות…" : "Missing information, unclear expectations, or questions that need verification…"} value={interviewPreparationDraft.concerns} /></Field>
              <Field label={language === "he" ? "נקודה שאפשר להזכיר בהודעת התודה" : "Point to reference in the thank-you note"}><textarea className="form-control" onChange={(event) => setInterviewPreparationDraft((current) => ({ ...current, thankYouHighlight: event.target.value }))} placeholder={language === "he" ? "רק פרט שנוח לכם להעביר לנמען, למשל נושא מעניין מהשיחה או חיבור לניסיון שלכם." : "Only something you are comfortable sharing, such as a useful topic from the conversation or a connection to your experience."} value={interviewPreparationDraft.thankYouHighlight} /></Field>
              {interviewPreparationDraft.thankYouSentAt && <div className="interview-thank-you-record"><CheckCircle2 className="h-4 w-4" /><span><strong>{language === "he" ? "הודעת התודה תועדה כנשלחה" : "Thank-you recorded as sent"}</strong><small>{formatDate(language, interviewPreparationDraft.thankYouSentAt, true)} · {language === "he" ? "תזכורת מעקב" : "Follow-up reminder"} {formatDate(language, interviewPreparationDraft.thankYouFollowUpDue)}</small></span></div>}
              <Field label={language === "he" ? "סיכום אישי" : "Personal debrief notes"}><textarea className="form-control" onChange={(event) => setInterviewPreparationDraft((current) => ({ ...current, postInterviewNotes: event.target.value }))} placeholder={language === "he" ? "מה עבד היטב, מה אשפר בפעם הבאה ומה חשוב לזכור?" : "What worked, what will I improve next time, and what should I remember?"} value={interviewPreparationDraft.postInterviewNotes} /></Field>
              <div className="interview-follow-up-fields"><Field label={language === "he" ? "פעולת ההמשך" : "Follow-up action"}><input className="form-control" onChange={(event) => setInterviewPreparationDraft((current) => ({ ...current, followUpAction: event.target.value }))} placeholder={language === "he" ? "לשלוח הודעת תודה ולחדד את הניסיון הרלוונטי" : "Send a thank-you note and reinforce relevant experience"} value={interviewPreparationDraft.followUpAction} /></Field><Field label={language === "he" ? "תאריך יעד" : "Due date"}><input className="form-control" onChange={(event) => setInterviewPreparationDraft((current) => ({ ...current, followUpDue: event.target.value }))} type="date" value={interviewPreparationDraft.followUpDue} /></Field></div>
            </div>
            <footer><p><ShieldCheck className="h-4 w-4" />{language === "he" ? "המידע נשמר בתוך המועמדות. רק השדה הייעודי מועבר לטיוטת התודה." : "This stays inside the application. Only the dedicated highlight is handed to the thank-you draft."}</p><div><button className="secondary-button" onClick={() => { setInterviewPrepApplicationId(null); setWorkspaceApplicationId(interviewPrepApplication.id); }} type="button">{language === "he" ? "ביטול" : "Cancel"}</button><button className="secondary-button interview-thank-you-button" onClick={() => saveInterviewPreparation(true)} type="button"><MessagesSquare className="h-4 w-4" />{language === "he" ? "שמירה וכתיבת תודה" : "Save & write thank-you"}</button><button className="primary-button" onClick={() => saveInterviewPreparation()} type="button"><CheckCircle2 className="h-4 w-4" />{language === "he" ? "שמירת ההכנה" : "Save preparation"}</button></div></footer>
          </div>
        </Modal>
      )}

      {workspaceApplication && (
        <Modal title={language === "he" ? "סביבת המועמדות" : "Application workspace"} description={language === "he" ? "הבינו מה קורה, למה זה חשוב ומה כדאי לעשות עכשיו." : "See what is happening, why it matters, and what to do next."} closeLabel={language === "he" ? "סגירת החלון" : "Close modal"} onClose={() => setWorkspaceApplicationId(null)} wide>
          <div className="application-workspace application-workspace-v2">
            <header><span aria-hidden="true" className={`application-company-logo ${workspaceApplication.logoUrl ? "application-company-logo-image" : ""}`} style={workspaceApplication.logoUrl ? { backgroundImage: `url("${workspaceApplication.logoUrl}")` } : undefined}>{workspaceApplication.logoUrl ? "" : workspaceApplication.company.slice(0, 1)}</span><div><span className={statusStyles[workspaceApplication.status]}>{statusLabel(workspaceApplication.status)}</span><h3>{workspaceApplication.role}</h3><p>{workspaceApplication.company}{workspaceApplication.location ? ` · ${workspaceApplication.location}` : ""}</p></div><i className={trafficLightMeta[workspaceApplication.trafficLight].dot} /></header>
            <section className="workspace-next-action"><div><span>⚡ {language === "he" ? "הפעולה המומלצת עכשיו" : "Recommended now"}</span><strong>{workspaceApplication.nextStep || (language === "he" ? "הגדירו את הצעד הבא" : "Define the next move")}</strong><small>{workspaceApplication.nextStepDue ? formatDate(language, workspaceApplication.nextStepDue) : (language === "he" ? "ללא תאריך יעד" : "No due date")}</small><p className="workspace-action-reason"><CircleHelp className="h-4 w-4" /><span><b>{language === "he" ? "למה עכשיו?" : "Why this?"}</b>{workspaceActionReason(workspaceApplication, language)}</span></p></div><div className="workspace-primary-action"><button className="workspace-action-primary" onClick={() => workspaceApplication.nextStep ? completeApplicationAction(workspaceApplication) : openEditApplication(workspaceApplication)} type="button">{workspaceApplication.nextStep ? <CheckCircle2 className="h-4 w-4" /> : <Plus className="h-4 w-4" />}{workspaceApplication.nextStep ? (language === "he" ? "סימון כבוצע" : "Mark done") : (language === "he" ? "הגדרת פעולה" : "Set action")}</button></div></section>
            {workspaceApplication.status==='Applied'&&workspaceApplication.appliedDate&&Date.now()-Math.max(Date.parse(workspaceApplication.appliedDate)||0,Date.parse(workspaceApplication.lastActivityAt||'')||0)>=7*86_400_000&&<ContextualOffer id={`followup:${workspaceApplication.id}`} label={language==='he'?'אולי הגיע הזמן לבדוק מה קורה עם המועמדות?':'It might be time to check in on this application.'}><button type="button" className="secondary-button" onClick={()=>{phase2Observe('contextual_tool_opened');openOutreachForApplication(workspaceApplication,true);}}>{language==='he'?'הכנת הודעת מעקב':'Draft a follow-up'}</button></ContextualOffer>}
            {workspaceTool && (OFFER_REVIEW_ENABLED || workspaceTool !== "offer") && <button className="primary-button workspace-context-tool" data-application-context-tool={workspaceTool} type="button" onClick={() => {
              if (workspaceTool === "interview") openInterviewPreparation(workspaceApplication, "workspace");
              else if (workspaceTool === "offer") openOfferDecision(workspaceApplication);
              else if (workspaceTool === "cv") openCvSupport(workspaceApplication, true);
              else openOutreachForApplication(workspaceApplication, true);
            }}>{workspaceTool === "interview" ? <Target className="h-4 w-4" /> : workspaceTool === "offer" ? <Scale className="h-4 w-4" /> : workspaceTool === "cv" ? <FileCheck2 className="h-4 w-4" /> : <MessagesSquare className="h-4 w-4" />}{language === "he" ? ({ interview: "הכנה לראיון הזה", offer: "בדיקת ההצעה", cv: "התאמת קורות חיים למשרה", followUp: "ניסוח הודעת מעקב" })[workspaceTool] : ({ interview: "Prepare for this interview", offer: "Review this offer", cv: "Tailor CV to this role", followUp: "Draft a follow-up message" })[workspaceTool]}</button>}
            {workspaceApplyReadiness && <section className={`apply-readiness apply-readiness-${workspaceApplyReadiness.state}`} aria-label={language === "he" ? "מוכנות לפני הגשה" : "Apply readiness"}>
              <div className="apply-readiness-heading"><div><span>{language === "he" ? "לפני שמגישים" : "Before you apply"}</span><h4>{workspaceApplyReadiness.state === "ready" ? (language === "he" ? "יש מספיק הקשר להחלטה" : "Enough context to decide") : (language === "he" ? "כדאי להשלים בדיקה קצרה" : "A short review will improve the decision")}</h4><p>{language === "he" ? "בדיקה עובדתית של המידע ששמרתם — ללא ציון התאמה מומצא." : "A factual check of what you saved—without an invented fit score."}</p></div><strong>{workspaceApplyReadiness.state === "ready" ? (language === "he" ? "מוכן להחלטה" : "Decision ready") : (language === "he" ? "מחקר קודם" : "Research first")}</strong></div>
              <p>{language === "he" ? "מה תומך בהחלטה, מה דורש בדיקה, ומה הצעד הבא? הסימנים הבאים מבוססים על המידע שהזנתם, ולא על ניתוח אוטומטי של קורות החיים." : "What supports this decision, what needs checking, and what comes next? These signals use information you entered, not an automated CV match."}</p>
              <div className="apply-readiness-signals">{workspaceApplyReadiness.signals.map((signal) => <article className={`apply-signal apply-signal-${signal.tone}`} key={signal.key}><span>{signal.tone === "positive" ? <CheckCircle2 className="h-4 w-4" /> : signal.tone === "attention" ? <CircleAlert className="h-4 w-4" /> : <CircleHelp className="h-4 w-4" />}</span><div><strong>{signal.title}</strong><p>{signal.detail}</p></div></article>)}</div>
              <div className="apply-readiness-actions">{!workspaceApplyReadiness.missingTarget && <span>{language === "he" ? "בדקו את פרטי המשרה במקור לפני הגשה." : "Verify the listing at its source before applying."}</span>}{workspaceApplyReadiness.missingTarget && <button className="secondary-button" onClick={() => openApplyReadinessItem(workspaceApplication, workspaceApplyReadiness.missingTarget!)} type="button"><Search className="h-4 w-4" />{language === "he" ? "מחקר והשלמת הפער" : "Research the gap"}</button>}{workspaceApplication.jobUrl && <a className="primary-button" href={workspaceApplication.jobUrl} rel="noreferrer" target="_blank">{language === "he" ? "פתיחת המקור והגשה" : "Open source & apply"}<ArrowUpRight className="h-4 w-4" /></a>}<button className="secondary-button" onClick={() => markApplicationApplied(workspaceApplication)} type="button"><CheckCircle2 className="h-4 w-4" />{language === "he" ? "הגשתי" : "I applied"}</button><button className="text-button apply-skip" onClick={() => closeApplicationBeforeApplying(workspaceApplication)} type="button">{language === "he" ? "לא מתאים לי" : "Not for me"}</button></div>
            </section>}
            <section className="workspace-snapshot" aria-label={language === "he" ? "תמונת מצב" : "Opportunity snapshot"}><div><span>{language === "he" ? "שלב" : "Stage"}</span><strong>{statusLabel(workspaceApplication.status)}</strong></div><div><span>{language === "he" ? "עדיפות" : "Priority"}</span><strong>{localizedSearchFilter(workspaceApplication.priority, language) || (language === "he" ? "לא הוגדרה" : "Not set")}</strong></div><div><span>{language === "he" ? "מקור" : "Source"}</span><strong>{localizedSearchFilter(workspaceApplication.source, language) || (language === "he" ? "לא צוין" : "Not provided")}</strong></div><div><span>{language === "he" ? "מודל עבודה" : "Work model"}</span><strong>{workspaceApplication.workModel || (language === "he" ? "לא צוין" : "Not provided")}</strong></div></section>
            {safeSourceUrl(workspaceApplication.sourceUrl || workspaceApplication.jobUrl) && <a className="text-button" href={safeSourceUrl(workspaceApplication.sourceUrl || workspaceApplication.jobUrl)} target="_blank" rel="noopener noreferrer">{language === "he" ? "אימות במקור" : "Verify at source"}<ExternalLink className="h-4 w-4" /></a>}
            <details className="workspace-more-context">
              <summary><span><strong>{language === "he" ? "פרטים וכלים נוספים" : "More details and tools"}</strong><small>{language === "he" ? "מוכנות, ציר זמן, אנשי קשר, הכנה והערות" : "Readiness, timeline, contacts, preparation, and notes"}</small></span><ChevronDown className="h-5 w-5" /></summary>
              <button className="text-button" type="button" onClick={() => setApplications(items => items.map(item => item.id === workspaceApplication.id ? { ...item, assessedAt: new Date().toISOString() } : item))}>{workspaceApplication.assessedAt ? (language === "he" ? "ההזדמנות סומנה כנבחנה" : "Opportunity marked assessed") : (language === "he" ? "סימון ההזדמנות כנבחנה" : "Mark opportunity assessed")}</button>
              <section aria-label={language === "he" ? "מוכנות לפי משימה" : "Readiness by task"}><h4>{language === "he" ? "מה אפשר לעשות עם המידע שנשמר?" : "What can you do with the saved information?"}</h4><p>{language === "he" ? "אלה תנאים למעקב, בחינה והכנה — לא ציון התאמה או המלצה לקבל החלטה מסוימת." : "These are prerequisites for tracking, assessment and preparation — not a fit score or a recommendation to make a particular decision."}</p>{readinessStates({ ...workspaceApplication, requirementEvidence: workspaceEvidence }).map(state => <div key={state.key}><strong>{language === "he" ? ({track:"מספיק למעקב",decide:"מספיק לבחינת החלטה",tailor:"מספיק להתאמה למשרה",interview:"מוכן להתחלת הכנה לראיון"} as Record<string,string>)[state.key] : state.label}</strong><p>{state.ready ? (language === "he" ? "המידע הבסיסי קיים; עדיין יש לבדוק את נכונותו." : "The basic information is available; verify its accuracy.") : (language === "he" ? "כדי להתקדם, השלימו: " : "To proceed, add: ") + state.missing.map(field => language === "he" ? ({company:"חברה",role:"תפקיד",source:"מקור",description:"תיאור משרה",requirements:"דרישות",evidence:"ראיה קונקרטית"} as Record<string,string>)[field] : field).join(", ")}</p></div>)}</section>
              <AiEvidenceForm key={workspaceApplication.id} language={language} requirements={workspaceApplication.requirementEvidence} onSave={(text, ids) => saveAiEvidence(workspaceApplication.id, text, ids)} />
              <EvidenceLinksEditor applicationId={workspaceApplication.id} items={workspaceApplication.evidenceItems || []} requirements={workspaceApplication.requirementEvidence} language={language} onSave={(id, ids) => updateEvidenceLinks(workspaceApplication.id, id, ids)} />
              <section><h4>{language === "he" ? "קישורים מפורשים למשרה" : "Explicit application links"}</h4><Field label={language === "he" ? "קישור איש קשר קיים" : "Link an existing contact"}><select className="form-control" value="" onChange={(event) => { if (event.target.value) linkExistingContact(workspaceApplication.id, event.target.value, true); }}><option value="">{language === "he" ? "בחירת איש קשר — ללא יצירה כפולה" : "Choose a contact — no duplicate record"}</option>{contacts.filter(contact => !workspaceApplication.linkedContactIds?.includes(contact.id)).map(contact => <option key={contact.id} value={contact.id}>{contact.name} · {contact.company}</option>)}</select></Field>{contacts.filter(contact => workspaceApplication.linkedContactIds?.includes(contact.id) || contact.linkedApplicationId === workspaceApplication.id).map(contact => <button className="text-button" type="button" key={contact.id} onClick={() => linkExistingContact(workspaceApplication.id, contact.id, false)}>{language === "he" ? "ניתוק הקישור בלבד:" : "Unlink only:"} {contact.name}</button>)}<Field label={language === "he" ? "גרסת קורות חיים למשרה" : "CV version for this application"}><select className="form-control" value={workspaceApplication.linkedResumeId || ""} onChange={(event) => setApplications(items => items.map(item => item.id === workspaceApplication.id ? { ...item, linkedResumeId: event.target.value || undefined } : item))}><option value="">{language === "he" ? "ללא קישור" : "No linked CV"}</option>{resumes.map(resume => <option key={resume.id} value={resume.id}>{resume.name}</option>)}</select></Field></section>
              <div className="workspace-quick-tools"><button onClick={() => snoozeApplication(workspaceApplication)} type="button"><Clock3 className="h-4 w-4" />{language === "he" ? "דחיית הפעולה" : "Snooze action"}</button><button onClick={() => openOutreachForApplication(workspaceApplication)} type="button"><MessagesSquare className="h-4 w-4" />{language === "he" ? "כתיבת הודעה" : "Write message"}</button></div>
              <div className="workspace-grid">
              {workspaceOfferReadiness && <section className="workspace-offer-readiness"><div className="workspace-section-heading"><div><h4><Scale className="h-4 w-4" />{language === "he" ? "מוכנות להחלטה" : "Offer readiness"}</h4><small>{language === "he" ? "בדיקה של התנאים שנשמרו ושל מועד ההחלטה — לא דירוג של איכות ההצעה." : "Readiness reflects completeness and timing—not offer quality."}</small></div><strong className="workspace-evidence-score">{workspaceOfferReadiness.missingLabels.length ? (language === "he" ? "חסרים תנאים" : "Terms missing") : (language === "he" ? "התנאים הבסיסיים תועדו" : "Basic terms recorded")}</strong></div><div className="offer-readiness-state"><strong>{workspaceOfferReadiness.state}</strong>{workspaceApplication.offerDetails.responseDeadline && <span>{language === "he" ? "מועד החלטה" : "Decision deadline"}: {formatDate(language, workspaceApplication.offerDetails.responseDeadline)}</span>}</div>{workspaceOfferReadiness.missingLabels.length > 0 && <p className="workspace-snapshot-missing"><CircleAlert className="h-4 w-4" />{language === "he" ? `חסר: ${workspaceOfferReadiness.missingLabels.slice(0, 3).join(", ")}` : `Missing: ${workspaceOfferReadiness.missingLabels.slice(0, 3).join(", ")}`}</p>}<button className="text-button workspace-offer-action" onClick={() => { setWorkspaceApplicationId(null); openEditApplication(workspaceApplication); }} type="button"><Pencil className="h-4 w-4" />{workspaceOfferReadiness.score ? (language === "he" ? "עריכת תנאי ההצעה" : "Edit offer terms") : (language === "he" ? "הוספת תנאי הצעה" : "Add offer terms")}</button></section>}
              {workspaceNegotiation && <section className="workspace-negotiation"><div className="workspace-section-heading"><div><h4><MessagesSquare className="h-4 w-4" />{language === "he" ? "משא ומתן והחלטה" : "Negotiation & decision"}</h4><small>{language === "he" ? "תיעוד עובדתי של מה שביקשתם ומה שסוכם — ללא המלצה אוטומטית." : "A factual record of what you requested and what was agreed—without an automated recommendation."}</small></div><span className={`decision-pill decision-${workspaceApplication.offerDetails.decisionOutcome.toLowerCase().replaceAll(" ", "-")}`}>{offerDecisionLabel(workspaceApplication.offerDetails.decisionOutcome, language)}</span></div><div className="negotiation-summary"><div><strong>{workspaceNegotiation.tracked}</strong><span>{language === "he" ? "נושאים במעקב" : "topics tracked"}</span></div><div><strong>{workspaceNegotiation.active}</strong><span>{language === "he" ? "בדיון" : "in discussion"}</span></div><div><strong>{workspaceNegotiation.resolved}</strong><span>{language === "he" ? "הוכרעו" : "resolved"}</span></div></div>{workspaceNegotiation.tracked > 0 ? <div className="negotiation-topic-list">{workspaceApplication.offerDetails.negotiationTopics.filter((item) => item.status !== "Not discussed" || item.target.trim() || item.outcome.trim()).map((item) => <article key={item.id}><div><strong>{negotiationTopicLabel(item.topic, language)}</strong><span className={`negotiation-status status-${item.status.toLowerCase().replaceAll(" ", "-")}`}>{negotiationStatusLabel(item.status, language)}</span></div><p>{item.original && <span>{language === "he" ? "מקורי" : "Original"}: {item.original}</span>}{item.target && <span>{language === "he" ? "יעד" : "Target"}: {item.target}</span>}{item.outcome && <span>{language === "he" ? "תוצאה" : "Outcome"}: {item.outcome}</span>}</p></article>)}</div> : <p className="workspace-empty">{language === "he" ? "עדיין לא תועדו נושאים למשא ומתן." : "No negotiation topics are tracked yet."}</p>}{workspaceApplication.offerDetails.decisionReason && <p className="decision-reason"><strong>{language === "he" ? "נימוק ההחלטה" : "Decision rationale"}</strong>{workspaceApplication.offerDetails.decisionReason}</p>}{workspaceApplication.offerDetails.decisionLearning && <p className="decision-reason decision-learning"><strong>{language === "he" ? "מה למדתי מהתהליך" : "What I learned"}</strong>{workspaceApplication.offerDetails.decisionLearning}</p>}<button className="text-button workspace-offer-action" onClick={() => { setWorkspaceApplicationId(null); openEditApplication(workspaceApplication); }} type="button"><Pencil className="h-4 w-4" />{language === "he" ? "עדכון המשא ומתן וההחלטה" : "Update negotiation and decision"}</button></section>}
              {(workspaceApplication.status === "Interview" || Object.values(workspaceApplication.interviewPreparation).some((value) => value.trim())) && <section className="workspace-interview-prep"><div className="workspace-section-heading"><div><h4><Target className="h-4 w-4" />{language === "he" ? "מרכז הכנה לראיון" : "Interview preparation workspace"}</h4><small>{workspaceApplication.eventDateTime ? `${workspaceApplication.eventType || (language === "he" ? "ראיון" : "Interview")} · ${formatDate(language, workspaceApplication.eventDateTime, true)}` : (language === "he" ? "מחקר, סיפורי STAR ושאלות — במקום אחד." : "Research, STAR stories, and questions—in one place.")}</small></div><strong className="workspace-evidence-score">{language === "he" ? "רשימת הכנה" : "Preparation checklist"}</strong></div><div className="interview-prep-checklist">{[[language === "he" ? "מחקר חברה ותפקיד" : "Company & role research", workspaceApplication.interviewPreparation.companyResearch], [language === "he" ? "סיפורי STAR" : "STAR stories", workspaceApplication.interviewPreparation.starStories], [language === "he" ? "שאלות למראיינים" : "Questions for interviewers", workspaceApplication.interviewPreparation.interviewerQuestions], [language === "he" ? "פערים להסבר" : "Gaps to explain", workspaceApplication.interviewPreparation.gapsToExplain]].map(([label, value]) => <span className={value.trim() ? "is-ready" : ""} key={label}>{value.trim() ? <CheckCircle2 className="h-4 w-4" /> : <CircleAlert className="h-4 w-4" />}{label}</span>)}</div><button className="text-button interview-prep-action" onClick={() => openInterviewPreparation(workspaceApplication, "workspace")} type="button"><Pencil className="h-4 w-4" />{Object.values(workspaceApplication.interviewPreparation).some((value) => value.trim()) ? (language === "he" ? "המשך הכנה" : "Continue preparation") : (language === "he" ? "פתיחת מרכז ההכנה" : "Open preparation workspace")}</button></section>}
              <section className="workspace-role-snapshot workspace-readiness-card">
                <div className="workspace-section-heading"><div><h4><FileCheck2 className="h-4 w-4" />{language === "he" ? "רשימת מוכנות" : "Readiness checklist"}</h4><small>{language === "he" ? "במקום ציון כללי: מה מוכן, מה חסר ומה כדאי לשפר." : "Instead of a generic score: what is ready, missing, or worth improving."}</small></div><div className="workspace-readiness-summary"><strong>{workspaceReadiness?.ready || 0}/{workspaceReadiness?.items.length || 0}</strong><span>{language === "he" ? "פריטים מוכנים" : "items ready"}</span>{workspaceApplication.jobUrl && <a aria-label={language === "he" ? "פתיחת מודעת המקור" : "Open source listing"} href={workspaceApplication.jobUrl} rel="noreferrer" target="_blank"><ArrowUpRight className="h-4 w-4" /></a>}</div></div>
                {(["role", "application"] as const).map((group) => <div className="readiness-group" key={group}><h5>{group === "role" ? (language === "he" ? "מידע על המשרה" : "Role information") : (language === "he" ? "מוכנות לפעולה" : "Action readiness")}</h5><div className="readiness-list">{workspaceReadiness?.items.filter((item) => item.group === group).map((item) => <article className={`readiness-item readiness-${item.status}`} key={item.target}><span className="readiness-icon">{item.status === "complete" ? <CheckCircle2 className="h-4 w-4" /> : item.status === "improve" ? <CircleAlert className="h-4 w-4" /> : <Plus className="h-4 w-4" />}</span><div><strong>{item.label}</strong><p>{item.detail}</p></div>{item.status === "complete" ? <span className="readiness-state">{language === "he" ? "הושלם" : "Complete"}</span> : <button onClick={() => item.target === "contact" ? (setWorkspaceApplicationId(null), openContactForApplication(workspaceApplication)) : openReadinessItem(workspaceApplication, item.target)} type="button">{item.action}<ChevronRight className="h-3.5 w-3.5" /></button>}</article>)}</div></div>)}
              </section>
              {workspaceEvidence.length > 0 && <section className="workspace-evidence-map"><div className="workspace-section-heading"><div><h4><Target className="h-4 w-4" />{language === "he" ? "דרישות מול ראיות" : "Requirements to evidence"}</h4><small>{language === "he" ? `${workspaceEvidence.filter((item) => item.evidence.trim()).length} מתוך ${workspaceEvidence.length} דרישות עם ראיה שמורה. יש לבדוק את הרלוונטיות.` : `${workspaceEvidence.filter((item) => item.evidence.trim()).length} of ${workspaceEvidence.length} requirements with saved evidence. Verify relevance.`}</small></div></div><div className="workspace-evidence-list">{workspaceEvidence.slice(0, 8).map((item, index) => <article className={item.evidence.trim() ? "has-evidence" : "needs-evidence"} key={`${item.requirement}-${index}`}><span>{item.evidence.trim() ? <CheckCircle2 className="h-4 w-4" /> : <CircleAlert className="h-4 w-4" />}</span><div><strong>{item.requirement}</strong><p>{item.evidence.trim() || (language === "he" ? "עדיין חסרה דוגמה שמוכיחה התאמה." : "A proof point is still missing.")}</p></div></article>)}</div><button className="text-button" onClick={() => { setWorkspaceApplicationId(null); openEditApplication(workspaceApplication); }} type="button"><Pencil className="h-4 w-4" />{language === "he" ? "הוספת ראיות מהניסיון" : "Add evidence from experience"}</button></section>}
              <section className="workspace-timeline-section"><div className="workspace-section-heading"><div><h4>{language === "he" ? "ציר הזמן של המועמדות" : "Application timeline"}</h4><small>{language === "he" ? "שלבי גיוס בלבד — שיחות נטוורקינג נשמרות בנפרד." : "Recruiting stages only—networking conversations stay separate."}</small></div><figure className="workflow-illustration workflow-illustration-tiny"><Image alt={language === "he" ? "איור של מסלול תהליך מחובר" : "Illustration of a connected application journey"} fill sizes="96px" src="/carvio-application-timeline-v1.jpg" /></figure></div>
                <div className="workspace-timeline">{workspaceApplication.appliedDate && <div><i /><span><strong>{language === "he" ? "המועמדות נוספה" : "Application tracked"}</strong><small>{formatDate(language, workspaceApplication.appliedDate)}</small></span></div>}{workspaceApplication.processStages.map((stage) => { const dateTime = stage.dateTime || stage.date; const title = `${stage.name}: ${workspaceApplication.role} at ${workspaceApplication.company}`; const details = [stage.note, stage.nextTask, workspaceApplication.jobUrl].filter(Boolean).join("\n"); return <div key={stage.id}><i className={trafficLightMeta[stage.trafficLight].dot} /><span><strong>{stage.name || (language === "he" ? "שלב מותאם" : "Custom stage")}</strong><small>{stage.dateTime ? formatDate(language, stage.dateTime, true) : stage.date ? formatDate(language, stage.date) : (language === "he" ? "ללא תאריך" : "No date")}</small>{stage.note && <em>{stage.note}</em>}{stage.nextTask && <em>{language === "he" ? `המשך: ${stage.nextTask}` : `Next: ${stage.nextTask}`}</em>}</span>{dateTime && <span className="timeline-event-actions"><a aria-label={`Google Calendar · ${stage.name}`} href={googleCalendarUrl(title, dateTime, details, workspaceApplication.location)} rel="noreferrer" target="_blank">G</a><a aria-label={`Outlook Calendar · ${stage.name}`} href={outlookCalendarUrl(title, dateTime, details, workspaceApplication.location)} rel="noreferrer" target="_blank">O</a><button aria-label={language === "he" ? `הורדת אירוע ${stage.name}` : `Download ${stage.name} calendar event`} onClick={() => downloadICS(title, dateTime, details, workspaceApplication.location)} type="button"><Download className="h-3.5 w-3.5" /></button></span>}</div>; })}{workspaceApplication.eventDateTime && <div><i /><span><strong>{workspaceApplication.eventType || (language === "he" ? "פגישה" : "Meeting")}</strong><small>{formatDate(language, workspaceApplication.eventDateTime, true)}</small></span><button aria-label={language === "he" ? "הוספת הפגישה ליומן" : "Add meeting to calendar"} onClick={() => setActiveCalendarMenu(`workspace-${workspaceApplication.id}`)} type="button"><CalendarPlus className="h-4 w-4" /></button></div>}</div>
                <details className="timeline-add"><summary><Plus className="h-4 w-4" />{language === "he" ? "הוספת שלב או אירוע" : "Add stage or event"}</summary><div><input aria-label={language === "he" ? "שם השלב" : "Stage name"} className="form-control" list="process-stage-options" onChange={(event) => setTimelineDraft((current) => ({ ...current, name: event.target.value }))} value={timelineDraft.name} /><input aria-label={language === "he" ? "תאריך ושעת השלב" : "Stage date and time"} className="form-control" onChange={(event) => setTimelineDraft((current) => ({ ...current, dateTime: event.target.value }))} type="datetime-local" value={timelineDraft.dateTime} /><select aria-label={language === "he" ? "מצב השלב" : "Stage signal"} className="form-control" onChange={(event) => setTimelineDraft((current) => ({ ...current, trafficLight: event.target.value as TrafficLight }))} value={timelineDraft.trafficLight}><option value="none">⚪ {language === "he" ? "ללא סימון" : "No signal"}</option><option value="green">🟢 {language === "he" ? "מתקדם" : "Progressing"}</option><option value="yellow">🟡 {language === "he" ? "ממתין" : "Waiting"}</option><option value="red">🔴 {language === "he" ? "חסום או נסגר" : "Blocked or closed"}</option></select><input aria-label={language === "he" ? "הערה קצרה" : "Short note"} className="form-control" onChange={(event) => setTimelineDraft((current) => ({ ...current, note: event.target.value }))} placeholder={language === "he" ? "הערה קצרה" : "Short note"} value={timelineDraft.note} /><input aria-label={language === "he" ? "פעולת המשך" : "Next task"} className="form-control" onChange={(event) => setTimelineDraft((current) => ({ ...current, nextTask: event.target.value }))} placeholder={language === "he" ? "פעולת המשך" : "Next task or follow-up"} value={timelineDraft.nextTask} /><button className="primary-button" onClick={() => addTimelineEvent(workspaceApplication)} type="button"><Plus className="h-4 w-4" />{language === "he" ? "הוספה לציר הזמן" : "Add to timeline"}</button></div></details>
                {activeCalendarMenu === `workspace-${workspaceApplication.id}` && <ApplicationCalendarMenu application={workspaceApplication} language={language} onClose={() => setActiveCalendarMenu(null)} onEdit={() => { setWorkspaceApplicationId(null); openEditApplication(workspaceApplication); }} />}
              </section>
              <section><div className="workspace-section-heading"><div><h4>{language === "he" ? "אנשים ושיחות נטוורקינג" : "People & networking conversations"}</h4><small>{language === "he" ? "נשמרים ב־Networking ואינם נספרים כשלבי ראיון." : "Stored in Networking and never counted as interview stages."}</small></div><figure className="workflow-illustration workflow-illustration-tiny"><Image alt={language === "he" ? "איור של שיחת נטוורקינג מקצועית" : "Illustration of a professional networking conversation"} fill sizes="96px" src="/carvio-networking-conversation-v1.jpg" /></figure></div>{contacts.filter((contact) => contact.linkedApplicationId === workspaceApplication.id || workspaceApplication.linkedContactIds?.includes(contact.id)).length ? contacts.filter((contact) => contact.linkedApplicationId === workspaceApplication.id || workspaceApplication.linkedContactIds?.includes(contact.id)).map((contact) => <button className="workspace-person" key={contact.id} onClick={() => { setWorkspaceApplicationId(null); switchView("networking"); }} type="button"><span>{contact.name.slice(0, 1)}</span><span><strong>{contact.name}</strong><small>{contact.role} · {contact.company}</small></span><ChevronRight className="h-4 w-4" /></button>) : <p className="workspace-empty">{language === "he" ? "עדיין אין איש קשר שמקושר למועמדות הזו." : "No contact is linked to this application yet."}</p>}<div className="workspace-context-actions"><button className="text-button" onClick={() => { setWorkspaceApplicationId(null); openContactForApplication(workspaceApplication); }} type="button"><Plus className="h-4 w-4" />{language === "he" ? "הוספת איש קשר או תיעוד שיחה" : "Add contact or log conversation"}</button><button className="text-button" onClick={() => openOutreachForApplication(workspaceApplication)} type="button"><MessagesSquare className="h-4 w-4" />{language === "he" ? "טיוטת פנייה מקומית" : "Draft outreach locally"}</button></div></section>
              <section><div className="workspace-section-heading"><div><h4>{language === "he" ? "הכנה, הודעות וקורות חיים" : "Preparation, messages & CV"}</h4><small>{language === "he" ? "תבניות מקומיות ושקופות המבוססות רק על הנתונים ששמרתם." : "Transparent local templates based only on the context you saved."}</small></div><figure className="workflow-illustration workflow-illustration-tiny"><Image alt={language === "he" ? "איור של הכנה רגועה לראיון" : "Illustration of calm interview preparation"} fill sizes="96px" src="/carvio-interview-preparation-v1.jpg" /></figure></div>{resumes.some(resume => resume.id === workspaceApplication.linkedResumeId) ? resumes.filter(resume => resume.id === workspaceApplication.linkedResumeId).map((resume) => <div className="workspace-file" key={resume.id}><FileText className="h-4 w-4" /><span><strong>{resume.name}</strong><small>{new Date(resume.addedAt).toLocaleDateString()}</small></span></div>) : <p className="workspace-empty">{language === "he" ? "טרם קושרה גרסת קורות חיים למשרה הזו." : "No CV version linked to this application yet."}</p>}<div className="workspace-context-actions">{workspaceApplication.status === "Offer" && <button className="text-button workspace-offer-action" onClick={() => openOfferDecision(workspaceApplication)} type="button"><Scale className="h-4 w-4" />{language === "he" ? "בדיקת ההצעה" : "Review offer"}</button>}<button className="text-button" onClick={() => openInterviewPreparation(workspaceApplication, "workspace")} type="button"><Target className="h-4 w-4" />{language === "he" ? "מרכז הכנה לראיון" : "Interview preparation workspace"}</button><button className="text-button" onClick={() => openCvSupport(workspaceApplication, true)} type="button"><FileCheck2 className="h-4 w-4" />{language === "he" ? "התאמת קורות חיים לדרישות" : "Tailor CV to requirements"}</button></div></section>
              <section><h4>📝 {language === "he" ? "הערות" : "Notes"}</h4><p className="workspace-notes">{workspaceApplication.notes || (language === "he" ? "אין עדיין הערות להזדמנות הזו." : "No notes for this opportunity yet.")}</p></section>
              </div>
            </details>
            <footer><button className="secondary-button" onClick={() => { setWorkspaceApplicationId(null); openEditApplication(workspaceApplication); }} type="button"><Pencil className="h-4 w-4" />{language === "he" ? "עריכת המועמדות" : "Edit application"}</button>{workspaceApplication.eventDateTime && <button className="secondary-button" onClick={() => downloadICS(`${workspaceApplication.eventType}: ${workspaceApplication.role} at ${workspaceApplication.company}`, workspaceApplication.eventDateTime, workspaceApplication.notes, workspaceApplication.location)} type="button"><CalendarPlus className="h-4 w-4" />{language === "he" ? "הוספה ליומן" : "Add to calendar"}</button>}{workspaceApplication.jobUrl && <a className="primary-button" href={workspaceApplication.jobUrl} rel="noreferrer" target="_blank">{language === "he" ? "פתיחת המשרה" : "Open job"}<ArrowUpRight className="h-4 w-4" /></a>}</footer>
          </div>
        </Modal>
      )}

      {showCommandBar && (
        <Modal title={language === "he" ? "מה תרצו לעשות?" : "What do you want to do?"} description={language === "he" ? "חפשו מועמדות או איש קשר, או עברו ישירות לפעולה." : "Find an application or contact, or jump directly to an action."} closeLabel={language === "he" ? "סגירת החלון" : "Close modal"} onClose={() => { setShowCommandBar(false); setCommandQuery(""); }}>
          <div className="command-palette">
            <label><Search className="h-5 w-5" /><input autoFocus onChange={(event) => setCommandQuery(event.target.value)} placeholder={language === "he" ? "חיפוש או פקודה…" : "Search or type a command…"} value={commandQuery} /><kbd>ESC</kbd></label>
            <div className="command-results">
              {[
                { label: language === "he" ? "הוספה למעקב" : "Add to tracking", icon: "💼", action: () => openQuickAdd() },
                { label: language === "he" ? "לכידה חכמה מקישור" : "Smart capture from URL", icon: "✨", action: () => setShowSmartCapture(true) },
                { label: language === "he" ? "הוספת איש קשר" : "Add networking contact", icon: "🤝", action: () => openNewContact() },
                { label: language === "he" ? "חיפוש משרות" : "Search jobs", icon: "🔎", action: () => switchView("search") },
                { label: language === "he" ? "מרכז התובנות" : "Open insights", icon: "📊", action: () => switchView("more") },
              ].filter((item) => !commandQuery || item.label.toLowerCase().includes(commandQuery.toLowerCase())).map((item) => <button key={item.label} onClick={() => { setShowCommandBar(false); setCommandQuery(""); item.action(); }} type="button"><span>{item.icon}</span><strong>{item.label}</strong><ChevronRight className="h-4 w-4" /></button>)}
              {applications.filter((item) => commandQuery && `${item.company} ${item.role}`.toLowerCase().includes(commandQuery.toLowerCase())).slice(0, 5).map((application) => <button key={application.id} onClick={() => { setShowCommandBar(false); setWorkspaceApplicationId(application.id); }} type="button"><span>🏢</span><span><strong>{application.role}</strong><small>{application.company}</small></span><ChevronRight className="h-4 w-4" /></button>)}
              {contacts.filter((item) => commandQuery && `${item.name} ${item.company} ${item.role}`.toLowerCase().includes(commandQuery.toLowerCase())).slice(0, 4).map((contact) => <button key={contact.id} onClick={() => { setShowCommandBar(false); setCommandQuery(""); setContactQuery(contact.name); switchView("networking"); }} type="button"><span>👤</span><span><strong>{contact.name}</strong><small>{contact.role} · {contact.company}</small></span><ChevronRight className="h-4 w-4" /></button>)}
            </div>
          </div>
        </Modal>
      )}

      {showSearchTaskModal && <Modal title={language === "he" ? "משימת חיפוש" : "Search task"} onClose={() => setShowSearchTaskModal(false)}>
        <form className="space-y-4" onSubmit={(event) => { event.preventDefault(); setSearchTasks((items) => [{ ...searchTaskDraft, id: makeId("search-task"), completed: false }, ...items]); setShowSearchTaskModal(false); setNotice(language === "he" ? "משימת החיפוש נשמרה בחיפוש משרות." : "Search task saved in Job Search."); }}>
          <Field label={language === "he" ? "תפקיד (חובה)" : "Role (required)"}><input className="form-control" required value={searchTaskDraft.role} onChange={(event) => setSearchTaskDraft((item) => ({ ...item, role: event.target.value }))} /></Field>
          <Field label={language === "he" ? "מיקום" : "Location"}><input className="form-control" value={searchTaskDraft.location} onChange={(event) => setSearchTaskDraft((item) => ({ ...item, location: event.target.value }))} /></Field>
          <Field label={language === "he" ? "פעולה (חובה)" : "Action (required)"}><input className="form-control" required value={searchTaskDraft.action} onChange={(event) => setSearchTaskDraft((item) => ({ ...item, action: event.target.value }))} /></Field>
          <Field label={language === "he" ? "מועד" : "Due date and time"}><input className="form-control" type="datetime-local" value={searchTaskDraft.due} onChange={(event) => setSearchTaskDraft((item) => ({ ...item, due: event.target.value }))} /></Field>
          <button className="primary-button" type="submit">{language === "he" ? "שמירת המשימה" : "Save task"}</button>
        </form>
      </Modal>}

      {showApplicationModal && (
        <Modal title={language === "he" ? (editingApplicationId ? "עריכת מועמדות" : "הוספה למעקב") : (editingApplicationId ? "Edit application" : "Add to tracking")} description={language === "he" ? "תעדו את ההזדמנות, מצב התהליך, לוחות הזמנים והצעד הבא." : "Capture the opportunity, its signal, timing, and your next move."} closeLabel={language === "he" ? "סגירת החלון" : "Close modal"} onClose={() => setShowApplicationModal(false)}>
          <form className="application-form-compact space-y-4" onInvalid={() => setApplicationValidationAttempted(true)} onSubmit={saveApplication}>
            {!editingApplicationId && <div className="workflow-help"><figure className="workflow-illustration"><Image alt={language === "he" ? "איור של הוספת מועמדות במהירות למסלול מסודר" : "Illustration of quickly adding an application to an organized path"} fill sizes="180px" src="/carvio-fast-capture-v1.jpg" /></figure><div><strong>{language === "he" ? "מתחילים רק במה שחשוב עכשיו" : "Start with only what matters now"}</strong><small>{language === "he" ? "חברה, תפקיד והפעולה הבאה. אפשר להשלים פרטים נוספים בהמשך." : "Company and role are required. Next action and other details can be added now or later."}</small></div></div>}
            <datalist id="application-source-options">{["LinkedIn", "Company careers page", "Referral", "Recruiter", "Indeed", "Google Jobs", "Networking", "Job board", "Other"].map((option) => <option key={option} value={option} />)}</datalist>
            <datalist id="application-action-options">{["Prepare for interview", "Send follow-up", "Complete assignment", "Research company", "Contact recruiter", "Contact hiring manager", "Ask for referral", "Wait for response", "Review offer"].map((option) => <option key={option} value={option} />)}</datalist>
            <datalist id="application-event-options">{["Recruiter screen", "Hiring manager interview", "Professional interview", "HR interview", "Panel interview", "Assignment", "Presentation", "Offer conversation", "Follow-up call"].map((option) => <option key={option} value={option} />)}</datalist>
            <datalist id="process-stage-options">{["Application submitted", "Initial screen", "Recruiter call", "Hiring manager interview", "Professional interview", "Assignment", "Panel interview", "References", "Offer", "Closed"].map((option) => <option key={option} value={option} />)}</datalist>
            <div className="grid gap-4 sm:grid-cols-2">
              <Field label={language === "he" ? "חברה (חובה)" : "Company (required)"}><input autoFocus id="application-company" aria-invalid={applicationValidationAttempted && !applicationDraft.company.trim()} aria-describedby={applicationValidationAttempted && !applicationDraft.company.trim() ? "application-company-error" : undefined} className="form-control" onChange={(e) => setApplicationDraft({ ...applicationDraft, company: e.target.value })} required value={applicationDraft.company} />{applicationValidationAttempted && !applicationDraft.company.trim() && <span role="alert" id="application-company-error" className="text-sm text-rose-400">{language === "he" ? "יש להזין שם החברה." : "Enter the company name."}</span>}</Field>
              <Field label={language === "he" ? "תפקיד (חובה)" : "Role (required)"}><input id="application-role" aria-invalid={applicationValidationAttempted && !applicationDraft.role.trim()} aria-describedby={applicationValidationAttempted && !applicationDraft.role.trim() ? "application-role-error" : undefined} className="form-control" onChange={(e) => setApplicationDraft({ ...applicationDraft, role: e.target.value })} required value={applicationDraft.role} />{applicationValidationAttempted && !applicationDraft.role.trim() && <span role="alert" id="application-role-error" className="text-sm text-rose-400">{language === "he" ? "יש להזין שם התפקיד." : "Enter the role title."}</span>}</Field>
            </div>
            <div className="application-stage-signal">
              <Field label={language === "he" ? "שלב הגיוס" : "Hiring stage"}><select className="form-control" onChange={(e) => { const status = e.target.value as ApplicationStatus; setApplicationDraft((current) => ({ ...current, status, ...(status === "Applied" && !current.appliedDate ? { appliedDate: new Date().toISOString().slice(0, 10) } : {}) })); }} value={applicationDraft.status}>{applicationStatuses.filter((status) => status !== "Follow-up due" || applicationDraft.status === status).map((status) => <option key={status} value={status}>{statusLabel(status)}</option>)}</select></Field>
              <p className="text-sm leading-6 text-slate-400 sm:col-span-2">{language === "he" ? "שלב הגיוס מתאר היכן אתם בתהליך. הפעולה הבאה היא מה שתרצו לעשות עכשיו." : "Hiring stage is where you are in the process. Next action is what you plan to do next."}</p>
              <details className="sm:col-span-2"><summary className="cursor-pointer text-sm font-semibold">{language === "he" ? "מצב נוכחי (אופציונלי)" : "Current situation (optional)"}</summary><div className="mt-3"><TrafficLightPicker label={language === "he" ? "למשל: ממתין לתשובה" : "For example: waiting for a reply"} language={language} onChange={(trafficLight) => setApplicationDraft((current) => ({ ...current, trafficLight }))} value={applicationDraft.trafficLight} /></div></details>
            </div>
            <div className="grid gap-4 sm:grid-cols-[1fr_210px]"><Field label={language === "he" ? "הפעולה הבאה (אופציונלי)" : "Next action (optional)"}><input className="form-control" id="application-next-action" list="application-action-options" onChange={(e) => setApplicationDraft({ ...applicationDraft, nextStep: e.target.value, captureNextStepEdited: true })} placeholder={language === "he" ? "בחרו הצעה או כתבו פעולה" : "Choose a suggestion or type an action"} value={applicationDraft.nextStep} /></Field><Field label={language === "he" ? "תאריך ושעת יעד" : "Due date and time"}><input className="form-control" onChange={(e) => setApplicationDraft({ ...applicationDraft, nextStepDue: e.target.value })} type="datetime-local" value={applicationDraft.nextStepDue} /></Field></div>
            <button aria-expanded={showApplicationDetails} className="progressive-toggle" onClick={() => setShowApplicationDetails((current) => !current)} type="button"><span><Sparkles className="h-4 w-4" /><strong>{language === "he" ? (showApplicationDetails ? "הסתרת פרטים נוספים" : "הוספת פרטים נוספים") : (showApplicationDetails ? "Hide optional details" : "Add more details")}</strong><small>{language === "he" ? "שכר, מקור, פגישה, הערות וקישור למשרה" : "Salary, source, event, notes and job link"}</small></span><ChevronDown className={`h-5 w-5 transition ${showApplicationDetails ? "rotate-180" : ""}`} /></button>
            {showApplicationDetails && <div className="progressive-content space-y-5">
            <div className="company-logo-picker company-logo-picker-compact">
              <div aria-hidden="true" className={`company-logo-preview ${applicationDraft.logoUrl ? "company-logo-preview-image" : ""}`} style={applicationDraft.logoUrl ? { backgroundImage: `url("${applicationDraft.logoUrl}")` } : undefined}>{applicationDraft.logoUrl ? "" : applicationDraft.company.slice(0, 1).toUpperCase() || "🏢"}</div>
              <div className="min-w-0 flex-1">
                <Field label={language === "he" ? "אתר החברה או לוגו" : "Company website or logo"}><input className="form-control" onChange={(event) => { const companyWebsite = event.target.value; const existingIsAutomatic = !applicationDraft.logoUrl || applicationDraft.logoUrl.includes("google.com/s2/favicons"); setApplicationDraft((current) => ({ ...current, companyWebsite, logoUrl: existingIsAutomatic ? companyLogoFromWebsite(companyWebsite) : current.logoUrl })); }} onBlur={() => { if (applicationDraft.companyWebsite && !applicationDraft.logoUrl) setApplicationDraft((current) => ({ ...current, logoUrl: companyLogoFromWebsite(current.companyWebsite) })); }} placeholder="company.com" value={applicationDraft.companyWebsite} /></Field>
                <div className="mt-2 flex flex-wrap gap-2">
                  <button className="logo-choice-button" disabled={!applicationDraft.companyWebsite} onClick={() => setApplicationDraft((current) => ({ ...current, logoUrl: companyLogoFromWebsite(current.companyWebsite) }))} type="button"><Sparkles className="h-3.5 w-3.5" />{language === "he" ? "לוגו מהאתר" : "Website logo"}</button>
                  <label className="logo-choice-button"><UploadCloud className="h-3.5 w-3.5" />{language === "he" ? "העלאת לוגו" : "Upload logo"}<input accept="image/*" className="sr-only" onChange={uploadCompanyLogo} type="file" /></label>
                  <button className="logo-choice-button" onClick={() => setApplicationDraft((current) => ({ ...current, logoUrl: "" }))} type="button"><X className="h-3.5 w-3.5" />{language === "he" ? "ללא לוגו" : "No logo"}</button>
                </div>
              </div>
            </div>
            <div className="grid gap-4 sm:grid-cols-2"><Field label={language === "he" ? "עיר / מיקום" : "City / location"}><input className="form-control" onChange={(e) => setApplicationDraft({ ...applicationDraft, location: e.target.value })} value={applicationDraft.location} /></Field><Field label={language === "he" ? "מדינה" : "Country"}><input className="form-control" onChange={(e) => setApplicationDraft({ ...applicationDraft, country: e.target.value })} value={applicationDraft.country} /></Field></div>
            <Field label={language === "he" ? "קישור למשרה" : "Job link"}><input className="form-control" id="application-job-url" onChange={(e) => setApplicationDraft({ ...applicationDraft, jobUrl: e.target.value })} placeholder="https://…" type="url" value={applicationDraft.jobUrl} /></Field>
            <section className="application-snapshot-fields">
              <div><p><FileText className="h-4 w-4" />{language === "he" ? "צילום מצב של המשרה" : "Job snapshot"}</p><small>{language === "he" ? "הטקסט המקורי נשמר כמקור אמת. הדרישות המסודרות נשארות נפרדות וניתנות לעריכה." : "The original text stays as the source of truth. Organized requirements remain separate and editable."}</small></div>
              <Field label={language === "he" ? "תיאור המשרה המקורי" : "Original job description"}><textarea className="form-control min-h-32 resize-y" id="application-job-description" onChange={(e) => setApplicationDraft({ ...applicationDraft, jobDescription: e.target.value })} placeholder={language === "he" ? "הדביקו את תוכן המודעה כפי שפורסם" : "Paste the listing exactly as published"} value={applicationDraft.jobDescription} /></Field>
              <div className="requirements-detection-bar"><div><strong>{language === "he" ? "חילוץ דרישות מקומי" : "Local requirement extraction"}</strong><small>{language === "he" ? "הצעות מתוך רשימות, משפטים ונקודה־פסיק. בדקו שאין חוסרים; המקור נשמר." : "Suggestions from lists, sentences, and semicolons. Review for omissions; your original text is preserved."}</small></div><button className="secondary-button" disabled={!applicationDraft.jobDescription.trim()} onClick={detectDraftRequirements} type="button"><WandSparkles className="h-4 w-4" />{language === "he" ? "זיהוי וסידור דרישות" : "Detect and organize"}</button></div>
              <Field label={language === "he" ? "דרישות מסודרות" : "Organized requirements"}><textarea className="form-control min-h-24 resize-y" id="application-requirements" onChange={(e) => { const requirements = e.target.value; setApplicationDraft((current) => ({ ...current, requirements, requirementEvidence: syncRequirementEvidence(requirements, current.requirementEvidence) })); }} placeholder={language === "he" ? "דרישה אחת בכל שורה, או טקסט המופרד בנקודה־פסיק" : "One requirement per line, or text separated by semicolons"} value={applicationDraft.requirements} /></Field>
              <div className="requirement-evidence-editor">
                <div className="requirement-editor-heading"><div><p><Target className="h-4 w-4" />{language === "he" ? "עורך דרישות וראיות" : "Requirements and evidence editor"}</p><small>{language === "he" ? "תקנו ניסוח, סווגו, פצלו או מזגו—והוסיפו רק ראיות אמיתיות." : "Refine, categorize, split, or merge—and add only real evidence."}</small></div><button className="text-button" onClick={() => replaceDraftRequirements([...applicationDraft.requirementEvidence, { requirement: language === "he" ? "דרישה חדשה" : "New requirement", evidence: "", category: "Other" }])} type="button"><Plus className="h-4 w-4" />{language === "he" ? "הוספת דרישה" : "Add requirement"}</button></div>
                {applicationDraft.requirementEvidence.length === 0 ? <p className="requirements-empty">{language === "he" ? "הדביקו תיאור ולחצו על זיהוי, או הוסיפו דרישה ידנית." : "Paste a description and detect requirements, or add one manually."}</p> : applicationDraft.requirementEvidence.map((item, index) => <article className="requirement-editor-row" key={index}>
                  <div className="requirement-editor-main"><input aria-label={language === "he" ? `דרישה ${index + 1}` : `Requirement ${index + 1}`} className="form-control" onChange={(event) => updateDraftRequirement(index, { requirement: event.target.value })} value={item.requirement} /><select aria-label={language === "he" ? `סוג דרישה ${index + 1}` : `Requirement ${index + 1} category`} className="form-control requirement-category" onChange={(event) => updateDraftRequirement(index, { category: event.target.value as RequirementCategory })} value={item.category || requirementCategory(item.requirement)}>{(["Experience", "Skills", "Tools", "Education", "Other"] as RequirementCategory[]).map((category) => <option key={category} value={category}>{language === "he" ? ({ Experience: "ניסיון", Skills: "כישורים", Tools: "כלים", Education: "השכלה", Other: "אחר" } as Record<RequirementCategory, string>)[category] : category}</option>)}</select></div>
                  <textarea aria-label={language === "he" ? `ראיה לדרישה ${index + 1}` : `Evidence for requirement ${index + 1}`} className="form-control" id={index === 0 ? "application-evidence" : undefined} onChange={(event) => updateDraftRequirement(index, { evidence: event.target.value })} placeholder={language === "he" ? "דוגמה, הישג או תוצאה מהניסיון שלכם (אופציונלי)" : "Example, achievement, or result from your experience (optional)"} value={item.evidence} />
                  <div className="requirement-row-actions"><button disabled={splitRequirementText(item.requirement).length < 2} onClick={() => splitDraftRequirement(index)} type="button">{language === "he" ? "פיצול" : "Split"}</button><button disabled={index === 0} onClick={() => mergeDraftRequirement(index)} type="button">{language === "he" ? "מיזוג לקודמת" : "Merge above"}</button><button aria-label={language === "he" ? `מחיקת דרישה ${index + 1}` : `Delete requirement ${index + 1}`} onClick={() => replaceDraftRequirements(applicationDraft.requirementEvidence.filter((_, itemIndex) => itemIndex !== index))} type="button"><Trash2 className="h-3.5 w-3.5" />{language === "he" ? "מחיקה" : "Delete"}</button></div>
                </article>)}
              </div>
            </section>
            <div className="grid gap-4 sm:grid-cols-2"><Field label={language === "he" ? "מקור" : "Source"}><input className="form-control" list="application-source-options" onChange={(e) => setApplicationDraft({ ...applicationDraft, source: e.target.value })} placeholder={language === "he" ? "בחרו או כתבו מקור" : "Choose or type a source"} value={applicationDraft.source} /></Field><Field label={applicationDraft.status === "Considering" ? (language === "he" ? "תאריך שמירה" : "Saved date") : (language === "he" ? "תאריך הגשה" : "Applied date")}><input className="form-control" onChange={(e) => setApplicationDraft({ ...applicationDraft, appliedDate: e.target.value })} type="date" value={applicationDraft.appliedDate} /></Field></div>
            <div className="grid gap-4 sm:grid-cols-2"><Field label={language === "he" ? "רמת התאמה" : "Fit level"}><select className="form-control" onChange={(e) => setApplicationDraft({ ...applicationDraft, priority: e.target.value as ApplicationDraft["priority"] })} value={applicationDraft.priority}>{priorities.map((priority) => <option key={priority} value={priority}>{language === "he" ? ({ Low: "נמוכה", Medium: "בינונית", High: "גבוהה" } as Record<string, string>)[priority] : priority}</option>)}</select></Field><Field label={language === "he" ? "מודל עבודה" : "Work model"}><select className="form-control" onChange={(e) => setApplicationDraft({ ...applicationDraft, workModel: e.target.value as ApplicationDraft["workModel"] })} value={applicationDraft.workModel}>{workModels.map((model) => <option key={model || "unset"} value={model}>{model || (language === "he" ? "לא צוין" : "Not specified")}</option>)}</select></Field></div>
            <Field label={language === "he" ? "איש או אשת קשר בחברה" : "Company contact"}><input className="form-control" id="application-contact" onChange={(e) => setApplicationDraft({ ...applicationDraft, contactName: e.target.value })} placeholder={language === "he" ? "מגייסת, מנהל מגייס או רפרל" : "Recruiter, hiring manager, or referral"} value={applicationDraft.contactName} /></Field>
            <div className="grid gap-4 sm:grid-cols-[110px_1fr_1fr]"><Field label={language === "he" ? "מטבע" : "Currency"}><select className="form-control" onChange={(e) => setApplicationDraft({ ...applicationDraft, salaryCurrency: e.target.value as ApplicationDraft["salaryCurrency"] })} value={applicationDraft.salaryCurrency}>{["ILS", "USD", "EUR", "GBP", "Other"].map((currency) => <option key={currency}>{currency}</option>)}</select></Field><Field label={language === "he" ? "ציפיות שכר" : "Salary expectation"}><input className="form-control" inputMode="decimal" onChange={(e) => setApplicationDraft({ ...applicationDraft, salary: e.target.value })} value={applicationDraft.salary} /></Field><Field label={language === "he" ? "טווח החברה" : "Company budget range"}><input className="form-control" onChange={(e) => setApplicationDraft({ ...applicationDraft, budgetRange: e.target.value })} value={applicationDraft.budgetRange} /></Field></div>
            {(applicationDraft.status === "Offer" || applicationDraft.status === "Accepted" || applicationDraft.offerDetails.decisionOutcome !== "Undecided") && <section className="offer-terms-editor"><div><p><Scale className="h-4 w-4" />{language === "he" ? "תנאי ההצעה המאומתים" : "Verified offer terms"}</p><small>{language === "he" ? "העתיקו רק פרטים מההצעה הכתובה או כאלה שאומתו מול החברה. כל השדות אופציונליים." : "Enter only terms from the written offer or details confirmed by the company. Every field is optional."}</small></div><div className="grid gap-4 sm:grid-cols-[110px_1fr_1fr]"><Field label={language === "he" ? "מטבע ההצעה" : "Offer currency"}><select className="form-control" onChange={(event) => setApplicationDraft((current) => ({ ...current, offerDetails: { ...current.offerDetails, currency: event.target.value as OfferDetails["currency"] } }))} value={applicationDraft.offerDetails.currency}>{["ILS", "USD", "EUR", "GBP", "Other"].map((currency) => <option key={currency}>{currency}</option>)}</select></Field><Field label={language === "he" ? "שכר בסיס מוצע" : "Offered base salary"}><input className="form-control" inputMode="decimal" onChange={(event) => setApplicationDraft((current) => ({ ...current, offerDetails: { ...current.offerDetails, baseSalary: event.target.value } }))} value={applicationDraft.offerDetails.baseSalary} /></Field><Field label={language === "he" ? "בונוס / משתנה" : "Bonus / variable"}><input className="form-control" onChange={(event) => setApplicationDraft((current) => ({ ...current, offerDetails: { ...current.offerDetails, bonus: event.target.value } }))} value={applicationDraft.offerDetails.bonus} /></Field></div><div className="grid gap-4 sm:grid-cols-2"><Field label={language === "he" ? "הון / מניות" : "Equity"}><input className="form-control" onChange={(event) => setApplicationDraft((current) => ({ ...current, offerDetails: { ...current.offerDetails, equity: event.target.value } }))} value={applicationDraft.offerDetails.equity} /></Field><Field label={language === "he" ? "תפקיד או דרגה מוצעים" : "Offered title or level"}><input className="form-control" onChange={(event) => setApplicationDraft((current) => ({ ...current, offerDetails: { ...current.offerDetails, titleLevel: event.target.value } }))} value={applicationDraft.offerDetails.titleLevel} /></Field></div><Field label={language === "he" ? "הטבות" : "Benefits"}><textarea className="form-control min-h-20 resize-y" onChange={(event) => setApplicationDraft((current) => ({ ...current, offerDetails: { ...current.offerDetails, benefits: event.target.value } }))} value={applicationDraft.offerDetails.benefits} /></Field><div className="grid gap-4 sm:grid-cols-3"><Field label={language === "he" ? "תאריך התחלה" : "Start date"}><input className="form-control" onChange={(event) => setApplicationDraft((current) => ({ ...current, offerDetails: { ...current.offerDetails, startDate: event.target.value } }))} type="date" value={applicationDraft.offerDetails.startDate} /></Field><Field label={language === "he" ? "מועד החלטה רשמי" : "Official response deadline"}><input className="form-control" onChange={(event) => setApplicationDraft((current) => ({ ...current, offerDetails: { ...current.offerDetails, responseDeadline: event.target.value } }))} type="date" value={applicationDraft.offerDetails.responseDeadline} /></Field><Field label={language === "he" ? "מודל עבודה מאומת" : "Confirmed work model"}><input className="form-control" onChange={(event) => setApplicationDraft((current) => ({ ...current, offerDetails: { ...current.offerDetails, workModel: event.target.value } }))} value={applicationDraft.offerDetails.workModel} /></Field></div><Field label={language === "he" ? "תנאים מאומתים נוספים" : "Additional verified terms"}><textarea className="form-control min-h-20 resize-y" onChange={(event) => setApplicationDraft((current) => ({ ...current, offerDetails: { ...current.offerDetails, additionalTerms: event.target.value } }))} value={applicationDraft.offerDetails.additionalTerms} /></Field><Field label={language === "he" ? "תאריך אימות אחרון" : "Last verified date"}><input className="form-control" onChange={(event) => setApplicationDraft((current) => ({ ...current, offerDetails: { ...current.offerDetails, verifiedAt: event.target.value } }))} type="date" value={applicationDraft.offerDetails.verifiedAt} /></Field><div className="negotiation-editor"><div><p><MessagesSquare className="h-4 w-4" />{language === "he" ? "מעקב משא ומתן" : "Negotiation tracker"}</p><small>{language === "he" ? "תעדו רק בקשות ותוצאות אמיתיות. שדה ריק נשאר לא ידוע." : "Record only real requests and outcomes. A blank field remains unknown."}</small></div><div className="negotiation-editor-list">{applicationDraft.offerDetails.negotiationTopics.map((item) => <article key={item.id}><strong>{negotiationTopicLabel(item.topic, language)}</strong><select aria-label={`${negotiationTopicLabel(item.topic, language)} — ${language === "he" ? "סטטוס" : "status"}`} className="form-control" onChange={(event) => setApplicationDraft((current) => ({ ...current, offerDetails: { ...current.offerDetails, negotiationTopics: current.offerDetails.negotiationTopics.map((entry) => entry.id === item.id ? { ...entry, status: event.target.value as NegotiationStatus } : entry) } }))} value={item.status}>{(["Not discussed", "In discussion", "Agreed", "Declined"] as NegotiationStatus[]).map((status) => <option key={status} value={status}>{negotiationStatusLabel(status, language)}</option>)}</select><input aria-label={`${negotiationTopicLabel(item.topic, language)} — ${language === "he" ? "הצעה מקורית" : "original"}`} className="form-control" onChange={(event) => setApplicationDraft((current) => ({ ...current, offerDetails: { ...current.offerDetails, negotiationTopics: current.offerDetails.negotiationTopics.map((entry) => entry.id === item.id ? { ...entry, original: event.target.value } : entry) } }))} placeholder={language === "he" ? "הצעה מקורית" : "Original"} value={item.original} /><input aria-label={`${negotiationTopicLabel(item.topic, language)} — ${language === "he" ? "יעד" : "target"}`} className="form-control" onChange={(event) => setApplicationDraft((current) => ({ ...current, offerDetails: { ...current.offerDetails, negotiationTopics: current.offerDetails.negotiationTopics.map((entry) => entry.id === item.id ? { ...entry, target: event.target.value } : entry) } }))} placeholder={language === "he" ? "היעד שלי" : "My target"} value={item.target} /><input aria-label={`${negotiationTopicLabel(item.topic, language)} — ${language === "he" ? "תוצאה" : "outcome"}`} className="form-control" onChange={(event) => setApplicationDraft((current) => ({ ...current, offerDetails: { ...current.offerDetails, negotiationTopics: current.offerDetails.negotiationTopics.map((entry) => entry.id === item.id ? { ...entry, outcome: event.target.value } : entry) } }))} placeholder={language === "he" ? "מה סוכם" : "Agreed outcome"} value={item.outcome} /></article>)}</div></div><div className="decision-editor"><div><p><CheckCircle2 className="h-4 w-4" />{language === "he" ? "החלטה סופית" : "Final decision"}</p><small>{language === "he" ? "Carvio מתעד את ההחלטה שלכם ואינו מחליט במקומכם." : "Carvio records your decision and never makes it for you."}</small></div><div className="grid gap-4 sm:grid-cols-[1fr_180px]"><Field label={language === "he" ? "סטטוס החלטה" : "Decision status"}><select className="form-control" onChange={(event) => setApplicationDraft((current) => ({ ...current, offerDetails: { ...current.offerDetails, decisionOutcome: event.target.value as OfferDecisionOutcome } }))} value={applicationDraft.offerDetails.decisionOutcome}>{(["Undecided", "Accepted", "Declined", "More time requested"] as OfferDecisionOutcome[]).map((outcome) => <option key={outcome} value={outcome}>{offerDecisionLabel(outcome, language)}</option>)}</select></Field><Field label={language === "he" ? "תאריך החלטה" : "Decision date"}><input className="form-control" onChange={(event) => setApplicationDraft((current) => ({ ...current, offerDetails: { ...current.offerDetails, decisionDate: event.target.value } }))} type="date" value={applicationDraft.offerDetails.decisionDate} /></Field></div><Field label={language === "he" ? "נימוק ההחלטה" : "Decision rationale"}><textarea className="form-control min-h-20 resize-y" onChange={(event) => setApplicationDraft((current) => ({ ...current, offerDetails: { ...current.offerDetails, decisionReason: event.target.value } }))} placeholder={language === "he" ? "מה הכריע את ההחלטה? כתבו לעצמכם, לא לאלגוריתם." : "What shaped the decision? Write it for yourself, not an algorithm."} value={applicationDraft.offerDetails.decisionReason} /></Field><Field label={language === "he" ? "מה למדתי מהתהליך" : "What I learned"}><textarea className="form-control min-h-20 resize-y" onChange={(event) => setApplicationDraft((current) => ({ ...current, offerDetails: { ...current.offerDetails, decisionLearning: event.target.value } }))} placeholder={language === "he" ? "תובנה אחת שכדאי לקחת לתהליך הבא" : "One useful insight to carry into the next process"} value={applicationDraft.offerDetails.decisionLearning} /></Field></div></section>}
            <div className="rounded-2xl border border-teal-700/15 bg-teal-700/5 p-4"><p className="mb-4 flex items-center gap-2 text-sm font-semibold text-teal-700"><CalendarPlus className="h-4 w-4" />{language === "he" ? "ראיון או פגישה" : "Interview or meeting"}</p><div className="grid gap-4 sm:grid-cols-2"><Field label={language === "he" ? "סוג האירוע" : "Event type"}><input className="form-control" list="application-event-options" onChange={(e) => setApplicationDraft({ ...applicationDraft, eventType: e.target.value })} placeholder={language === "he" ? "בחרו או כתבו סוג אירוע" : "Choose or type an event"} value={applicationDraft.eventType} /></Field><Field label={language === "he" ? "תאריך ושעה" : "Date & time"}><input className="form-control" onChange={(e) => setApplicationDraft({ ...applicationDraft, eventDateTime: e.target.value })} type="datetime-local" value={applicationDraft.eventDateTime} /></Field></div><p className="mt-3 text-xs leading-5 text-slate-400">{language === "he" ? "לאחר השמירה אפשר להוסיף ל־Google Calendar או להוריד קובץ ‎.ics עבור Apple, Outlook, Samsung ויומנים נוספים." : "After saving, use Google Calendar or download a universal .ics file for Apple, Outlook, Samsung, and other calendars."}</p></div>
            <Field label={language === "he" ? "הערות" : "Notes"}><textarea className="form-control min-h-20 resize-y" onChange={(e) => setApplicationDraft({ ...applicationDraft, notes: e.target.value })} value={applicationDraft.notes} /></Field>
            <div className="process-stage-editor">
              <div className="process-stage-heading"><div><strong>🚦 {language === "he" ? "שלבי התהליך" : "Process stages"}</strong><small>{language === "he" ? "תאריך ורמזור נפרד לכל שלב" : "A date and traffic light for every stage"}</small></div><button className="secondary-button" onClick={() => setApplicationDraft((current) => ({ ...current, processStages: [...current.processStages, { id: makeId("stage"), name: "", date: "", trafficLight: "none" }] }))} type="button"><Plus className="h-4 w-4" />{language === "he" ? "הוספת שלב" : "Add stage"}</button></div>
              {applicationDraft.processStages.length === 0 ? <p className="process-stage-empty">{language === "he" ? "אפשר להוסיף כאן שיחת סינון, ראיון, משימה או כל שלב אחר." : "Add a screen, interview, assignment, or any other stage when needed."}</p> : <div className="process-stage-list">{applicationDraft.processStages.map((stage) => <div className="process-stage-row" key={stage.id}><input aria-label={language === "he" ? "שם השלב" : "Stage name"} className="form-control" list="process-stage-options" onChange={(event) => setApplicationDraft((current) => ({ ...current, processStages: current.processStages.map((item) => item.id === stage.id ? { ...item, name: event.target.value } : item) }))} placeholder={language === "he" ? "בחרו או כתבו שם שלב" : "Choose or type a stage"} value={stage.name} /><input aria-label={language === "he" ? "תאריך השלב" : "Stage date"} className="form-control" onChange={(event) => setApplicationDraft((current) => ({ ...current, processStages: current.processStages.map((item) => item.id === stage.id ? { ...item, date: event.target.value } : item) }))} type="date" value={stage.date} /><select aria-label={language === "he" ? "רמזור השלב" : "Stage traffic light"} className={`form-control stage-signal-select stage-signal-${stage.trafficLight}`} onChange={(event) => setApplicationDraft((current) => ({ ...current, processStages: current.processStages.map((item) => item.id === stage.id ? { ...item, trafficLight: event.target.value as TrafficLight } : item) }))} value={stage.trafficLight}><option value="none">⚪ {language === "he" ? "ללא סטטוס" : "No signal"}</option><option value="green">🟢 {language === "he" ? "עבר / מתקדם" : "Passed / progressing"}</option><option value="yellow">🟡 {language === "he" ? "ממתין" : "Waiting"}</option><option value="red">🔴 {language === "he" ? "נדחה / נסגר" : "Rejected / closed"}</option></select><button aria-label={language === "he" ? "מחיקת שלב" : "Delete stage"} className="icon-button" onClick={() => setApplicationDraft((current) => ({ ...current, processStages: current.processStages.filter((item) => item.id !== stage.id) }))} type="button"><Trash2 className="h-4 w-4" /></button></div>)}</div>}
            </div>
            </div>}
            <div className="modal-actions"><button className="secondary-button" onClick={() => setShowApplicationModal(false)} type="button">{language === "he" ? "ביטול" : "Cancel"}</button><button className="primary-button" type="submit">{language === "he" ? (editingApplicationId ? "שמירת השינויים" : "הוספת המועמדות") : (editingApplicationId ? "Save changes" : "Add application")}</button></div>
          </form>
        </Modal>
      )}

      {showDeleteLocalConfirm && (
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
      )}

      {showContactModal && (
        <Modal title={language === "he" ? (editingContactId ? "עריכת איש קשר" : "הוספת איש קשר") : (editingContactId ? "Edit contact" : "Add contact")} description={language === "he" ? "בנו היסטוריית קשר שימושית ואל תפספסו את נקודת המגע הבאה." : "Build a useful relationship history and never miss the next touchpoint."} closeLabel={language === "he" ? "סגירת החלון" : "Close modal"} onClose={() => setShowContactModal(false)}>
          <form className="space-y-5" onSubmit={saveContact}>
            <datalist id="relationship-options">{["Former colleague", "Current colleague", "Recruiter", "Hiring manager", "Referral", "Alumni connection", "Professional community", "Friend", "New connection"].map((option) => <option key={option} value={option} />)}</datalist>
            <datalist id="network-action-options">{["Send a thank-you", "Ask for a short call", "Share an update", "Follow up on referral", "Send relevant article", "Congratulate on milestone", "Schedule coffee chat", "Check in"].map((option) => <option key={option} value={option} />)}</datalist>
            <datalist id="network-event-options">{["Coffee chat", "Networking call", "Introductory call", "Mentoring conversation", "Industry event", "Follow-up meeting", "Informational interview"].map((option) => <option key={option} value={option} />)}</datalist>
            {contactDraft.linkedApplicationId && <div className="workflow-help"><figure className="workflow-illustration"><Image alt={language === "he" ? "איור של שיחת נטוורקינג מקצועית" : "Illustration of a professional networking conversation"} fill sizes="180px" src="/carvio-networking-conversation-v1.jpg" /></figure><div><strong>{language === "he" ? "השיחה תקושר למועמדות" : "This conversation will link to the application"}</strong><small>{language === "he" ? "הרשומה תישאר ב־Networking ולא תיספר כשלב ראיון." : "The record stays in Networking and will not count as an interview stage."}</small></div></div>}
            <Field label={language === "he" ? "שם איש קשר (חובה)" : "Name (required)"}><input aria-invalid={Boolean(contactNameError)} aria-describedby={contactNameError ? "contact-name-error" : undefined} onInvalid={() => setContactNameError(language === "he" ? "שם איש קשר הוא שדה חובה." : "A contact name is required.")} name="contactName" autoFocus className="form-control" onChange={(e) => { e.target.setCustomValidity(""); setContactNameError(""); setContactDraft({ ...contactDraft, name: e.target.value }); }} required value={contactDraft.name} /></Field>
            {contactNameError && <p id="contact-name-error" role="alert" className="text-sm text-red-500">{contactNameError}</p>}
            <div className="grid gap-4 sm:grid-cols-2"><Field label={language === "he" ? "חברה" : "Company"}><input className="form-control" onChange={(e) => setContactDraft({ ...contactDraft, company: e.target.value })} value={contactDraft.company} /></Field><Field label={language === "he" ? "תפקיד" : "Role"}><input className="form-control" onChange={(e) => setContactDraft({ ...contactDraft, role: e.target.value })} value={contactDraft.role} /></Field></div>
            <Field label={language === "he" ? "סוג הקשר" : "Relationship"}><input className="form-control" list="relationship-options" onChange={(e) => setContactDraft({ ...contactDraft, relationship: e.target.value })} placeholder={language === "he" ? "בחרו או כתבו סוג קשר" : "Choose or type a relationship"} value={contactDraft.relationship} /></Field>
            <div className="grid gap-4 sm:grid-cols-[1fr_190px]"><Field label={language === "he" ? "הפעולה הבאה" : "Next action"}><input className="form-control" list="network-action-options" onChange={(e) => setContactDraft({ ...contactDraft, nextAction: e.target.value })} placeholder={language === "he" ? "בחרו או כתבו פעולה" : "Choose or type an action"} value={contactDraft.nextAction} /></Field><Field label={language === "he" ? "תאריך יעד" : "Due date"}><input id="contact-next-action-due" className="form-control" onChange={(e) => setContactDraft({ ...contactDraft, nextActionDue: e.target.value })} type="date" value={contactDraft.nextActionDue} /></Field></div>
            <button aria-expanded={showContactDetails} className="progressive-toggle" onClick={() => setShowContactDetails((current) => !current)} type="button"><span><Sparkles className="h-4 w-4" /><strong>{language === "he" ? (showContactDetails ? "הסתרת פרטים נוספים" : "הוספת פרטים נוספים") : (showContactDetails ? "Hide optional details" : "Add more details")}</strong><small>{language === "he" ? "סטטוס הקשר, פרטי התקשרות, פגישה והערות" : "Signal, contact details, meeting and notes"}</small></span><ChevronDown className={`h-5 w-5 transition ${showContactDetails ? "rotate-180" : ""}`} /></button>
            {showContactDetails && <div className="progressive-content space-y-5">
            <TrafficLightPicker label={language === "he" ? "רמזור הקשר" : "Relationship signal"} language={language} onChange={(trafficLight) => setContactDraft({ ...contactDraft, trafficLight })} value={contactDraft.trafficLight} />
            <div className="grid gap-4 sm:grid-cols-2"><Field label={language === "he" ? "אימייל" : "Email"}><input className="form-control" onChange={(e) => setContactDraft({ ...contactDraft, email: e.target.value })} type="email" value={contactDraft.email} /></Field><Field label={language === "he" ? "טלפון" : "Phone"}><input className="form-control" onChange={(e) => setContactDraft({ ...contactDraft, phone: e.target.value })} type="tel" value={contactDraft.phone} /></Field></div>
            <Field label={language === "he" ? "פרופיל LinkedIn" : "LinkedIn profile"}><input className="form-control" onChange={(e) => setContactDraft({ ...contactDraft, linkedInUrl: e.target.value })} placeholder="https://linkedin.com/in/…" type="url" value={contactDraft.linkedInUrl} /></Field>
            <Field label={language === "he" ? "תאריך הקשר האחרון" : "Last contact date"}><input className="form-control" onChange={(e) => setContactDraft({ ...contactDraft, lastContactDate: e.target.value })} type="date" value={contactDraft.lastContactDate} /></Field>
            <div className="rounded-2xl border border-teal-700/15 bg-teal-700/5 p-4"><p className="mb-4 flex items-center gap-2 text-sm font-semibold text-teal-700"><CalendarPlus className="h-4 w-4" />{language === "he" ? "אירוע נטוורקינג" : "Networking event"}</p><div className="grid gap-4 sm:grid-cols-2"><Field label={language === "he" ? "סוג האירוע" : "Event type"}><input className="form-control" list="network-event-options" onChange={(e) => setContactDraft({ ...contactDraft, eventType: e.target.value })} placeholder={language === "he" ? "בחרו או כתבו סוג פגישה" : "Choose or type an event"} value={contactDraft.eventType} /></Field><Field label={language === "he" ? "תאריך ושעה" : "Date & time"}><input className="form-control" onChange={(e) => setContactDraft({ ...contactDraft, eventDateTime: e.target.value })} type="datetime-local" value={contactDraft.eventDateTime} /></Field></div><p className="mt-3 text-xs leading-5 text-slate-400">{language === "he" ? "שמרו תחילה, ואז הוסיפו את האירוע ליומן Google, Apple, Outlook, Samsung או ליומן אחר במכשיר." : "Save first, then add the event to Google, Apple, Outlook, Samsung, or another device calendar."}</p></div>
            <Field label={language === "he" ? "הערות (אופציונלי)" : "Notes (optional)"}><textarea className="form-control min-h-24 resize-y" onChange={(e) => setContactDraft({ ...contactDraft, notes: e.target.value })} value={contactDraft.notes} /></Field>
            </div>}
            <div className="modal-actions"><button className="secondary-button" onClick={() => setShowContactModal(false)} type="button">{language === "he" ? "ביטול" : "Cancel"}</button><button className="primary-button" type="submit">{language === "he" ? (editingContactId ? "שמירת השינויים" : "הוספת איש הקשר") : (editingContactId ? "Save changes" : "Add contact")}</button></div>
          </form>
        </Modal>
      )}

      {recoveryApplication && (
        <Modal title="Carvio Reset 🌿" description={`${recoveryApplication.role} at ${recoveryApplication.company} has ended. You do not have to turn this into a lesson immediately.`} closeLabel={language === "he" ? "סגירת החלון" : "Close modal"} onClose={() => setRecoveryApplication(null)}>
          <form className="space-y-5" onSubmit={submitRecovery}>
            <div className="reset-message"><span className="text-3xl">🫶</span><div><p className="font-semibold text-emerald-100">This one process does not measure your professional value.</p><p className="mt-1 text-sm leading-6 text-slate-300">You can pause here, reflect only if it helps, or choose one small action. There is no correct response.</p></div></div>
            <fieldset><legend className="text-sm font-semibold text-slate-200">What would feel most useful right now?</legend><div className="mt-3 grid gap-2 sm:grid-cols-2">{([
              ["I need a moment", "🌙", "Pause without adding pressure"],
              ["Help me learn", "🔍", "Keep useful lessons, not blame"],
              ["Help me close the loop", "💌", "Send a gracious final message"],
              ["Help me move forward", "🌱", "Choose one manageable action"],
            ] as [RecoveryNeed, string, string][]).map(([need, emoji, detail]) => <button aria-pressed={recoveryNeed === need} className={`recovery-choice ${recoveryNeed === need ? "recovery-choice-active" : ""}`} key={need} onClick={() => setRecoveryNeed(need)} type="button"><span className="text-2xl">{emoji}</span><span><strong className="block text-sm text-slate-100">{need}</strong><span className="mt-1 block text-xs text-slate-400">{detail}</span></span></button>)}</div></fieldset>
            {recoveryNeed === "I need a moment" ? <div className="rounded-2xl border border-indigo-400/15 bg-indigo-400/5 p-5 text-center"><span className="text-4xl">🌙</span><p className="mt-3 font-semibold">Pausing is a valid next step.</p><p className="mx-auto mt-2 max-w-md text-sm leading-6 text-slate-400">Carvio can hold the details. You do not need to solve the search today. Choose a gentle reminder below—or simply save this pause.</p></div> : <>
              <Field label="What worked well or felt stronger this time? (optional)"><textarea className="form-control min-h-20 resize-y" defaultValue={activeRecoveryEntry?.whatWorked} name="whatWorked" placeholder="A conversation, answer, connection, preparation step…" /></Field>
              <Field label="What would be useful to carry forward? (optional)"><textarea className="form-control min-h-20 resize-y" defaultValue={activeRecoveryEntry?.learning} name="learning" placeholder="One learning—not a judgment about yourself" /></Field>
              <Field label="What was outside your control? (optional)"><textarea className="form-control min-h-20 resize-y" defaultValue={activeRecoveryEntry?.outsideControl} name="outsideControl" placeholder="Internal candidate, changed budget, timing, team decision…" /></Field>
            </>}
            {recoveryNeed === "Help me close the loop" && <button className="secondary-button w-full border-teal-700/20 bg-teal-700/5" onClick={() => { setMessageProfile({ ...emptyMessageProfile, recipientType: "Recruiter", intent: "Thank them", tone: "Warm & professional", company: recoveryApplication.company, role: recoveryApplication.role, senderName: userProfile.name }); setMessageContext({ applicationLabel: `${recoveryApplication.role} · ${recoveryApplication.company}`, contactLabel: "", loadedFields: ["company", "role", userProfile.name && "sender"].filter(Boolean) as string[] }); setGeneratedMessage(""); setMessageSubjectDraft(""); setShowEmailHandoff(false); setRecoveryApplication(null); navigateToSection("message-studio"); }} type="button">💌 Open a thank-you message in Message Studio</button>}
      applicationId: application.id,
      contactId: linkedContact?.id,
            <Field label="One gentle next step"><input className="form-control" defaultValue={activeRecoveryEntry?.nextAction} name="nextAction" placeholder={recoveryNeed === "I need a moment" ? "Return to Carvio tomorrow afternoon" : "e.g. Send one thank-you note, then stop for today"} /></Field>
            <div className="rounded-xl bg-white/[0.03] p-3 text-xs leading-5 text-slate-500">If the feelings become overwhelming or extend beyond the job search, consider speaking with someone you trust or a qualified professional. Carvio is here to support reflection, not replace human care.</div>
            <div className="modal-actions"><button className="secondary-button" onClick={() => setRecoveryApplication(null)} type="button">Not now</button><button className="primary-button bg-emerald-500 hover:bg-emerald-400" type="submit"><HeartHandshake className="h-4 w-4" /> Save my reset</button></div>
          </form>
        </Modal>
      )}

      {showFeedbackModal && (
        <Modal title="Carvio Pilot Feedback 🧪" description="Eight focused questions. Be candid—the founders are using this feedback to decide what to improve next." closeLabel={language === "he" ? "סגירת החלון" : "Close modal"} onClose={() => setShowFeedbackModal(false)} wide>
          <form className="space-y-4" onSubmit={submitFeedback}>
            <div className="rounded-2xl border border-amber-400/15 bg-amber-400/5 p-4 text-sm leading-6 text-slate-300">Rate each item from <strong className="text-white">1 — needs major improvement</strong> to <strong className="text-white">5 — excellent</strong>. Every written comment is optional but extremely useful.</div>
            <div className="grid gap-4 lg:grid-cols-2">{pilotQuestions.map((question, index) => <fieldset className="feedback-question" key={question}><legend className="text-sm font-semibold leading-6 text-slate-100"><span className="mr-2 text-amber-300">{index + 1}.</span>{question}</legend><div className="mt-3 grid grid-cols-5 gap-1.5">{[1, 2, 3, 4, 5].map((score) => <label className="feedback-score" key={score}><input className="peer sr-only" defaultChecked={score === 4} name={`score-${index}`} required type="radio" value={score} /><span className="feedback-score-face">{score === 1 ? "😞" : score === 2 ? "😕" : score === 3 ? "😐" : score === 4 ? "🙂" : "🤩"}</span><span className="text-xs">{score}</span></label>)}</div><textarea aria-label={`Additional comment for: ${question}`} className="form-control mt-3 min-h-20 resize-y" name={`comment-${index}`} placeholder="Optional: tell us why you chose this score…" /></fieldset>)}</div>
            <Field label="9. Anything else you want the founders to know?"><textarea className="form-control min-h-32 resize-y" name="openFeedback" placeholder="Tell us anything about the product, interface, features, search quality, emotions, frustrations, or ideas. Nothing is too small." /></Field>
            <p className="rounded-xl border border-cyan-400/15 bg-cyan-400/5 p-3 text-sm leading-6 text-slate-300">Press the button below and Carvio will open Gmail with every answer already addressed to the founders. You only need to press <strong className="text-white">Send</strong>. A backup is also saved in this browser.</p>
            {feedbackError && <p className="rounded-xl border border-rose-400/20 bg-rose-400/10 p-3 text-sm text-rose-200" role="alert">{feedbackError}</p>}
            <div className="modal-actions"><button className="secondary-button" onClick={() => setShowFeedbackModal(false)} type="button">Maybe later</button><button className="primary-button bg-amber-400 hover:bg-amber-300" type="submit"><Send className="h-4 w-4" /> Open feedback in Gmail</button></div>
          </form>
        </Modal>
      )}
    </main>
  );
}

function EmptyState({ icon, title, text, action, onAction, art }: { icon: ReactNode; title: string; text: string; action: string; onAction: () => void; art?: { src: string; alt: string } }) {
  return (
    <div className="rounded-2xl border border-dashed border-white/15 bg-[radial-gradient(circle_at_top,_rgba(34,211,238,0.08),_transparent_60%)] px-5 py-12 text-center">
      {art ? <figure className="carvio-art carvio-art-empty"><Image alt={art.alt} height={192} loading="lazy" sizes="144px" src={art.src} width={192} /></figure> : <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-2xl border border-cyan-400/15 bg-cyan-400/10 text-cyan-300 shadow-lg shadow-cyan-950/30">{icon}</div>}
      <h3 className="mt-4 font-semibold">{title}</h3><p className="mx-auto mt-1 max-w-sm text-sm text-slate-400">{text}</p>
      <button className="primary-button mt-5" onClick={onAction} type="button"><Plus className="h-4 w-4" />{action}</button>
    </div>
  );
}

function TrafficLightPicker({ label, value, language, onChange }: { label: string; value: TrafficLight; language: Language; onChange: (value: TrafficLight) => void }) {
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

function RadarChart({ data }: { data: { label: string; value: number }[] }) {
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

function OpportunityMatrix({ data, language }: {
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

