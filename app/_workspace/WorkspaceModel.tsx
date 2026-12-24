import { pdfItemsToText, normalizeExtracted } from "@/lib/cv-extract";
import { type InterviewKind } from "@/lib/interview-quick-brief";
import { evidenceForRequirements, restorableRequirementEvidence } from "@/lib/evidence-links";
import { migrateSource, type ProductEventName, type MessageProfile, type UsageIntent, type SourceType } from "@/lib/decision-support";
import { splitRequirementText, uniqueRequirements, requirementCategory, withLegacyRequirements } from "@/lib/job-requirements";
import { FileCheck2, MessagesSquare, Scale, Sparkles, Target } from "lucide-react";

export const APPLICATIONS_KEY = "carvio.applications.v1";

export const CONTACTS_KEY = "carvio.contacts.v1";

export const FEEDBACK_KEY = "carvio.feedback.v1";

export const PILOT_FEEDBACK_EMAIL = "carvio.team@gmail.com";

export const RESUMES_KEY = "carvio.resumes.v1";

export const SEARCH_PROFILE_KEY = "carvio.search-profile.v1";

export const RECOVERY_KEY = "carvio.recovery.v1";

export const THEME_KEY = "carvio.theme.v2";

export const THEME_EXPLICIT_KEY = "carvio.theme-explicit.v2";

export const PROFILE_KEY = "carvio.profile.v1";

export const CHECKIN_KEY = "carvio.checkin.v1";

export const LANGUAGE_KEY = "carvio.language.v1";

export const LANDING_KEY = "carvio.landing-seen.v1";

const ANALYTICS_SAMPLE_PACK_KEY = "carvio.analytics-sample-pack.v1";

export const ACTION_EVENTS_KEY = "carvio.action-events.v1";

export const SEARCH_TASKS_KEY = "carvio.search-tasks.v1";

export const WORKSPACE_LAST_VISIT_KEY = "carvio.workspace-last-visit.v1";

export type SearchTask = { id: string; role: string; location: string; action: string; due: string; completed: boolean };

export const applicationStatuses = [
  "Considering",
  "Applied",
  "Interview",
  "Offer",
  "Accepted",
  "Follow-up due",
  "Rejected",
  "Withdrawn",
] as const;

export type ApplicationStatus = (typeof applicationStatuses)[number];

export const isClosedApplicationStatus = (status: ApplicationStatus) => ["Accepted", "Rejected", "Withdrawn"].includes(status);

export const isActiveApplicationStatus = (status: ApplicationStatus) => !isClosedApplicationStatus(status);

export const isSubmittedApplicationStatus = (status: ApplicationStatus) => status !== "Considering";

export type ApplicationMeetingFilter = "all" | "upcoming" | "past" | "unscheduled";

export type ApplicationSort =
  | "meeting-soonest"
  | "meeting-latest"
  | "applied-newest"
  | "applied-oldest"
  | "company-az"
  | "role-az"
  | "stage"
  | "priority";

export type ContactMeetingFilter = "all" | "upcoming" | "past" | "unscheduled";

export type ContactSort = "next-action" | "meeting-soonest" | "recent-contact" | "name-az" | "company-az" | "health";

export const trafficLights = ["none", "green", "yellow", "red"] as const;

export type TrafficLight = (typeof trafficLights)[number];

export type AppView = "home" | "search" | "applications" | "networking" | "tools" | "more";

export type CareerTool = "studio" | "social" | "cv" | "interview" | "offer";

export type ApplicationViewMode = "table" | "kanban" | "calendar";

export type ProcessStage = { id: string; name: string; date: string; dateTime?: string; trafficLight: TrafficLight; note?: string; nextTask?: string };

export type RequirementCategory = "Experience" | "Skills" | "Tools" | "Education" | "Other";

export type RequirementEvidence = { id?: string; requirement: string; evidence: string; category?: RequirementCategory };

type ReadinessStatus = "complete" | "improve" | "missing";

export type ReadinessTarget = "job-url" | "job-description" | "requirements" | "evidence" | "contact" | "next-action";

type ReadinessItem = { target: ReadinessTarget; status: ReadinessStatus; label: string; detail: string; action: string; group: "role" | "application" };

