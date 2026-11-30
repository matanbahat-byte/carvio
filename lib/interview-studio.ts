import { hasStatedOutcome, type InterviewKind } from "./interview-quick-brief.ts";

// Interview Studio phase 2: transparent, rule-based practice. No AI call, no network, no cost.
// Everything shown to the user is either their own words or a prompt asking for real information. Nothing is invented.

export type Language = "he" | "en";
export type QuestionType = "behavioral" | "motivation" | "approach" | "hard";
export type StudioQuestion = { id: string; text: string; type: QuestionType; requirement?: string; reason?: string };
export type AnswerSignals = {
  words: number; relevant: boolean | null; example: boolean; ownership: boolean; teamOnly: boolean; result: boolean; number: boolean;
  star: { situation: boolean; task: boolean; action: boolean; result: boolean }; tooShort: boolean; tooLong: boolean; longSentences: boolean;
  hard?: { candor: boolean; plan: boolean };
};
export type StudioFeedback = { good: string[]; missing: string[]; improve: string[] };
export type StructurePart = { key: "situation" | "task" | "action" | "result"; label: string; text: string; ask: string };
export type StudioAttempt = { id: string; answer: string; at: string; feedback: StudioFeedback; signals: AnswerSignals };
export type StudioTurn = { id: string; question: StudioQuestion; attempts: StudioAttempt[]; followUpId?: string };
export type StudioSession = { turns: StudioTurn[]; startedAt: string };

const STOP = new Set(["the", "and", "for", "with", "you", "your", "have", "has", "experience", "years", "year", "work", "working", "strong", "ability", "skills", "של", "עם", "על", "או", "גם", "ניסיון", "שנות", "שנים", "יכולת", "כישורי"]);
const tokens = (text: string) => text.toLowerCase().split(/[^\p{L}\p{N}%]+/u).filter(Boolean);
const sentences = (text: string) => text.split(/(?<=[.!?…])\s+|\n+/).map(s => s.trim()).filter(Boolean);
const stem = (word: string) => word.length > 4 ? word.replace(/^[והבלמכש]+(?=.{3,})/, "") : word;

export function keywordsOf(requirement?: string) {
  return Array.from(new Set(tokens(requirement || "").filter(word => word.length >= 3 && !STOP.has(word)).map(stem)));
}

const exampleEn = /\b(when|last year|once|one time|for example|for instance|project|in (19|20)\d\d|at my|at (a|the) )\b/i;
const exampleHe = new Set(["כש", "כאשר", "פעם", "למשל", "לדוגמה", "בפרויקט", "פרויקט", "בחברה", "בשנת", "לפני"]);
const teamEn = new Set(["we", "our", "us", "team", "the team"]);
const teamHe = new Set(["אנחנו", "עשינו", "הצוות", "שלנו", "בנינו", "הובלנו", "ביצענו", "פיתחנו"]);
const situationEn = /\b(situation|context|at the time|we were|the team was|faced|problem|challenge|was struggling|had a)\b/i;
const taskEn = /\b(my (task|goal|responsibility|role)|i (needed|had|was asked) to|i was responsible|the goal was|tasked)\b/i;
const actionEn = /\bi ([a-z]+ed|wrote|rewrote|built|made|took|chose|got|gave|found|taught|sent|did|set|led|built|created|wrote|designed|set up|organi[sz]ed|analy[sz]ed|decided|proposed|negotiated|fixed|ran|launched|introduced|worked|talked|met|asked|developed|implemented|owned|drove|managed|started|prepared)\b/i;
const situationHe = ["המצב", "הקשר", "בזמן", "הייתה בעיה", "אתגר", "בעיה", "נתקלנו", "נתקלתי", "עמדנו", "היינו"];
const taskHe = ["המשימה", "המטרה", "הייתי אחראי", "הייתי אחראית", "נדרשתי", "תפקידי", "האחריות", "התבקשתי"];

