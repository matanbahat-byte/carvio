/**
 * The role families CARVIO recognises, with the Hebrew and English names people use for them.
 *
 * Each concept lists the words that must all appear in a title (one alternative per group),
 * the words that rule a title out (a different job that shares a word), the adjacent concepts
 * that may be shown as related, and - where seniority defines the role - the levels it covers.
 *
 * Adding a role family is a data change here, not a code change.
 */
import type { RoleConcept } from "./role-concepts.ts";

const SW_WORDS = ["software", "backend", "back end", "frontend", "front end", "full stack", "fullstack", "full-stack", "devops", "sre", "mobile", "android", "ios", "python", "java", "golang", "node", "react", "platform", "cloud", "embedded", "firmware", "algorithms", "infrastructure", "server", "web", "api", "sdk", "compiler", "gpu"];
const SW_ROLES = ["engineer", "engineering", "developer", "programmer", "architect", "coder", "dev"];
const HW_WORDS = ["hardware", "hw", "board", "pcb", "asic", "chip", "silicon", "rf", "analog", "mixed signal", "physical design", "layout", "electrical", "power", "validation", "firmware", "electronics", "vlsi", "dft", "dsp"];
const HW_ROLES = ["engineer", "engineering", "designer", "architect", "technician", "developer"];
const QA_WORDS = ["qa", "quality assurance", "test", "tests", "tester", "testing", "verification", "automation"];
const QA_ROLES = ["engineer", "engineering", "tester", "specialist", "automation", "qa", "analyst", "technician"];
const SUPPLY_ROLES = ["manager", "management", "planner", "planning", "specialist", "coordinator", "director", "head", "lead", "buyer", "analyst", "supervisor"];
const PEOPLE_WORDS = ["hr", "human resources", "people"];

