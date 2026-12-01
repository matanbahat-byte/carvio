// Career Coach: focused questions instead of blank paragraphs. Rules-based. Only the user's own answers become text.
import { type CvDocument, type CvLang, experienceBullets, hasHebrew, yearsOfExperience } from "./cv-parse.ts";
import { type Analysis, type Bi, hasMetric, startsWithAction } from "./cv-analysis.ts";

export type QuestionKind = "result" | "team" | "summary-role" | "summary-proof" | "skills" | "scale";
export type Question = { id: string; kind: QuestionKind; text: Bi; hint: Bi; forLine?: string; sectionId?: string; checkId: string };

const id = (...p: string[]) => p.join("-").replace(/\W+/g, "").slice(0, 40) || "q";
const cut = (s: string, n = 90) => (s.length > n ? s.slice(0, n - 1) + "…" : s);

export function coachQuestions(doc: CvDocument, a: Analysis, known: { summaryRole?: boolean; skills?: boolean } = {}): Question[] {
  const qs: Question[] = [];
  const failed = new Set(a.recommendations.map(r => r.id));
  const exp = doc.sections.find(s => s.key === "experience")?.id;
  if (failed.has("se-lead") || failed.has("se-summary") && !a.stats.managerial) qs.push({ id: "team", kind: "team", checkId: "se-lead", sectionId: exp, text: { en: "How many people did you manage or lead, if any? What was the team?", he: "כמה אנשים ניהלתם או הובלתם, אם בכלל? איזה צוות?" }, hint: { en: "For example: 8 engineers. Skip it if you did not lead people.", he: "לדוגמה: 8 מהנדסים. דלגו אם לא הובלתם אנשים." } });
  if (failed.has("i-metrics") || failed.has("i-outcome")) {
    const weak = experienceBullets(doc).filter(b => !hasMetric(b) && b.split(/\s+/).length >= 4).slice(0, 3);
    for (const b of weak) qs.push({ id: id("res", b), kind: "result", forLine: b, sectionId: exp, checkId: "i-metrics", text: { en: `For "${cut(b)}": what changed because of it? Did you save time or money, grow something, or improve quality?`, he: `בנוגע ל"${cut(b)}": מה השתנה בזכות זה? חסכתם זמן או כסף, הגדלתם משהו, שיפרתם איכות?` }, hint: { en: "A real number or a clear result. For example: cut report time from 4 hours to 30 minutes.", he: "מספר אמיתי או תוצאה ברורה. לדוגמה: קיצרתי זמן הפקת דוח מ־4 שעות ל־30 דקות." } });
  }
  if (failed.has("s-summary")) {
    qs.push({ id: "sum-role", kind: "summary-role", checkId: "s-summary", sectionId: doc.sections.find(s => s.key === "summary")?.id, text: { en: "In a few words, what is your professional field and level?", he: "במילים ספורות, מהו התחום והרמה המקצועית שלכם?" }, hint: { en: "For example: Senior HR business partner in tech.", he: "לדוגמה: שותף עסקי בכיר למשאבי אנוש בהייטק." } });
    qs.push({ id: "sum-proof", kind: "summary-proof", checkId: "s-summary", text: { en: "What is your strongest proof of value? One real project or result.", he: "מהי ההוכחה החזקה ביותר לערך שלכם? פרויקט או תוצאה אחת אמיתית." }, hint: { en: "For example: Built the hiring process for 40 hires in a year.", he: "לדוגמה: בניתי את תהליך הגיוס ל־40 גיוסים בשנה." } });
  }
  if (failed.has("k-skills") && !known.skills) qs.push({ id: "skills", kind: "skills", checkId: "k-skills", sectionId: doc.sections.find(s => s.key === "skills")?.id, text: { en: "Which skills, tools or technologies do you really use? Which markets or customer types do you work with?", he: "באילו כישורים, כלים או טכנולוגיות אתם באמת משתמשים? עם אילו שווקים או סוגי לקוחות עבדתם?" }, hint: { en: "Separate with commas.", he: "הפרידו בפסיקים." } });
  return qs.slice(0, 6);
}

export type Draft = { kind: "insert" | "replace" | "summary" | "skills"; sectionId?: string; before?: string; after: string; factKind: "achievement" | "management" | "skill" | "summary"; note: Bi };

/** Turns one answer into a proposed text. Uses only the words the user typed plus facts already in the CV. */
export function draftFromAnswer(q: Question, answer: string, doc: CvDocument, lang: CvLang, summaryParts?: { role?: string; proof?: string }): Draft | null {
  const a = answer.trim().replace(/\s+/g, " ");
  if (!a) return null;
  const he = hasHebrew(a) || (!/[A-Za-z]/.test(a) && lang === "he");
  if (q.kind === "result" && q.forLine) {
    const base = q.forLine.replace(/[.;,\s]+$/, "");
    const joined = startsWithAction(a) ? `${base}, ${a.slice(0, 1).toLowerCase() + a.slice(1)}` : he ? `${base}. תוצאה: ${a}` : `${base}, resulting in ${a.slice(0, 1).toLowerCase() + a.slice(1)}`;
    return { kind: "replace", sectionId: q.sectionId, before: q.forLine, after: joined.replace(/[.\s]+$/, ""), factKind: "achievement", note: { en: "Your answer was added to the line. Edit the wording freely.", he: "התשובה שלכם נוספה לשורה. אפשר לערוך את הניסוח." } };
  }
  if (q.kind === "team") {
    if (/^(?:no|none|n\/a|לא|אין)\b/i.test(a)) return null;
    return { kind: "insert", sectionId: q.sectionId, after: he ? `ניהלתי צוות של ${a}` : `Led a team of ${a}`, factKind: "management", note: { en: "Added as a new line in your experience. Move it to the right role.", he: "נוסף כשורה חדשה בניסיון. העבירו אותה לתפקיד המתאים." } };
  }
  if (q.kind === "summary-role" || q.kind === "summary-proof") {
    const role = q.kind === "summary-role" ? a : summaryParts?.role;
    const proof = q.kind === "summary-proof" ? a : summaryParts?.proof;
    if (!role || !proof) return null;
    const yrs = yearsOfExperience(doc);
    const yearsText = yrs >= 2 ? (he ? ` עם כ־${yrs} שנות ניסיון` : ` with about ${yrs} years of experience`) : "";
    const out = he ? `${role.replace(/[.\s]+$/, "")}${yearsText}. ${proof.replace(/[.\s]+$/, "")}.` : `${role.replace(/[.\s]+$/, "")}${yearsText}. ${proof.replace(/[.\s]+$/, "")}.`;
    return { kind: "summary", sectionId: q.sectionId, after: out, factKind: "summary", note: { en: "Built only from your two answers and the years found in your dates.", he: "נבנה רק משתי התשובות ומשנות הניסיון שזוהו בתאריכים." } };
  }
  if (q.kind === "skills") {
    const items = a.split(/[,;\n]+/).map(s => s.trim()).filter(Boolean);
    if (!items.length) return null;
    return { kind: "skills", sectionId: q.sectionId, after: items.join(", "), factKind: "skill", note: { en: "Merged with the skills already in your CV.", he: "מוזג עם הכישורים שכבר מופיעים בקורות החיים." } };
  }
  return null;
}
