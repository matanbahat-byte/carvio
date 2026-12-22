export const ROLE_FAMILIES = [
  "software_development", "product_management", "data_ai", "finance", "hr_recruitment", "supply_chain_logistics",
  "operations", "marketing", "sales", "customer_success", "cybersecurity", "engineering_hardware", "administration",
  "legal", "students_entry_level", "executive_management", "other",
] as const;
export type RoleFamily = (typeof ROLE_FAMILIES)[number];
export type SearchLanguage = "he" | "en" | "mixed" | "unknown";
export type Seniority = "student" | "intern" | "entry" | "junior" | "mid" | "senior" | "lead" | "manager" | "director" | "executive";
export type ClassifiedRole = { role: string | null; family: RoleFamily; seniority: Seniority | null; language: SearchLanguage };

const definitions: readonly [canonical: string, family: RoleFamily, defaultSeniority: Seniority | null, aliases: readonly string[]][] = [
  ["software engineer", "software_development", null, ["software developer", "מהנדס תוכנה", "מהנדסת תוכנה", "מפתח תוכנה", "מפתחת תוכנה"]],
  ["backend developer", "software_development", null, ["back end developer", "מפתח בקאנד", "מפתחת בקאנד"]],
  ["frontend developer", "software_development", null, ["front end developer", "מפתח פרונטאנד", "מפתחת פרונטאנד"]],
  ["full stack developer", "software_development", null, ["fullstack developer", "מפתח פול סטאק", "מפתחת פול סטאק"]],
  ["qa engineer", "software_development", null, ["qa", "quality assurance engineer", "בודק תוכנה", "בודקת תוכנה", "בדיקות תוכנה"]],
  ["product manager", "product_management", "manager", ["מנהל מוצר", "מנהלת מוצר"]],
  ["product owner", "product_management", null, ["מוביל מוצר", "מובילת מוצר"]],
  ["data analyst", "data_ai", null, ["אנליסט נתונים", "אנליסטית נתונים"]],
  ["data scientist", "data_ai", null, ["מדען נתונים", "מדענית נתונים"]],
  ["machine learning engineer", "data_ai", null, ["ml engineer", "ai engineer", "מהנדס למידת מכונה", "מהנדסת למידת מכונה"]],
  ["data engineer", "data_ai", null, ["מהנדס נתונים", "מהנדסת נתונים"]],
  ["financial analyst", "finance", null, ["אנליסט פיננסי", "אנליסטית פיננסית"]],
  ["accountant", "finance", null, ["accounting", "רואה חשבון", "רואת חשבון", "רואה חשבונות"]],
  ["bookkeeper", "finance", null, ["bookkeeping", "מנהל חשבונות", "מנהלת חשבונות", "הנהלת חשבונות"]],
  ["hr business partner", "hr_recruitment", null, ["hrbp", "שותף עסקי משאבי אנוש", "שותפה עסקית משאבי אנוש"]],
  ["recruiter", "hr_recruitment", null, ["talent acquisition", "מגייס", "מגייסת", "גיוס עובדים"]],
  ["hr director", "hr_recruitment", "director", ["human resources director", "סמנכל משאבי אנוש", "סמנכ״ל משאבי אנוש", "סמנכלית משאבי אנוש", "דירקטור משאבי אנוש", "דירקטורית משאבי אנוש"]],
  ["supply chain manager", "supply_chain_logistics", "manager", ["logistics manager", "מנהל שרשרת אספקה", "מנהלת שרשרת אספקה", "מנהל לוגיסטיקה", "מנהלת לוגיסטיקה"]],
  ["procurement specialist", "supply_chain_logistics", null, ["buyer", "קניין", "קניינית", "רכש"]],
  ["operations manager", "operations", "manager", ["מנהל תפעול", "מנהלת תפעול"]],
  ["project manager", "operations", "manager", ["מנהל פרויקט", "מנהלת פרויקט", "מנהל פרויקטים", "מנהלת פרויקטים"]],
  ["marketing manager", "marketing", "manager", ["מנהל שיווק", "מנהלת שיווק"]],
  ["digital marketer", "marketing", null, ["שיווק דיגיטלי", "משווק דיגיטלי", "משווקת דיגיטלית"]],
  ["account executive", "sales", null, ["נציג מכירות", "נציגת מכירות", "מכירות"]],
  ["sales manager", "sales", "manager", ["מנהל מכירות", "מנהלת מכירות"]],
  ["customer success manager", "customer_success", "manager", ["csm", "מנהל הצלחת לקוחות", "מנהלת הצלחת לקוחות"]],
  ["customer support specialist", "customer_success", null, ["customer support", "תמיכת לקוחות", "שירות לקוחות"]],
  ["security engineer", "cybersecurity", null, ["cybersecurity engineer", "cyber security engineer", "מהנדס סייבר", "מהנדסת סייבר", "מהנדס אבטחת מידע", "מהנדסת אבטחת מידע"]],
  ["security analyst", "cybersecurity", null, ["soc analyst", "אנליסט סייבר", "אנליסטית סייבר"]],
  ["hardware engineer", "engineering_hardware", null, ["מהנדס חומרה", "מהנדסת חומרה"]],
  ["mechanical engineer", "engineering_hardware", null, ["מהנדס מכונות", "מהנדסת מכונות"]],
  ["electrical engineer", "engineering_hardware", null, ["מהנדס חשמל", "מהנדסת חשמל"]],
  ["office manager", "administration", "manager", ["מנהל משרד", "מנהלת משרד"]],
  ["administrative assistant", "administration", null, ["office assistant", "עוזר אדמיניסטרטיבי", "עוזרת אדמיניסטרטיבית", "פקיד", "פקידה"]],
  ["legal counsel", "legal", null, ["lawyer", "attorney", "עורך דין", "עורכת דין", "יועץ משפטי", "יועצת משפטית"]],
  ["student role", "students_entry_level", "student", ["student", "student job", "סטודנט", "סטודנטית", "משרת סטודנט"]],
  ["internship", "students_entry_level", "intern", ["intern", "מתמחה", "התמחות"]],
  ["entry level role", "students_entry_level", "entry", ["entry level", "ללא ניסיון", "משרה ראשונה"]],
  ["chief executive officer", "executive_management", "executive", ["ceo", "מנכל", "מנכ״ל", "מנכלית", "מנכ״לית"]],
  ["chief operating officer", "executive_management", "executive", ["coo", "סמנכל תפעול", "סמנכ״ל תפעול"]],
  ["general manager", "executive_management", "executive", ["מנהל כללי", "מנהלת כללית"]],
];

