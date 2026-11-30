import { matchCvLines } from "./cv-grounding.ts";
import { hasStatedOutcome, type InterviewKind } from "./interview-quick-brief.ts";
import type { AnswerSignals, Language, StudioQuestion, StudioTurn } from "./interview-studio.ts";

// Interview Studio phase 3: gaps, challenging questions, and a transparent readiness score.
// The score measures how complete the preparation is. It is NOT a prediction of getting the job.
// A gap only ever means "nothing documented yet", never a claim about the candidate's ability.

export type Seniority = "junior" | "mid" | "senior" | "lead" | "executive";
export function seniorityOf(role: string): Seniority {
  const r = role.toLowerCase();
  if (/\b(vp|vice president|chief|cxo|ceo|cto|cpo|cfo|head of|director)\b/.test(r) || /סמנכ|מנהל\/ת בכיר|מנכ|ראש תחום|דירקטור|מנהל\/ת מחלקה/.test(role)) return "executive";
  if (/\b(lead|principal|staff|manager|team lead|architect)\b/.test(r) || /מוביל|מנהל|ראש צוות|ארכיטקט/.test(role)) return "lead";
  if (/\b(senior|sr\.?)\b/.test(r) || /בכיר|סניור/.test(role)) return "senior";
  if (/\b(junior|jr\.?|intern|trainee|entry|graduate)\b/.test(r) || /ג'וניור|מתמחה|סטודנט|זוטר/.test(role)) return "junior";
  return "mid";
}

export type RequirementStatus = {
  id?: string; requirement: string; evidence: string; cvLine: string;
  source: "saved" | "cv" | "none"; hasOutcome: boolean; status: "ready" | "partial" | "gap";
};

export function analyzeRequirements(rows: { id?: string; requirement: string; evidence: string }[], cvText: string): RequirementStatus[] {
  const reqs = rows.filter(row => row.requirement.trim());
  const matches = cvText.trim() ? matchCvLines(reqs.map(row => row.requirement), cvText) : [];
  return reqs.map(row => {
    const evidence = row.evidence.trim();
    const cvLine = matches.find(match => match.requirement === row.requirement)?.line || "";
    const hasOutcome = Boolean(evidence) && hasStatedOutcome(evidence);
    const source: RequirementStatus["source"] = evidence ? "saved" : cvLine ? "cv" : "none";
    const status: RequirementStatus["status"] = evidence && hasOutcome ? "ready" : source === "none" ? "gap" : "partial";
    return { id: row.id, requirement: row.requirement, evidence, cvLine, source, hasOutcome, status };
  });
}

export type HardQuestion = StudioQuestion & { gapKind: "gap" | "weak" | "level" };

export function hardQuestions(opts: { statuses: RequirementStatus[]; role: string; kind: InterviewKind; language: Language }): HardQuestion[] {
  const { statuses, role, kind, language } = opts;
  const he = language === "he";
  const out: HardQuestion[] = [];
  statuses.filter(item => item.status === "gap").slice(0, 2).forEach((item, index) => out.push({
    id: `hard-gap-${index}-${item.requirement.slice(0, 24)}`, type: "hard", gapKind: "gap", requirement: item.requirement,
    reason: he ? "אין עדיין ניסיון מתועד לדרישה" : "No documented experience for this requirement yet",
    text: he ? `בניסיון השמור שלכם עדיין אין דוגמה ל״${item.requirement}״. אם המראיין ילחץ על זה, מה תענו?` : `Your saved experience does not yet include an example for “${item.requirement}”. If the interviewer presses on this, what do you say?`,
  }));
  const weak = statuses.find(item => item.status === "partial");
  if (weak) out.push({
    id: `hard-weak-${weak.requirement.slice(0, 24)}`, type: "hard", gapKind: "weak", requirement: weak.requirement,
    reason: he ? "יש דוגמה אבל בלי תוצאה מתועדת" : "There is an example but no documented result",
    text: he ? `בדוגמה שלכם ל״${weak.requirement}״ לא נשמרה תוצאה. מה בפועל השתנה בזכות העבודה שלכם, ואיך אתם יודעים?` : `Your example for “${weak.requirement}” has no saved result. What actually changed because of your work, and how do you know?`,
  });
  const level: Record<Seniority, [string, string, string]> = {
    junior: ["hard-level-junior", "מה תעשו כשאתם תקועים ואין מי שיעזור לכם מיד?", "What do you do when you are stuck and nobody can help right away?"],
    mid: ["hard-level-mid", "ספרו על חילוקי דעות עם עמית ואיך זה הסתיים.", "Tell me about a disagreement with a colleague and how it ended."],
    senior: ["hard-level-senior", "ספרו על מקרה שבו השפעתם על אנשים שלא היו כפופים אליכם.", "Tell me about a time you influenced people who did not report to you."],
    lead: ["hard-level-lead", "ספרו על החלטה קשה שקיבלתם כמנהלים או מובילים, ומה היא עלתה לכם.", "Describe a hard call you made as a lead and what it cost."],
    executive: ["hard-level-exec", "איזו החלטה שלכם הייתם משנים היום, ומה למדתם ממנה?", "Which decision of yours would you reverse today, and what did you learn?"],
  };
  const [id, heText, enText] = level[seniorityOf(role)];
  out.push({ id, type: "hard", gapKind: "level", text: he ? heText : enText, reason: he ? "לפי רמת הבכירות בתפקיד" : "Matched to the seniority of the role" });
  if (kind === "Executive" && !out.some(q => q.id === "hard-kind-exec")) out.push({ id: "hard-kind-exec", type: "hard", gapKind: "level", text: he ? "איזה פשרה עסקית הייתם עושים ב־90 הימים הראשונים, ועל מה לא הייתם מוותרים?" : "Which business tradeoff would you make in the first 90 days, and what would you not give up?", reason: he ? "לפי סוג הראיון" : "Matched to the interview type" });
  if (kind === "Hiring manager" && !out.some(q => q.id === "hard-kind-hm")) out.push({ id: "hard-kind-hm", type: "hard", gapKind: "level", text: he ? "אם נתחיל מחר, מה תצטרכו ללמוד הכי מהר ואיך תעשו את זה?" : "If you started tomorrow, what would you need to learn fastest and how would you do it?", reason: he ? "לפי סוג הראיון" : "Matched to the interview type" });
  return out.slice(0, 4);
}

export type CredibleFrame = { key: string; label: string; text: string; ask: string }[];
// Honest-answer frame for a gap. It only quotes what is saved, and asks the candidate for the rest. It never writes experience for them.
export function credibleFrame(status: RequirementStatus | undefined, language: Language): CredibleFrame {
  const he = language === "he";
  const related = status?.evidence || status?.cvLine || "";
  return [
    { key: "closest", label: he ? "הקרוב ביותר ממה שעשיתם" : "Closest thing you have actually done", text: related, ask: he ? "אם יש משהו אמיתי וקרוב, כתבו אותו. אם אין, אל תמציאו." : "If something real and close exists, write it. If not, do not invent it." },
    { key: "limit", label: he ? "מה עוד לא עשיתם ישירות" : "What you have not done directly", text: "", ask: he ? "אמרו את זה בפשטות ובלי התנצלות." : "Say it plainly, without apologizing." },
    { key: "plan", label: he ? "איך תסגרו את הפער" : "How you would close the gap", text: "", ask: he ? "צעד ראשון מעשי אחד ותוך כמה זמן." : "One practical first step and a rough timeframe." },
  ];
}

export type QualityInput = { signals: AnswerSignals; type: StudioQuestion["type"] };
// Share of substantive checks passed. Length is never rewarded.
export function answerQuality({ signals, type }: QualityInput): number {
  const checks: boolean[] = [];
  if (type === "hard") {
    checks.push(!!signals.hard?.candor, !!signals.hard?.plan, signals.example || signals.relevant === true);
  } else if (type === "behavioral") {
    if (signals.relevant !== null) checks.push(signals.relevant);
    checks.push(signals.example, signals.ownership, signals.result, signals.star.situation, signals.star.task, signals.star.action);
  } else {
    if (signals.relevant !== null) checks.push(signals.relevant);
    checks.push(signals.example || signals.result, signals.ownership);
  }
  return checks.length ? checks.filter(Boolean).length / checks.length : 0;
}

export type Component = { key: "coverage" | "practice" | "examples" | "structure" | "hard" | "interviewer"; weight: number; fraction: number | null; detail: string };
export type Readiness = {
  score: number; components: Component[]; applicableWeight: number; adjusted: boolean; adjustedNote: string;
  ready: string[]; missing: string[]; next: { key: Component["key"]; text: string; action: "answer" | "hard" | "interviewer" | "evidence" };
};

const WEIGHTS: Record<Component["key"], number> = { coverage: 25, practice: 20, examples: 20, structure: 20, hard: 10, interviewer: 5 };
export const practiceTarget = 5;
export const interviewerTarget = 3;
export const interviewerLines = (text: string) => text.split(/\n+/).map(line => line.trim()).filter(line => line.length >= 8);

export function computeReadiness(input: { statuses: RequirementStatus[]; turns: StudioTurn[]; interviewerQuestions: string; language: Language }): Readiness {
  const { statuses, turns, interviewerQuestions, language } = input;
  const he = language === "he";
  const answered = turns.filter(turn => turn.attempts.length > 0);
  const latest = (turn: StudioTurn) => turn.attempts[turn.attempts.length - 1];
  const soft = answered.filter(turn => turn.question.type !== "hard");
  const hard = answered.filter(turn => turn.question.type === "hard");
  const n = statuses.length;
  const documented = statuses.filter(item => item.status !== "gap").length;
  const exampleCredit = statuses.reduce((sum, item) => sum + (item.status === "ready" ? 1 : item.source === "saved" ? 0.5 : 0), 0);
  const quality = (list: StudioTurn[]) => list.map(turn => answerQuality({ signals: latest(turn).signals, type: turn.question.type }));
  const softQ = quality(soft);
  const hardQ = quality(hard).sort((a, b) => b - a).slice(0, 2);
  const iq = interviewerLines(interviewerQuestions).length;
  const components: Component[] = [
    { key: "coverage", weight: WEIGHTS.coverage, fraction: n ? documented / n : null, detail: n ? (he ? `${documented} מתוך ${n} דרישות עם ניסיון מתועד` : `${documented} of ${n} requirements have documented experience`) : (he ? "לא נשמרו דרישות למשרה" : "No requirements saved for this role") },
    { key: "practice", weight: WEIGHTS.practice, fraction: Math.min(answered.length / practiceTarget, 1), detail: he ? `${answered.length} מתוך ${practiceTarget} שאלות תורגלו` : `${answered.length} of ${practiceTarget} questions practiced` },
    { key: "examples", weight: WEIGHTS.examples, fraction: n ? exampleCredit / n : null, detail: n ? (he ? `${statuses.filter(item => item.status === "ready").length} מתוך ${n} דוגמאות שמורות עם תוצאה` : `${statuses.filter(item => item.status === "ready").length} of ${n} saved examples state a result`) : (he ? "לא נשמרו דרישות למשרה" : "No requirements saved for this role") },
    { key: "structure", weight: WEIGHTS.structure, fraction: softQ.length ? softQ.reduce((a, b) => a + b, 0) / softQ.length : 0, detail: softQ.length ? (he ? `ממוצע בדיקות שעברו ב־${softQ.length} תשובות (לא לפי אורך)` : `Average checks passed across ${softQ.length} answers (not by length)`) : (he ? "עדיין אין תשובות" : "No answers yet") },
    { key: "hard", weight: WEIGHTS.hard, fraction: hardQ.length ? hardQ.reduce((a, b) => a + b, 0) / 2 : 0, detail: he ? `${hard.length} שאלות מאתגרות תורגלו` : `${hard.length} challenging questions practiced` },
    { key: "interviewer", weight: WEIGHTS.interviewer, fraction: Math.min(iq / interviewerTarget, 1), detail: he ? `${iq} מתוך ${interviewerTarget} שאלות למראיין` : `${iq} of ${interviewerTarget} questions for the interviewer` },
  ];
  const applicable = components.filter(item => item.fraction !== null);
  const applicableWeight = applicable.reduce((sum, item) => sum + item.weight, 0);
  const score = Math.round(applicable.reduce((sum, item) => sum + item.weight * (item.fraction as number), 0) / applicableWeight * 100);
  const adjusted = applicableWeight < 100;
  const adjustedNote = adjusted ? (he ? `לא נשמרו דרישות, ולכן הציון מחושב מ־${applicableWeight}% מהמשקלים ומוגדל ל־100. שמרו דרישות כדי לקבל חישוב מלא.` : `No requirements are saved, so the score uses ${applicableWeight}% of the weights, scaled to 100. Save requirements for the full calculation.`) : "";

  const gaps = statuses.filter(item => item.status === "gap");
  const ready: string[] = [];
  const missing: string[] = [];
  const readyCount = statuses.filter(item => item.status === "ready").length;
  if (readyCount) ready.push(he ? `${readyCount} דרישות עם דוגמה ותוצאה שמורות` : `${readyCount} requirement(s) with a saved example and result`);
  if (answered.length) ready.push(he ? `${answered.length} שאלות תורגלו` : `${answered.length} question(s) practiced`);
  if (hard.length) ready.push(he ? `${hard.length} שאלות מאתגרות תורגלו` : `${hard.length} challenging question(s) practiced`);
  if (iq >= interviewerTarget) ready.push(he ? "שאלות למראיין מוכנות" : "Questions for the interviewer are ready");
  if (gaps.length) missing.push(he ? `אין עדיין ניסיון מתועד ל: ${gaps.slice(0, 3).map(item => item.requirement).join(", ")}` : `No documented experience yet for: ${gaps.slice(0, 3).map(item => item.requirement).join(", ")}`);
  const noResult = statuses.filter(item => item.status === "partial");
  if (noResult.length) missing.push(he ? `חסרה תוצאה ב־${noResult.length} דוגמאות` : `${noResult.length} example(s) without a stated result`);
  if (answered.length < practiceTarget) missing.push(he ? `עוד ${practiceTarget - answered.length} שאלות לתרגול` : `${practiceTarget - answered.length} more question(s) to practice`);
  if (!hard.length) missing.push(he ? "לא תורגלה שאלה מאתגרת" : "No challenging question practiced yet");
  if (iq < interviewerTarget) missing.push(he ? `חסרות ${interviewerTarget - iq} שאלות למראיין` : `${interviewerTarget - iq} more question(s) for the interviewer`);

  const gain = (item: Component) => item.fraction === null ? -1 : item.weight * (1 - item.fraction);
  const best = [...components].sort((a, b) => gain(b) - gain(a))[0];
  const nextText: Record<Component["key"], [string, Readiness["next"]["action"]]> = {
    coverage: [gaps.length ? (he ? `הוסיפו דוגמה אמיתית ל״${gaps[0].requirement}״ בדרישות המשרה, או התאמנו על תשובה כנה לשאלה מאתגרת` : `Add a real example for “${gaps[0].requirement}” in the role requirements, or practice an honest answer to a challenging question`) : (he ? "חזקו דרישות בדוגמה ותוצאה" : "Strengthen requirements with an example and a result"), gaps.length ? "hard" : "evidence"],
    practice: [he ? "ענו על שאלת תרגול נוספת" : "Answer another practice question", "answer"],
    examples: [noResult.length ? (he ? `הוסיפו תוצאה אמיתית לדוגמה של ״${noResult[0].requirement}״` : `Add a real result to your example for “${noResult[0].requirement}”`) : (he ? "שמרו דוגמה אמיתית לדרישה" : "Save a real example for a requirement"), "evidence"],
    structure: [he ? "שפרו תשובה קיימת: דוגמה מסוימת, החלק האישי שלכם ותוצאה" : "Improve an existing answer: a specific example, your own part, and a result", "answer"],
    hard: [he ? "התאמנו על שאלה מאתגרת אחת" : "Practice one challenging question", "hard"],
    interviewer: [he ? "כתבו שאלות למראיין" : "Write questions for the interviewer", "interviewer"],
  };
  const [text, action] = nextText[best.key];
  return { score, components, applicableWeight, adjusted, adjustedNote, ready, missing, next: { key: best.key, text, action } };
}