/** Concepts that name a role family. A query resolves to these first. */
export const ROLE_CONCEPTS: readonly RoleConcept[] = [
  {
    id: "software_engineering", family: "software",
    core: [SW_WORDS, SW_ROLES],
    veto: ["sales", "marketing", "support", "recruiter", "mechanical", "electrical", "hardware", "qa", "tester", "test", "manager", "director", "head", "vp"],
    related: ["qa_engineering", "data_science", "data_analyst", "platform_engineering", "security_engineering"],
  },
  {
    id: "platform_engineering", family: "software",
    core: [["devops", "sre", "site reliability", "platform", "infrastructure", "cloud"], SW_ROLES],
    veto: ["manager", "director", "head", "vp"],
    related: ["software_engineering", "security_engineering"],
  },
  {
    id: "qa_engineering", family: "qa",
    core: [QA_WORDS, QA_ROLES],
    // "software testing" names the role without a role word, so it has to be listed as a phrase.
    phrases: ["software testing", "בדיקות תוכנה"],
    veto: ["manager", "director", "head", "vp", "digital", "chip", "asic", "analog", "physical", "hardware", "rtl", "dft"],
    related: ["software_engineering"],
  },
  {
    id: "hardware_engineering", family: "hardware",
    core: [HW_WORDS, HW_ROLES],
    veto: ["software", "backend", "frontend", "sales", "recruiter", "marketing", "manager", "director", "head", "vp"],
    related: ["mechanical_engineering", "software_engineering"],
  },
  {
    id: "mechanical_engineering", family: "hardware",
    core: [["mechanical", "mech", "machining", "machine", "machines", "machinist"], ["engineer", "engineering", "designer", "technician"]],
    veto: ["software", "sales", "recruiter", "manager", "director", "head"],
    related: ["hardware_engineering"],
  },
  {
    id: "product_management", family: "product",
    core: [["product"], ["manager", "management", "owner", "lead", "director", "head"]],
    veto: ["project", "program", "marketing", "design", "designer", "analytics", "sales", "operations", "support", "success", "recruiter"],
    related: ["project_management", "product_design"],
  },
  {
    id: "project_management", family: "operations",
    core: [["project", "program", "programme", "pmo"], ["manager", "management", "lead", "director", "coordinator", "head"]],
    veto: ["product"],
    related: ["operations_management", "product_management"],
  },
  {
    id: "data_analyst", family: "data",
    // "Financial Analyst" is a finance job: it belongs to the accounting family, not here.
    core: [["data", "analytics", "bi", "business intelligence", "product"], ["analyst"]],
    veto: ["scientist", "engineer", "architect", "manager", "director", "head"],
    related: ["data_science", "finance_accounting"],
  },
  {
    id: "data_science", family: "data",
    core: [["scientist", "science", "machine learning", "ml", "research scientist", "applied scientist"]],
    veto: ["analyst", "manager", "director", "head", "vp"],
    related: ["data_analyst", "software_engineering"],
  },
  {
    id: "hr_partner", family: "people",
    // "partner" on its own is any partnership role, and "talent" alone is learning and
    // development: "Talent Development & Culture Partner" is not an HR business partner.
    // A bare "Talent Partner" is still caught by the phrase below.
    core: [["hrbp", "business partner", "people partner", "generalist"], PEOPLE_WORDS],
    phrases: ["hrbp", "hr business partner", "people partner", "people business partner", "hr generalist", "human resources generalist", "talent partner"],
    veto: ["recruit", "recruiter", "recruiting", "recruitment", "sourcer", "talent acquisition"],
    related: ["hr_management", "recruiter"],
  },
  {
    id: "hr_management", family: "people",
    core: [PEOPLE_WORDS, ["manager", "management", "director", "head", "lead", "operations"]],
    // Office and facilities management are different jobs that borrow the word people.
    veto: ["recruit", "recruiter", "recruiting", "recruitment", "sourcer", "talent acquisition", "office", "facilities"],
    related: ["hr_partner", "recruiter"],
  },
  {
    id: "recruiter", family: "people",
    core: [["recruit", "recruiter", "recruiting", "talent acquisition", "sourcing", "sourcer"], ["specialist", "partner", "manager", "lead", "coordinator", "acquisition", "recruit", "recruiter", "sourcer", "talent"]],
    related: ["hr_partner", "hr_management"],
  },
  {
    id: "supply_chain", family: "operations",
    core: [["supply chain", "supply", "inventory", "materials", "spares", "warehouse", "s&op"], SUPPLY_ROLES],
    veto: ["generation", "marketing", "gen", "campaign", "creative"],
    related: ["planning", "procurement", "logistics", "demand_planning"],
  },
  {
    id: "demand_planning", family: "operations",
    core: [["demand"], ["planner", "planning", "analyst", "forecast", "forecasting"]],
    veto: ["generation", "marketing", "gen", "campaign", "partnerships", "operations"],
    related: ["planning", "supply_chain"],
  },
  {
    id: "planning", family: "operations",
    core: [["planner", "planning", "scheduler", "scheduling", "forecast", "forecasting", "s&op"], ["planner", "planning", "manager", "analyst", "specialist", "scheduler"]],
    veto: ["financial", "fp&a", "budget", "marketing", "generation", "workforce", "resource", "urban", "city", "production", "engineer", "kubernetes", "devops", "software"],
    related: ["supply_chain", "demand_planning", "operations_management"],
  },
  {
    id: "procurement", family: "operations",
    core: [["procurement", "purchasing", "buyer", "buying", "sourcing", "category", "vendor"], ["manager", "management", "specialist", "coordinator", "lead", "director", "buyer", "analyst"]],
    related: ["supply_chain", "logistics"],
  },
  {
    id: "logistics", family: "operations",
    core: [["logistics", "shipping", "warehouse", "distribution", "freight"], ["manager", "management", "director", "head", "lead"]],
    related: ["logistics_coordination", "supply_chain", "procurement"],
  },
  {
    id: "logistics_coordination", family: "operations",
    core: [["logistics", "shipping", "warehouse", "distribution", "freight"], ["coordinator", "specialist", "planner", "clerk", "supervisor"]],
    related: ["logistics", "supply_chain"],
  },
  {
    id: "customer_success", family: "customer",
    core: [["customer success", "customer experience", "technical account", "csm"], ["manager", "lead", "specialist", "engineer", "director", "associate", "success"]],
    phrases: ["csm"],
    veto: ["customer service", "support representative"],
    related: ["customer_service"],
  },
  {
    id: "account_executive", family: "sales",
    core: [["account executive", "sales development", "business development", "account manager", "sdr", "bdr"], ["executive", "representative", "manager", "specialist", "development", "sdr", "bdr", "account"]],
    phrases: ["ae", "sdr", "bdr"],
    veto: ["accountant", "bookkeeper", "controller", "audit"],
    related: ["sales_management"],
  },
  {
    id: "sales_management", family: "sales",
    core: [["sales", "revenue", "מכירות"], ["manager", "management", "director", "head", "lead", "vp"]],
    veto: ["operations", "marketing", "engineer", "engineering", "development", "support", "enablement", "recruiter"],
    related: ["account_executive"],
  },
  {
    id: "operations_management", family: "operations",
    core: [["operations", "תפעול"], ["manager", "management", "director", "head", "lead"]],
    veto: ["sales", "marketing", "security", "devops", "it", "network", "facilities", "supply", "customer", "revenue", "people", "hr", "engineering", "data"],
    vetoRelatedTier: 1,
    related: ["project_management", "supply_chain"],
  },
  {
    id: "product_design", family: "design",
    // "interaction" alone must not satisfy both groups: that made "Senior AI Software
    // Engineer- People & Interactions" read as a design job.
    core: [["designer", "ux", "ui", "visual", "graphic", "interaction", "design"], ["product", "ux", "ui", "visual", "graphic", "designer", "brand"]],
    veto: ["product manager", "marketing", "engineer", "chip", "analog", "hardware", "physical", "researcher", "architect", "software", "ai", "backend", "frontend", "qa"],
    related: ["product_management"],
  },
  {
    id: "finance_accounting", family: "finance",
    core: [["accountant", "accounting", "bookkeeper", "bookkeeping", "controller", "finance", "financial", "payroll", "billing", "audit", "cpa"], ["accountant", "accounting", "bookkeeper", "bookkeeping", "controller", "analyst", "manager", "specialist", "clerk", "finance", "audit", "payroll"]],
    // "רו״ח" is the abbreviation people actually type; it carries no role word to match on.
    phrases: ["רו״ח", "רו׳ח", "רואה חשבון", "רואת חשבון"],
    veto: ["sales", "account executive"],
    related: ["data_analyst"],
  },
  {
    id: "marketing", family: "marketing",
    core: [["marketing", "growth", "brand", "content", "seo", "demand generation", "communications"], ["manager", "management", "lead", "specialist", "director", "head", "marketer", "analyst", "coordinator"]],
    related: ["product_management"],
  },
  {
    id: "customer_service", family: "customer",
    core: [["customer service", "customer support", "call center", "support", "service"], ["representative", "agent", "specialist", "manager", "support", "service", "associate"]],
    veto: ["customer success", "software", "engineer", "engineering", "developer", "devops", "cloud", "data", "ai"],
    related: ["customer_success"],
  },
  {
    id: "chemical_engineering", family: "hardware",
    core: [["chemical", "process"], ["engineer", "engineering", "technologist"]],
    veto: ["software", "data", "sales"],
    related: ["mechanical_engineering", "hardware_engineering"],
  },
  {
    id: "nursing", family: "medical",
    core: [["nurse", "nursing", "midwife", "סיעוד", "אחות"]],
  },
  {
    id: "driving", family: "operations",
    core: [["driver", "driving", "chauffeur"]],
    // "Autonomous driving" research is a software job, not a driver.
    veto: ["software", "embedded", "linux", "kernel", "network", "engineer", "engineering", "autonomous", "algorithm", "researcher", "assistance", "adas"],
  },
  {
    id: "technician", family: "operations",
    core: [["technician", "tech", "mechanic"]],
    related: ["mechanical_engineering", "hardware_engineering"],
  },
  {
    id: "legal", family: "legal",
    core: [["legal", "counsel", "attorney", "lawyer", "paralegal", "law"]],
    related: ["compliance", "finance_accounting"],
  },
  {
    id: "compliance", family: "legal",
    core: [["compliance", "aml", "kyc", "regulatory", "sanctions"]],
    related: ["legal"],
  },
  {
    id: "security_engineering", family: "software",
    core: [["security", "cyber", "soc", "appsec", "threat", "penetration", "infosec"], ["engineer", "engineering", "analyst", "architect", "specialist", "researcher", "manager", "lead"]],
    related: ["software_engineering", "platform_engineering"],
  },
  {
    id: "office_management", family: "operations",
    core: [["office", "administrative", "administration", "secretary", "executive assistant"], ["manager", "management", "assistant", "administrator", "coordinator", "secretary"]],
    related: ["operations_management"],
  },
  {
    id: "engineering_leadership", family: "software",
    core: [["engineering", "r&d", "research and development", "technology", "software", "hardware"], ["director", "vp", "head", "chief"]],
    levels: ["director", "vp"],
    related: ["software_engineering", "hardware_engineering"],
  },
  {
    id: "team_lead", family: "software",
    core: [["team lead", "team leader", "tech lead", "group lead", "lead"], ["lead", "leader"]],
    levels: ["lead", "senior"],
    related: ["software_engineering", "qa_engineering"],
  },
];

/**
 * A bare "engineer", "developer" or "manager" is a real query. These concepts apply only
 * when no specific concept matched, so they never widen a precise search.
 */
export const GENERIC_CONCEPTS: readonly RoleConcept[] = [
  {
    id: "engineering_general", family: "engineering",
    core: [["engineer", "engineering", "developer", "programmer", "dev"]],
    veto: ["sales", "recruiter", "manager", "director", "head", "vp"],
    related: ["software_engineering", "hardware_engineering", "mechanical_engineering"],
  },
  {
    id: "management_general", family: "management",
    core: [["manager", "management"]],
    veto: ["sales", "recruiter"],
    related: [],
  },
];