export type InterviewPreparation = {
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

export type NegotiationStatus = "Not discussed" | "In discussion" | "Agreed" | "Declined";

export type OfferDecisionOutcome = "Undecided" | "Accepted" | "Declined" | "More time requested";

type NegotiationTopic = {
  id: string;
  topic: "Base salary" | "Bonus" | "Equity" | "Title / level" | "Work model" | "Start date";
  status: NegotiationStatus;
  original: string;
  target: string;
  outcome: string;
};

export type OfferDetails = {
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

export const workModels = ["", "Remote", "Hybrid", "On-site"] as const;

export const priorities = ["Low", "Medium", "High"] as const;

export type Application = {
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

export type Contact = {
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

export type Feedback = {
  id: string;
  answers: { question: string; score: number; comment: string }[];
  openFeedback: string;
  submittedAt: string;
};

export type ResumeFile = {
  id: string;
  name: string;
  size: number;
  type: string;
  addedAt: string;
  extractedText: string;
  readState?: "ready" | "empty" | "unsupported" | "too-large" | "error";
};

export type MessageContext = {
  applicationId?: string;
  contactId?: string;
  applicationLabel: string;
  contactLabel: string;
  loadedFields: string[];
  contactNextAction?: string;
  contactGoalPending?: boolean;
};

export type RecoveryNeed = "I need a moment" | "Help me learn" | "Help me close the loop" | "Help me move forward";

export type RecoveryEntry = {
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

export type UserProfile = {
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

export type DailyMood = "" | "ready" | "low" | "difficult";

export type ActionEvent = {
  id: string;
  name: ProductEventName;
  targetId: string;
  occurredAt: string;
  properties: Record<string, string | number | boolean>;
};

export type JobInboxItem = {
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

export type Language = "en" | "he";

export type ColorTheme = "dark" | "light" | "ocean" | "plum";

export type SocialPlatform = "LinkedIn" | "Instagram" | "Facebook";

export type PostProfile = {
  platform: SocialPlatform;
  topic: string;
  audience: string;
  goal: "Share expertise" | "Tell a story" | "Start a conversation" | "Celebrate a milestone" | "Job-search visibility";
  tone: "Thoughtful" | "Bold" | "Warm" | "Practical" | "Inspirational";
  length: "Short" | "Medium" | "Long";
  keyPoint: string;
  callToAction: string;
};

export const emptyUserProfile: UserProfile = { name: "", avatarDataUrl: "", targetRole: "", location: "", seniority: "", weeklyGoal: "5", challenge: "Applications", completed: false };

export const emptyPostProfile: PostProfile = { platform: "LinkedIn", topic: "", audience: "", goal: "Share expertise", tone: "Thoughtful", length: "Medium", keyPoint: "", callToAction: "" };

export const uiCopy = {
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

export type ApplicationDraft = Omit<Application, "id">;

export type ContactDraft = Omit<Contact, "id">;

export type QuickUpdateDraft = Pick<Application, "status" | "trafficLight" | "nextStep" | "nextStepDue" | "eventType" | "eventDateTime">;

export const roleSuggestions = ["Supply Chain Manager", "Operations Manager", "Procurement Manager", "Logistics Manager", "HR Business Partner", "Senior HR Business Partner", "People Partner", "HR Manager", "People Operations Manager", "Talent Acquisition Partner", "Organizational Development Manager", "Employee Experience Manager"];

export const pilotQuestions = [
  "How easy was it to understand what Carvio does?",
  "How easy was it to add and manage applications?",
  "How useful was the Networking area?",
  "How valuable was Precision Job Search?",
  "How useful were the insights and recommendations?",
  "How helpful did Message Studio feel?",
  "How supportive and appropriate was Carvio Reset?",
  "How likely are you to use Carvio again next week?",
];

export const emptyMessageProfile: MessageProfile = { recipientType: "Recruiter", tone: "Warm & professional", intent: "Introduce myself", recipientName: "", recipientEmail: "", company: "", role: "", senderName: "", value: "", context: "" };

export const statusStyles: Record<ApplicationStatus, string> = {
  Considering: "border-cyan-400/25 bg-cyan-400/10 text-cyan-800",
  Applied: "border-sky-400/25 bg-sky-400/10 text-sky-800",
  Interview: "border-teal-700/25 bg-teal-700/10 text-teal-700",
  Offer: "border-emerald-400/25 bg-emerald-400/10 text-emerald-200",
  Accepted: "border-teal-500/30 bg-teal-500/12 text-teal-700",
  "Follow-up due": "border-amber-400/30 bg-amber-400/10 text-amber-200",
  Rejected: "border-rose-400/20 bg-rose-400/10 text-rose-200",
  Withdrawn: "border-slate-400/20 bg-slate-400/10 text-slate-300",
};

export const emptyApplication: ApplicationDraft = {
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

export const emptyContact: ContactDraft = {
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
export const HOME_TOOL_IDS = ["studio", "interview", "cv"] as const;

// The offer review tool is switched off for now (kept in code so it can return).
export const OFFER_REVIEW_ENABLED = false;

// The post writer is switched off for now too (kept in code so it can return).
export const SOCIAL_POST_ENABLED = false;

export const PICKER_TOOL_IDS = (["studio", "interview", "cv", ...(OFFER_REVIEW_ENABLED ? ["offer"] : []), ...(SOCIAL_POST_ENABLED ? ["social"] : [])]) as readonly CareerTool[];

export function careerToolMeta(language: string) {
  const he = language === "he";
  return {
    studio: { Icon: MessagesSquare, title: he ? "כתיבת פנייה אישית" : "Write a personal message", detail: he ? "פנייה, מעקב או הודעת תודה" : "Outreach, follow-up or thank-you" },
    interview: { Icon: Target, title: he ? "הכנה לראיון" : "Prepare for an interview", detail: he ? "שאלות ותרגול לפי המשרה" : "Role-specific questions and practice" },
    cv: { Icon: FileCheck2, title: he ? "התאמת קורות חיים למשרה" : "Match your CV to a job", detail: he ? "שורות מתאימות, פערים וסדר מוצע" : "Matching lines, gaps and a suggested order" },
    offer: { Icon: Scale, title: he ? "בדיקת הצעה" : "Review an offer", detail: he ? "תנאים, פערים ושאלות להחלטה" : "Terms, gaps, and decision questions" },
    social: { Icon: Sparkles, title: he ? "כתיבת פוסט מקצועי" : "Write a professional post", detail: he ? "רעיון קצר לפרסום בשליטתכם" : "A concise draft you control" },
  } as const;
}

export const demoResume: ResumeFile = {
  id: "demo-cv", name: "Sample CV (demo, fictional).txt", size: 900, type: "text/plain", addedAt: "2026-07-01", readState: "ready",
  extractedText: [
    "Led a design system used by six product teams, with shared components and accessibility guidelines.",
    "Ran user research and usability testing for a checkout redesign across three markets.",
    "Worked daily with product managers and engineers to ship a mobile onboarding flow.",
    "Shipped end-to-end product work from discovery to launch for a subscription app.",
  ].join("\n"),
};

export const demoProfile = { name: "Dana Demo (sample)", targetRole: "Senior Product Designer", professionalSummary: "Sample profile: product designer focused on design systems and research-led product work." };

export const demoApplications: Partial<Application>[] = [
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

export const demoContacts: Contact[] = [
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

export function makeId(prefix: string) {
  return `${prefix}-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
}

export function readStored<T>(key: string, fallback: T): T {
  try {
    const value = workspaceStorage().getItem(key);
    return value ? (JSON.parse(value) as T) : fallback;
  } catch {
    return fallback;
  }
}

export function workspaceStorage(): Storage {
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

export function displayApplicationAction(application: Application, language: Language) {
  if (language === "he" && application.id.startsWith("demo-app-")) {
    return hebrewDemoActions[application.nextStep] || application.nextStep;
  }
  return application.nextStep;
}

export function relativeDemoApplications() {
  const date = (offset: number) => { const value = new Date(); value.setDate(value.getDate() + offset); return `${value.getFullYear()}-${String(value.getMonth() + 1).padStart(2, "0")}-${String(value.getDate()).padStart(2, "0")}`; };
  return demoApplications.map((item, index) => ({ ...item, appliedDate: date(-7 - index), lastActivityAt: new Date().toISOString(), nextStepDue: item.nextStepDue ? `${date(1 + index)}T10:00` : "", eventDateTime: item.eventDateTime ? `${date(2 + index)}T11:00` : "", processStages: item.processStages?.map((stage, i) => ({ ...stage, date: date(-3 + i), dateTime: undefined })) }));
}

export function normalizeApplication(input: Partial<Application>): Application {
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

export function normalizeContact(value: Partial<Contact> & { companyRole?: string }): Contact {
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

export function isPast(dateValue: string) {
  if (!dateValue) return false;
  const endOfDay = new Date(/^\d{4}-\d{2}-\d{2}$/.test(dateValue) ? `${dateValue}T23:59:59` : dateValue);
  return endOfDay.getTime() < Date.now();
}

export function daysPast(dateValue: string) {
  if (!dateValue || !isPast(dateValue)) return 0;
  const timestamp = new Date(/^\d{4}-\d{2}-\d{2}$/.test(dateValue) ? `${dateValue}T23:59:59` : dateValue).getTime();
  return Number.isFinite(timestamp) ? Math.max(1, Math.floor((Date.now() - timestamp) / 86400000)) : 0;
}

export function workspaceActionReason(application: Application, language: "en" | "he") {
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

export function syncRequirementEvidence(requirements: string, current: RequirementEvidence[]) {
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

export function jobReadinessChecklist(application: Application, language: "en" | "he") {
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

export function offerReadiness(application: Application, language: "en" | "he") {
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

export function negotiationTopicLabel(topic: NegotiationTopic["topic"], language: "en" | "he") {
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

export function negotiationStatusLabel(status: NegotiationStatus, language: "en" | "he") {
  if (language === "en") return status;
  return ({
    "Not discussed": "טרם נדון",
    "In discussion": "בדיון",
    Agreed: "אושר",
    Declined: "נדחה",
  } as Record<NegotiationStatus, string>)[status];
}

export function offerDecisionLabel(outcome: OfferDecisionOutcome, language: "en" | "he") {
  if (language === "en") return outcome;
  return ({
    Undecided: "טרם התקבלה החלטה",
    Accepted: "ההצעה התקבלה",
    Declined: "ההצעה נדחתה",
    "More time requested": "התבקשה הארכה",
  } as Record<OfferDecisionOutcome, string>)[outcome];
}

export function landingVisibleForUrl(search: string) {
  const params = new URLSearchParams(search);
  if (params.get("welcome") === "1") return true;
  return params.get("workspace") !== "1";
}

export function formatDate(language: Language, value: string, includeTime = false) {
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

export function googleCalendarUrl(title: string, dateTime: string, details: string, location = "") {
  const dates = calendarDates(dateTime);
  const params = new URLSearchParams({ action: "TEMPLATE", text: title, dates: dates.google, details, location });
  return `https://calendar.google.com/calendar/render?${params.toString()}`;
}

export function outlookCalendarUrl(title: string, dateTime: string, details: string, location = "") {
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

export function applicationCalendarEvent(application: Application, language: Language): ApplicationCalendarEvent | null {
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

export function openGoogleCalendar(title: string, dateTime: string, details: string, location = "") {
  if (!dateTime) return;
  window.open(googleCalendarUrl(title, dateTime, details, location), "_blank", "noopener,noreferrer");
}

export function downloadICS(title: string, dateTime: string, details: string, location = "") {
  if (!dateTime) return;
  const ics = calendarICS(title, dateTime, details, location);
  const url = URL.createObjectURL(new Blob([ics], { type: "text/calendar;charset=utf-8" }));
  const link = document.createElement("a");
  link.href = url;
  link.download = `${title.replace(/[^a-z0-9]+/gi, "-").toLowerCase() || "carvio-event"}.ics`;
  link.click();
  URL.revokeObjectURL(url);
}

export function formatFileSize(bytes: number) {
  if (bytes < 1024 * 1024) return `${Math.max(1, Math.round(bytes / 1024))} KB`;
  return `${(bytes / 1024 / 1024).toFixed(1)} MB`;
}

export function parseSalaryExpectation(value: string) {
  const numbers = value.replace(/,/g, "").match(/\d+(?:\.\d+)?/g)?.map(Number).filter((number) => Number.isFinite(number)) || [];
  if (!numbers.length) return null;
  const normalized = numbers.map((number) => /\bk\b/i.test(value) && number < 1000 ? number * 1000 : number);
  return normalized.reduce((sum, number) => sum + number, 0) / normalized.length;
}

export async function extractResumeText(file: File) {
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

export function companyLogoFromWebsite(value: string) {
  const raw = value.trim();
  if (!raw) return "";
  try {
    const url = new URL(/^https?:\/\//i.test(raw) ? raw : `https://${raw}`);
    return `https://www.google.com/s2/favicons?domain=${encodeURIComponent(url.hostname)}&sz=128`;
  } catch {
    return "";
  }
}

export function generateSocialPost(profile: PostProfile, language: Language) {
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

export const trafficLightMeta: Record<TrafficLight, { label: string; dot: string; card: string }> = {
  none: { label: "No signal", dot: "bg-white", card: "border-white/10" },
  green: { label: "Progressing", dot: "bg-emerald-400", card: "border-emerald-400/25" },
  yellow: { label: "Waiting", dot: "bg-amber-400", card: "border-amber-400/25" },
  red: { label: "Blocked / closed", dot: "bg-rose-400", card: "border-rose-400/25" },
};