const candorEn = /\b(haven't|have not|not directly|no direct|never (done|worked|led|managed)|limited experience|not yet|didn't|did not|new to)\b/i;
const planEn = /\b(i would|i'd|i will|first step|my plan|start by|i can learn|ramp up|shadow|pair with|within (a|the first|my first)|in the first)\b/i;
const candorHe = ["לא עשיתי", "לא עבדתי", "אין לי ניסיון", "לא ישירות", "עוד לא", "לא התנסיתי", "ניסיון מוגבל", "פחות ניסיון", "לא הובלתי"];
const planHe = ["אלמד", "אתחיל", "אבנה", "תוכנית", "אשאל", "בחודש הראשון", "בשבועות הראשונים", "צעד ראשון", "אתכנן"];
const hasAny = (text: string, list: string[]) => list.some(item => text.includes(item));
const hebrewFirstPersonPast = (words: string[]) => words.filter(word => word.length >= 4 && word.endsWith("תי")).length;

export function analyzeAnswer(answer: string, question: Pick<StudioQuestion, "type" | "requirement">, language: Language): AnswerSignals {
  const text = answer.trim();
  const words = tokens(text);
  const he = language === "he";
  const keys = keywordsOf(question.requirement);
  const lower = text.toLowerCase();
  const matched = keys.filter(key => lower.includes(key)).length;
  const sentenceList = sentences(text);
  const first = he ? hebrewFirstPersonPast(words) + words.filter(word => word === "אני").length : (text.match(/\bI\b/g) || []).length;
  const team = he ? words.filter(word => teamHe.has(word)).length : words.filter(word => teamEn.has(word)).length;
  const result = hasStatedOutcome(text);
  const situation = he ? hasAny(text, situationHe) : situationEn.test(text);
  const task = he ? hasAny(text, taskHe) : taskEn.test(text);
  const action = he ? hebrewFirstPersonPast(words) > 0 : actionEn.test(text);
  return {
    words: words.length,
    relevant: keys.length ? matched > 0 && matched / keys.length >= 0.25 : null,
    example: he ? words.some(word => exampleHe.has(word)) || /(19|20)\d\d/.test(text) : exampleEn.test(text),
    ownership: first > 0 && first >= team,
    teamOnly: first === 0 && team > 0,
    result,
    number: /\d/.test(text),
    star: { situation, task, action, result },
    tooShort: words.length < 25,
    tooLong: words.length > 230,
    longSentences: sentenceList.length > 0 && words.length / sentenceList.length > 38,
    hard: { candor: he ? candorHe.some(item => text.includes(item)) : candorEn.test(text), plan: he ? planHe.some(item => text.includes(item)) : planEn.test(text) },
  };
}

type Text2 = { he: string; en: string };
const t = (language: Language, value: Text2) => value[language];

export function buildFeedback(signals: AnswerSignals, question: Pick<StudioQuestion, "type" | "requirement">, language: Language): StudioFeedback {
  const L = (value: Text2) => t(language, value);
  const behavioral = question.type === "behavioral";
  const good: string[] = [], missing: string[] = [], improve: string[] = [];
  if (signals.words < 8) {
    return { good: [], missing: [L({ en: "The answer is too short to assess.", he: "התשובה קצרה מדי להערכה." })], improve: [L({ en: "Write 3 to 6 sentences: one real example, what you did, what came out of it.", he: "כתבו 3 עד 6 משפטים: דוגמה אמיתית אחת, מה עשיתם ומה יצא מזה." })] };
  }
  if (question.type === "hard") {
    const h = signals.hard || { candor: false, plan: false };
    if (h.candor) good.push(L({ en: "You say plainly what you have not done directly.", he: "אתם אומרים בפשטות מה עוד לא עשיתם ישירות." }));
    else { missing.push(L({ en: "No plain statement of what you have not done.", he: "אין אמירה פשוטה על מה שעוד לא עשיתם." })); improve.push(L({ en: "Name the limit in one honest sentence, then move on.", he: "אמרו את הגבול במשפט כן אחד, והמשיכו הלאה." })); }
    if (signals.example || signals.relevant === true) good.push(L({ en: "You connect it to something real you have done.", he: "אתם מחברים את זה למשהו אמיתי שעשיתם." }));
    else { missing.push(L({ en: "No link to related real experience.", he: "אין קישור לניסיון אמיתי קרוב." })); improve.push(L({ en: "Name the closest real thing you did. If there is none, say so.", he: "ציינו את הדבר הקרוב ביותר שעשיתם. אם אין, אמרו זאת." })); }
    if (h.plan) good.push(L({ en: "You give a concrete way to close the gap.", he: "אתם נותנים דרך מעשית לסגור את הפער." }));
    else { missing.push(L({ en: "No concrete plan to close the gap.", he: "אין תוכנית מעשית לסגירת הפער." })); improve.push(L({ en: "Add one first step and a rough timeframe.", he: "הוסיפו צעד ראשון אחד וטווח זמן." })); }
    if (signals.tooLong) improve.push(L({ en: "Trim it. Short and honest reads as credible.", he: "קצרו. תשובה קצרה וכנה נשמעת אמינה." }));
    return { good: good.slice(0, 3), missing: missing.slice(0, 3), improve: improve.slice(0, 3) };
  }
  if (signals.relevant === true) good.push(L({ en: `It speaks directly to “${question.requirement}”.`, he: `התשובה מתייחסת ישירות ל״${question.requirement}״.` }));
  if (signals.relevant === false) { missing.push(L({ en: `It does not mention “${question.requirement}”.`, he: `התשובה לא מזכירה את ״${question.requirement}״.` })); improve.push(L({ en: "Open with the part of your experience that answers the question.", he: "פתחו בחלק מהניסיון שעונה ישירות על השאלה." })); }
  if (behavioral && signals.example) good.push(L({ en: "It rests on a specific situation.", he: "התשובה נשענת על מקרה מסוים." }));
  if (behavioral && !signals.example) { missing.push(L({ en: "No concrete example (when, where, which project).", he: "אין דוגמה קונקרטית (מתי, איפה, איזה פרויקט)." })); improve.push(L({ en: "Choose one real moment and say when and where it happened.", he: "בחרו רגע אחד אמיתי וציינו מתי ואיפה זה קרה." })); }
  if (behavioral && signals.ownership) good.push(L({ en: "You say what you personally did.", he: "ברור מה אתם עשיתם." }));
  if (behavioral && !signals.ownership) { missing.push(signals.teamOnly ? L({ en: "Everything is “we”. Your own part is unclear.", he: "הכול בלשון ״אנחנו״. לא ברור מה החלק שלכם." }) : L({ en: "Your personal role is not clear.", he: "התפקיד האישי שלכם לא ברור." })); improve.push(L({ en: "Name the 2 or 3 steps you took yourself.", he: "פרטו 2 או 3 צעדים שאתם עצמכם עשיתם." })); }
  if (behavioral && signals.result) good.push(L({ en: "It states a result.", he: "מוזכרת תוצאה." }));
  if (behavioral && !signals.result) { missing.push(L({ en: "No result: what changed because of your work?", he: "אין תוצאה: מה השתנה בזכות העבודה שלכם?" })); improve.push(L({ en: "End with the outcome. Add a number only if you really have one.", he: "סיימו בתוצאה. הוסיפו מספר רק אם יש לכם מספר אמיתי." })); }
  if (behavioral && signals.result && !signals.number) improve.push(L({ en: "If a real figure exists (time, cost, volume), add it.", he: "אם יש נתון אמיתי (זמן, עלות, היקף), הוסיפו אותו." }));
  if (behavioral) {
    const parts = Object.entries(signals.star).filter(([, ok]) => !ok).map(([key]) => key);
    const names: Record<string, Text2> = { situation: { en: "situation", he: "מצב" }, task: { en: "task", he: "משימה" }, action: { en: "action", he: "פעולה" }, result: { en: "result", he: "תוצאה" } };
    if (parts.length === 0) good.push(L({ en: "The STAR structure is complete.", he: "מבנה STAR שלם." }));
    else if (parts.length < 4 && !(parts.length === 1 && parts[0] === "result")) missing.push(L({ en: `STAR gaps: ${parts.map(p => names[p].en).join(", ")}.`, he: `חסר במבנה STAR: ${parts.map(p => names[p].he).join(", ")}.` }));
  }
  if (signals.tooLong) improve.push(L({ en: "Trim it. Aim for about 1.5 minutes spoken.", he: "קצרו. כוונו לדקה וחצי בעל פה." }));
  else if (signals.longSentences) improve.push(L({ en: "Split the long sentences. One idea each.", he: "פצלו משפטים ארוכים. רעיון אחד בכל משפט." }));
  else if (signals.tooShort && behavioral) improve.push(L({ en: "Add detail. The answer is still thin.", he: "הוסיפו פרטים. התשובה עדיין דלה." }));
  else if (!signals.tooShort) good.push(L({ en: "The length and clarity work.", he: "האורך והבהירות מתאימים." }));
  if (!behavioral && signals.words >= 25 && signals.relevant !== false) good.push(L({ en: "It is reasoned, not just an opinion.", he: "התשובה מנומקת." }));
  return { good: good.slice(0, 3), missing: missing.slice(0, 3), improve: improve.slice(0, 3) };
}

export function questionBank(kind: InterviewKind, language: Language): StudioQuestion[] {
  const he = language === "he";
  const bank: Record<InterviewKind, StudioQuestion[]> = {
    General: [
      { id: "g1", type: "motivation", text: he ? "ספרו על עצמכם ולמה התפקיד הזה מעניין אתכם עכשיו." : "Tell me about yourself and why this role interests you now." },
      { id: "g2", type: "behavioral", text: he ? "ספרו על הישג מקצועי שאתם גאים בו." : "Tell me about a professional achievement you are proud of." },
    ],
    Recruiter: [
      { id: "r1", type: "motivation", text: he ? "מה מניע אתכם לעבור לתפקיד הזה?" : "What motivates you to move to this role?" },
      { id: "r2", type: "behavioral", text: he ? "איזה ניסיון שלכם הכי רלוונטי לתפקיד?" : "Which part of your experience is most relevant to this role?" },
    ],
    "Hiring manager": [
      { id: "h1", type: "approach", text: he ? "איך הייתם ניגשים לעדיפות הראשונה של הצוות בשלושת החודשים הראשונים?" : "How would you approach the team's first priority in your first three months?" },
      { id: "h2", type: "behavioral", text: he ? "תארו אתגר דומה שפתרתם ומה הייתה התוצאה." : "Describe a comparable challenge you solved and the outcome." },
    ],
    Executive: [
      { id: "e1", type: "approach", text: he ? "איך תחברו את התפקיד לתוצאות עסקיות ב־90 הימים הראשונים?" : "How would you connect this role to business outcomes in the first 90 days?" },
      { id: "e2", type: "behavioral", text: he ? "תארו החלטה מורכבת שקיבלתם ואת המחיר שלה." : "Describe a difficult tradeoff you decided and what it cost." },
    ],
    Professional: [
      { id: "p1", type: "behavioral", text: he ? "עברו על פרויקט רלוונטי, כולל ההחלטות שאתם קיבלתם." : "Walk me through a relevant project, including the decisions you made." },
      { id: "p2", type: "behavioral", text: he ? "איך מדדתם הצלחה ומה עשיתם כשמשהו לא עבד?" : "How did you measure success, and what did you do when something did not work?" },
    ],
  };
  return bank[kind] || bank.General;
}

// Requirement questions come from the saved requirements (same source as the preparation suggestions). They go first, since they are the most role-specific.
export function openingQuestions(requirements: string[], kind: InterviewKind, language: Language): StudioQuestion[] {
  const he = language === "he";
  const fromRequirements = requirements.filter(Boolean).slice(0, 5).map((requirement, index): StudioQuestion => ({
    id: `req${index + 1}`, type: "behavioral", requirement,
    text: he ? `המשרה דורשת: ״${requirement}״. ספרו על מקרה אמיתי שבו עשיתם את זה.` : `The role asks for: “${requirement}”. Tell me about a real time you did this.`,
  }));
  const kindQuestions = questionBank(kind, language);
  return [kindQuestions[0], ...fromRequirements, ...kindQuestions.slice(1)].filter(Boolean);
}

const clip = (text: string, max = 90) => { const clean = text.replace(/\s+/g, " ").trim(); return clean.length > max ? `${clean.slice(0, max - 1).trimEnd()}…` : clean; };

function quoteOf(answer: string) {
  const list = sentences(answer);
  const pick = list.find(s => hasStatedOutcome(s)) || list.find(s => /\d/.test(s)) || list[Math.min(1, list.length - 1)] || "";
  return clip(pick);
}

// Dynamic follow-up. It reacts to the answer's gaps first, then to uncovered requirements, then to the interview type.
export function nextFollowUp(opts: { answer: string; signals: AnswerSignals; question: StudioQuestion; asked: string[]; requirements: string[]; coveredRequirements: string[]; kind: InterviewKind; language: Language }): StudioQuestion | null {
  const { answer, signals, question, asked, requirements, coveredRequirements, kind, language } = opts;
  const he = language === "he";
  const quote = quoteOf(answer);
  const said = quote ? (he ? `כתבתם: ״${quote}״. ` : `You said: “${quote}”. `) : "";
  const make = (id: string, text: string, reason: string): StudioQuestion | null => asked.includes(id) ? null : { id, text: said + text, type: "behavioral", requirement: question.requirement, reason };
  const behavioral = question.type === "behavioral";
  if (signals.words < 8) return null;
  const gaps: (StudioQuestion | null)[] = [];
  if (signals.relevant === false) gaps.push(make("fu-relevance", he ? `איך זה קשור ל״${question.requirement}״?` : `How does this connect to “${question.requirement}”?`, he ? "התשובה לא נגעה בדרישה" : "The answer did not touch the requirement"));
  if (behavioral && !signals.example) gaps.push(make("fu-example", he ? "תנו דוגמה אחת מסוימת: מתי זה קרה, איפה ומי היה מעורב?" : "Give one specific example: when did it happen, where, and who was involved?", he ? "חסרה דוגמה קונקרטית" : "No concrete example"));
  if (behavioral && !signals.ownership) gaps.push(make("fu-ownership", he ? "מה אתם עשיתם בעצמכם, בניגוד לצוות?" : "What did you personally do, as opposed to the team?", he ? "החלק האישי לא ברור" : "Your personal part is unclear"));
  if (behavioral && !signals.result) gaps.push(make("fu-result", he ? "מה הייתה התוצאה בפועל ומה השתנה בעקבותיה?" : "What was the actual result, and what changed because of it?", he ? "חסרה תוצאה" : "No result"));
  if (behavioral && signals.result && !signals.number) gaps.push(make("fu-measure", he ? "איך ידעתם שזה הצליח? האם יש מדד אמיתי שאפשר לציין?" : "How did you know it worked? Is there a real measure you can cite?", he ? "התוצאה לא נמדדה" : "The result is not measured"));
  const gap = gaps.find(Boolean);
  if (gap) return gap;
  const remaining = requirements.find(requirement => !coveredRequirements.includes(requirement) && requirement !== question.requirement);
  if (remaining) {
    const id = `fu-req-${remaining}`;
    if (!asked.includes(id)) return { id, type: "behavioral", requirement: remaining, text: (he ? "תשובה טובה. עכשיו דרישה אחרת במשרה: " : "Good. Now another requirement in the role: ") + (he ? `״${remaining}״. איזה מקרה אמיתי מתאים?` : `“${remaining}”. Which real case fits?`), reason: he ? "דרישה שעוד לא תורגלה" : "A requirement not practiced yet" };
  }
  const deeper: Record<InterviewKind, [string, Text2][]> = {
    General: [["fu-learn", { en: "What did you learn from it that you would apply in this role?", he: "מה למדתם מזה ואיך תיישמו את זה בתפקיד הזה?" }]],
    Recruiter: [["fu-expect", { en: "What would make this role the right next step for you?", he: "מה יהפוך את התפקיד הזה לצעד הנכון עבורכם?" }]],
    "Hiring manager": [["fu-stakeholder", { en: "Who disagreed with you, and how did you handle it?", he: "מי לא הסכים איתכם ואיך טיפלתם בזה?" }], ["fu-priority", { en: "What would you do first in this team, and why?", he: "מה הייתם עושים ראשון בצוות הזה ולמה?" }]],
    Executive: [["fu-tradeoff", { en: "What did you give up, and who bore that cost?", he: "על מה ויתרתם ומי שילם על זה?" }], ["fu-business", { en: "Which business number moved because of this decision?", he: "איזה מדד עסקי זז בעקבות ההחלטה?" }]],
    Professional: [["fu-decision", { en: "Which technical decision would you change today, and why?", he: "איזו החלטה מקצועית הייתם משנים היום ולמה?" }], ["fu-tradeoff-p", { en: "What alternatives did you reject?", he: "אילו חלופות דחיתם?" }]],
  };
  const next = (deeper[kind] || deeper.General).find(([id]) => !asked.includes(id));
  return next ? { id: next[0], type: "approach", requirement: question.requirement, text: said + next[1][language], reason: he ? "העמקה לפי סוג הראיון" : "Deeper question for this interview type" } : null;
}

// Suggested structure for a better answer, built only from the candidate's own sentences.
// A part with no matching sentence stays empty and gets a focused request, never invented content.
export function improvedStructure(answer: string, evidence: string, language: Language): { parts: StructurePart[]; draft: string; missingCount: number } {
  const he = language === "he";
  const buckets: Record<StructurePart["key"], string[]> = { situation: [], task: [], action: [], result: [] };
  const rest: string[] = [];
  for (const s of sentences(answer)) {
    const w = tokens(s);
    const isResult = hasStatedOutcome(s);
    const isTask = he ? hasAny(s, taskHe) : taskEn.test(s);
    const isSituation = he ? hasAny(s, situationHe) : situationEn.test(s);
    const isAction = he ? hebrewFirstPersonPast(w) > 0 : actionEn.test(s);
    if (isResult) buckets.result.push(s);
    else if (isTask) buckets.task.push(s);
    else if (isAction) buckets.action.push(s);
    else if (isSituation) buckets.situation.push(s);
    else rest.push(s);
  }
  if (!buckets.situation.length && rest.length) buckets.situation.push(rest.shift() as string);
  buckets.action.push(...rest);
  const labels: Record<StructurePart["key"], Text2> = { situation: { en: "Situation", he: "מצב" }, task: { en: "Task", he: "משימה" }, action: { en: "Action", he: "פעולה" }, result: { en: "Result", he: "תוצאה" } };
  const asks: Record<StructurePart["key"], Text2> = {
    situation: { en: "In one sentence: where and when was this, and why did it matter?", he: "במשפט אחד: איפה ומתי זה היה ולמה זה היה חשוב?" },
    task: { en: "What exactly were you responsible for or trying to achieve?", he: "על מה בדיוק הייתם אחראים או מה ניסיתם להשיג?" },
    action: { en: "Which 2 or 3 steps did you take yourself?", he: "אילו 2 או 3 צעדים עשיתם בעצמכם?" },
    result: { en: "What changed because of your work? Add a number only if it is real.", he: "מה השתנה בזכות העבודה שלכם? הוסיפו מספר רק אם הוא אמיתי." },
  };
  const parts = (Object.keys(buckets) as StructurePart["key"][]).map(key => ({ key, label: labels[key][language], text: buckets[key].join(" "), ask: asks[key][language] }));
  const missingCount = parts.filter(part => !part.text).length;
  const placeholder = (part: StructurePart) => `[${he ? "להשלמה" : "to add"}: ${part.ask}]`;
  let draft = parts.map(part => `${part.label}: ${part.text || placeholder(part)}`).join("\n");
  if (evidence.trim()) draft += `\n\n${he ? "דוגמה שמורה אצלכם לדרישה (לשימוש רק אם היא נכונה)" : "Example you saved for this requirement (use only if accurate)"}: ${evidence.trim()}`;
  return { parts, draft, missingCount };
}

export function comparePoints(before: AnswerSignals, after: AnswerSignals, language: Language): string[] {
  const he = language === "he";
  const out: string[] = [];
  const check = (was: boolean, now: boolean, label: Text2) => { if (!was && now) out.push(label[language]); };
  check(before.example, after.example, { en: "Added a concrete example.", he: "נוספה דוגמה קונקרטית." });
  check(before.ownership, after.ownership, { en: "Your personal role is clearer.", he: "התפקיד האישי ברור יותר." });
  check(before.result, after.result, { en: "A result is now stated.", he: "נוספה תוצאה." });
  check(!!before.relevant, !!after.relevant, { en: "It now answers the requirement.", he: "התשובה עונה כעת על הדרישה." });
  if (before.star.situation !== after.star.situation || before.star.task !== after.star.task) check(before.star.situation && before.star.task, after.star.situation && after.star.task, { en: "More of the STAR structure is present.", he: "יותר מרכיבי STAR קיימים." });
  if (!out.length) out.push(he ? "עדיין אין שיפור ברור במדדים. נסו לטפל בנקודה הראשונה במשוב." : "No clear gain on these checks yet. Try the first point in the feedback.");
  return out;
}