const levels: readonly [Seniority, readonly string[]][] = [
  ["student", ["student", "סטודנט", "סטודנטית"]], ["intern", ["intern", "מתמחה"]], ["entry", ["entry level", "ללא ניסיון"]],
  ["junior", ["junior", "jr", "ג׳וניור", "ג'וניור", "גוניור", "מתחיל", "מתחילה"]], ["mid", ["mid level", "midlevel"]],
  ["senior", ["senior", "sr", "בכיר", "בכירה", "סניור"]], ["lead", ["lead", "principal", "lead level"]],
  ["director", ["director", "דירקטור", "דירקטורית"]], ["executive", ["executive"]],
];
function normalized(text: string) {
  return text.normalize("NFKC").toLowerCase().replace(/[\u2010-\u2015-]/g," ").replace(/[\'\"׳״.’]/g, "").replace(/\s+/g, " ").trim();
}
const roles = new Map<string, { role: string; family: RoleFamily; seniority: Seniority | null }>();
for (const [role,family,seniority,aliases] of definitions) {
  for (const candidate of [role,...aliases]) roles.set(normalized(candidate),{role,family,seniority});
}

/** Full-string allowlist. Unknown queries never survive as data, even when they contain a known role. */
export function classifySearchRole(input: unknown): ClassifiedRole {
  if (typeof input !== "string" || !input.trim() || input.length > 100) return {role:null,family:"other",seniority:null,language:"unknown"};
  const hebrew = /[\u05d0-\u05ea]/.test(input), latin = /[a-z]/i.test(input);
  const language: SearchLanguage = hebrew && latin ? "mixed" : hebrew ? "he" : latin ? "en" : "unknown";
  const term = normalized(input);
  const direct = roles.get(term);
  if (direct) return {...direct,language};
  for (const [seniority,labels] of levels) for (const label of labels.map(normalized)) {
    const core = term.startsWith(label + " ") ? term.slice(label.length+1) : term.endsWith(" " + label) ? term.slice(0,-label.length-1) : null;
    const match = core && roles.get(core);
    if (match) return {role:match.role,family:match.family,seniority,language};
  }
  return {role:null,family:"other",seniority:null,language};
}

export const CANONICAL_SEARCH_ROLES = definitions.map(([role])=>role);
