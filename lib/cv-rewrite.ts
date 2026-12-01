// Rules-based, controlled rewrite. Pattern rules only: no model, no invented facts.
// Every proposal is a Before/After pair that the user approves, edits or rejects. Nothing is applied automatically.
import { type CvDocument, hasHebrew, isBullet, stripBullet, wordsOf } from "./cv-parse.ts";
import { type Bi, hasMetric, startsWithAction } from "./cv-analysis.ts";

export type RewriteAction = "improve" | "shorten" | "achievements" | "managerial" | "tailor" | "english" | "natural" | "dedupe";
export const rewriteActions: { id: RewriteAction; label: Bi }[] = [
  { id: "improve", label: { en: "Improve wording", he: "שפר ניסוח" } },
  { id: "shorten", label: { en: "Shorten", he: "קצר" } },
  { id: "achievements", label: { en: "Highlight achievements", he: "הדגש הישגים" } },
  { id: "managerial", label: { en: "Managerial wording", he: "ניסוח ניהולי" } },
  { id: "tailor", label: { en: "Tailor to job", he: "התאם למשרה" } },
  { id: "english", label: { en: "Fix basic English", he: "שפר אנגלית" } },
  { id: "natural", label: { en: "More natural", he: "טבעי יותר" } },
  { id: "dedupe", label: { en: "Remove repetition", he: "הסר חזרתיות" } },
];
export const rewriteHonesty: Bi = { en: "Rule-based suggestions, not AI. They only rephrase what you wrote. Review each one.", he: "הצעות מבוססות כללים, לא AI. הן רק מנסחות מחדש את מה שכתבתם. בדקו כל הצעה." };

const gerunds: Record<string, string> = { managing: "Managed", leading: "Led", developing: "Developed", building: "Built", creating: "Created", designing: "Designed", running: "Ran", handling: "Handled", coordinating: "Coordinated", maintaining: "Maintained", overseeing: "Oversaw", delivering: "Delivered", implementing: "Implemented", analyzing: "Analyzed", analysing: "Analysed", planning: "Planned", training: "Trained", supporting: "Supported", preparing: "Prepared", processing: "Processed", writing: "Wrote", selling: "Sold", recruiting: "Recruited", organizing: "Organized", monitoring: "Monitored", testing: "Tested", improving: "Improved", ensuring: "Ensured", providing: "Provided", executing: "Executed", performing: "Performed", negotiating: "Negotiated", supervising: "Supervised", launching: "Launched", reporting: "Reported", owning: "Owned", driving: "Drove", delivering_: "Delivered" };
const cap = (s: string) => s.slice(0, 1).toUpperCase() + s.slice(1);
const tidy = (s: string) => s.replace(/\s{2,}/g, " ").replace(/\s+([,.;:!?])/g, "$1").replace(/^[\s,;:-]+/, "").trim();
const lowerFirst = (s: string) => s.slice(0, 1).toLowerCase() + s.slice(1);

type R = { after: string; note?: Bi; ask?: Bi };

function improveEn(line: string): R {
  let s = line.trim(); let note: Bi | undefined;
  let m: RegExpMatchArray | null;
  if ((m = s.match(/^(?:was |were )?responsible for (\w+ing)\b\s*(.*)$/i)) && gerunds[m[1].toLowerCase()]) { s = gerunds[m[1].toLowerCase()] + " " + m[2]; note = { en: "Started with the action instead of \"responsible for\".", he: "פתיחה בפעולה במקום \"responsible for\"." }; }
  else if ((m = s.match(/^(?:was |were )?responsible for\s+(.*)$/i))) { s = "Handled " + m[1]; note = { en: "Replaced \"responsible for\" with an action verb. Pick a stronger verb if one is true (led, owned, built).", he: "הוחלף \"responsible for\" בפועל. בחרו פועל חזק יותר אם הוא נכון (led, owned, built)." }; }
  else if ((m = s.match(/^(?:duties included|tasks included)[:\s]+(\w+ing)?\s*(.*)$/i))) { s = m[1] && gerunds[m[1].toLowerCase()] ? gerunds[m[1].toLowerCase()] + " " + m[2] : cap((m[1] ? m[1] + " " : "") + m[2]); note = { en: "Removed the duty label.", he: "הוסרה תווית התפקיד." }; }
  else if ((m = s.match(/^helped (?:with|to|in)\s+(.*)$/i))) { s = "Supported " + m[1]; note = { en: "\"Supported\" is clearer than \"helped with\". If you led it, say so.", he: "\"Supported\" ברור יותר מ\"helped with\". אם הובלתם, כתבו זאת." }; }
  else if ((m = s.match(/^assisted (?:with|in)\s+(.*)$/i))) { s = "Supported " + m[1]; note = { en: "Shorter, direct opener.", he: "פתיחה קצרה וישירה." }; }
  else if ((m = s.match(/^worked on\s+(.*)$/i))) { s = "Contributed to " + m[1]; note = { en: "Says what you contributed. Add your specific part if you can.", he: "מציין תרומה. הוסיפו את החלק הספציפי שלכם אם אפשר." }; }
  else if ((m = s.match(/^(?:was|were) involved in\s+(.*)$/i))) { s = "Took part in " + m[1]; note = { en: "More direct. Say what you did if you can.", he: "ישיר יותר. כתבו מה עשיתם אם אפשר." }; }
  s = s.replace(/,?\s*\betc\.?(?=\W*$)/i, "").replace(/\band so on\b/i, "");
  return { after: tidy(cap(s)), note };
}
function improveHe(line: string): R {
  let s = line.trim(); let note: Bi | undefined; let m: RegExpMatchArray | null;
  if ((m = s.match(/^הייתי אחראי(?:ת)? על\s+(.*)$/u))) { s = "אחריות על " + m[1]; note = { en: "Noun form instead of \"I was responsible\".", he: "ניסוח שמני במקום \"הייתי אחראי\". עדיף פועל כמו ניהלתי או הובלתי אם נכון." }; }
  else if ((m = s.match(/^עזרתי ב(.*)$/u))) { s = "סייעתי ב" + m[1]; note = { en: "More professional verb.", he: "פועל מקצועי יותר." }; }
  else if ((m = s.match(/^הייתי מעורב(?:ת)? ב(.*)$/u))) { s = "השתתפתי ב" + m[1]; note = { en: "More direct.", he: "ישיר יותר. כתבו מה עשיתם אם אפשר." }; }
  s = s.replace(/\s*(?:בין היתר|וכו['׳]?)(?=[\s.,]|$)/gu, "");
  return { after: tidy(s), note };
}

function shortenLine(line: string, he: boolean): R {
  let s = line;
  const en: [RegExp, string][] = [[/\bin order to\b/gi, "to"], [/\ba number of\b/gi, "several"], [/\bon a daily basis\b/gi, "daily"], [/\bon a regular basis\b/gi, "regularly"], [/\bdue to the fact that\b/gi, "because"], [/\bwas able to\b\s*/gi, ""], [/\b(?:very|really|various|numerous|successfully)\s+/gi, ""], [/\bin a timely manner\b/gi, "on time"], [/\bthe majority of\b/gi, "most"], [/\bat this point in time\b/gi, "now"], [/\bwith the aim of\b/gi, "to"], [/\s*,?\s*\betc\.?(?=\W*$)/gi, ""]];
  const hl: [RegExp, string][] = [[/על מנת ל/gu, "כדי ל"], [/\bמאוד\s+/gu, ""], [/באופן שוטף/gu, "שוטף"], [/\s*(?:בין היתר|וכו['׳]?)(?=[\s.,]|$)/gu, ""]];
  for (const [re, to] of he ? hl : en) s = s.replace(re, to);
  s = tidy(s);
  const long = wordsOf(s).length > 30;
  return { after: he ? s : cap(s), note: long ? { en: "Still long. Consider splitting it into two bullets: the action, then the result.", he: "עדיין ארוך. שקלו לפצל לשני תבליטים: הפעולה ואז התוצאה." } : undefined };
}

function achievementsLine(line: string, he: boolean): R {
  const re = he ? /^(.*?)[,]?\s*(?:מה ש(?:הביא|הוביל|הגדיל|חסך|קיצר|שיפר)|וכתוצאה מכך|דבר ש(?:הביא|הוביל))\s+(.*)$/u : /^(.*?),?\s*(?:resulting in|which resulted in|leading to|which led to|which resulted|thereby)\s+(.*)$/i;
  const m = line.match(re);
  if (m && hasMetric(m[2])) return { after: tidy(he ? `${m[2].replace(/[.]$/, "")}: ${m[1]}` : `${cap(m[2].replace(/[.]$/, ""))}: ${lowerFirst(m[1])}`), note: { en: "Moved the measurable result to the front.", he: "התוצאה המדידה הועברה להתחלה." } };
  if (hasMetric(line)) return { after: line, note: { en: "This line already contains a figure.", he: "בשורה זו כבר יש נתון." } };
  return { after: line, ask: { en: "What changed because of this work? A number, a time saved, a customer or manager reaction. Only add it if it is real.", he: "מה השתנה בזכות העבודה הזו? מספר, זמן שנחסך, תגובת לקוח או מנהל. הוסיפו רק אם זה אמיתי." } };
}

function managerialLine(line: string, he: boolean): R {
  if (he) {
    const m = line.match(/^הייתי אחראי(?:ת)? על ניהול\s+(.*)$/u);
    if (m) return { after: "ניהלתי " + m[1], note: { en: "Direct verb.", he: "פועל ישיר." } };
    if (/ניהל|הוביל|ריכז/u.test(line)) return { after: line, ask: { en: "How many people or what budget did this cover?", he: "כמה אנשים או איזה תקציב זה כלל?" } };
    return { after: line, ask: { en: "Did you lead people, a budget or a decision here? If so, say how many.", he: "האם הובלתם אנשים, תקציב או החלטה? אם כן, כתבו כמה." } };
  }
  const g = line.match(/^(?:was |were )?responsible for (managing|leading|overseeing|supervising|directing|running)\b\s*(.*)$/i);
  if (g) return { after: tidy(gerunds[g[1].toLowerCase()] + " " + g[2]), note: { en: "Direct leadership verb.", he: "פועל ניהולי ישיר." } };
  if (/\b(?:managed|led|supervised|oversaw|directed|headed)\b/i.test(line)) return { after: line, ask: { en: "How many people or what budget did this cover?", he: "כמה אנשים או איזה תקציב זה כלל?" } };
  return { after: line, ask: { en: "Did you lead people, a budget or a decision here? If so, say how many. The wording changes only with your facts.", he: "האם הובלתם אנשים, תקציב או החלטה? אם כן, כתבו כמה. הניסוח משתנה רק לפי העובדות שלכם." } };
}

const spell: [RegExp, string][] = [[/\brecieve\b/gi, "receive"], [/\bmanagment\b/gi, "management"], [/\bexperiance\b/gi, "experience"], [/\bresponsable\b/gi, "responsible"], [/\bteh\b/gi, "the"], [/\bsucessful(ly)?\b/gi, "successful$1"], [/\bdevelopement\b/gi, "development"], [/\benviroment\b/gi, "environment"], [/\bcustomar(s?)\b/gi, "customer$1"], [/\bimplamented\b/gi, "implemented"], [/\bcommunicaton\b/gi, "communication"], [/\bcoordinat(?:ed|ing) with with\b/gi, "coordinated with"], [/\bi\b(?=\s|')/g, "I"], [/\bCv\b|\bcv\b/g, "CV"]];
function englishLine(line: string): R {
  let s = line;
  for (const [re, to] of spell) s = s.replace(re, to);
  s = tidy(s).replace(/\b(\w+)\s+\1\b/gi, "$1");
  return { after: cap(s), note: { en: "Basic spelling and spacing only. This is not a full grammar check.", he: "תיקון איות ורווחים בסיסי בלבד, לא בדיקת דקדוק מלאה." } };
}
function naturalLine(line: string, he: boolean): R {
  if (he) return { after: tidy(line.replace(/\b(?:שחקן צוות|עובד קשה|בעל מוטיבציה גבוהה)\b[,.]?\s*/gu, "")), note: { en: "Removed stock phrases.", he: "הוסרו ביטויים שחוקים." } };
  const map: [RegExp, string][] = [[/\butili[sz]ed?\b/gi, "used"], [/\bleverag(?:e|ed|ing)\b/gi, "used"], [/\bspearheaded\b/gi, "led"], [/\bsuccessfully\s+/gi, ""], [/\bin a timely manner\b/gi, "on time"], [/\b(?:results|detail)[- ]oriented\b,?\s*/gi, ""], [/\bteam player\b,?\s*/gi, ""], [/\bpassionate about\b/gi, "focused on"], [/\bsynerg(?:y|ies)\b/gi, "collaboration"]];
  let s = line; for (const [re, to] of map) s = s.replace(re, to);
  return { after: cap(tidy(s)), note: { en: "Plainer words and fewer stock phrases.", he: "מילים פשוטות יותר ופחות ביטויים שחוקים." } };
}
function dedupeLine(line: string): R {
  const s = line.replace(/\b(\w+)(\s+\1\b)+/gi, "$1").replace(/(\b[\w\s]{6,}?\b)\s+and\s+\1\b/gi, "$1");
  return { after: tidy(s), note: { en: "Removed repeated words.", he: "הוסרו מילים חוזרות." } };
}

export function rewriteLine(line: string, action: RewriteAction, ctx: { jobKeywords?: string[] } = {}): R {
  const he = hasHebrew(line);
  switch (action) {
    case "improve": return he ? improveHe(line) : improveEn(line);
    case "shorten": return shortenLine(line, he);
    case "achievements": return achievementsLine(line, he);
    case "managerial": return managerialLine(line, he);
    case "english": return he ? { after: line, note: { en: "This line is Hebrew. Nothing to fix.", he: "השורה בעברית. אין מה לתקן." } } : englishLine(line);
    case "natural": return naturalLine(line, he);
    case "dedupe": return dedupeLine(line);
    case "tailor": {
      const lower = line.toLowerCase();
      const found = (ctx.jobKeywords || []).filter(k => lower.includes(k.toLowerCase()));
      return { after: line, note: found.length ? { en: "Matches the job on: " + found.slice(0, 5).join(", ") + ".", he: "תואם למשרה ב: " + found.slice(0, 5).join(", ") + "." } : undefined };
    }
  }
}

export type Change = { id: string; kind: "replace" | "remove" | "insert" | "ask"; sectionId: string; before: string; after: string; note?: Bi; ask?: Bi; action: RewriteAction; label?: Bi };
export type Scope = { kind: "doc" } | { kind: "section"; sectionId: string } | { kind: "line"; sectionId: string; text: string };

const cid = () => Math.random().toString(36).slice(2, 9);
const same = (a: string, b: string) => a.replace(/\s+/g, " ").trim() === b.replace(/\s+/g, " ").trim();

export function proposeChanges(doc: CvDocument, action: RewriteAction, scope: Scope, ctx: { jobKeywords?: string[] } = {}): Change[] {
  const out: Change[] = [];
  const secs = doc.sections.filter(s => scope.kind === "doc" ? (s.key === "experience" || s.key === "summary") : s.id === (scope as { sectionId: string }).sectionId);
  const seen = new Set<string>();
  for (const s of secs) {
    for (const raw of s.body.split("\n")) {
      const t = raw.trim(); if (!t) continue;
      const text = isBullet(t) ? stripBullet(t) : t;
      if (scope.kind === "line" && !same(text, scope.text)) continue;
      if (wordsOf(text).length < 3) continue;
      if (action === "dedupe") { const k = text.toLowerCase().replace(/\W+/g, " ").trim(); if (seen.has(k)) { out.push({ id: cid(), kind: "remove", sectionId: s.id, before: text, after: "", action, note: { en: "Exact repeat of an earlier line.", he: "חזרה מדויקת על שורה קודמת." } }); continue; } seen.add(k); }
      if (scope.kind !== "line" && s.key === "other" && action !== "english") continue;
      if (scope.kind !== "line" && !isBullet(t) && wordsOf(text).length < 9 && s.key === "experience") continue; // role headers and dates
      const r = rewriteLine(text, action, ctx);
      if (r.ask) out.push({ id: cid(), kind: "ask", sectionId: s.id, before: text, after: text, ask: r.ask, action });
      else if (!r.after.trim()) out.push({ id: cid(), kind: "remove", sectionId: s.id, before: text, after: "", note: r.note, action });
      else if (!same(r.after, text)) out.push({ id: cid(), kind: "replace", sectionId: s.id, before: text, after: r.after, note: r.note, action });
      else if (scope.kind === "line" && r.note) out.push({ id: cid(), kind: "ask", sectionId: s.id, before: text, after: text, ask: r.note, action });
    }
  }
  return out;
}

/** Applies one change. Returns null when the text it refers to no longer exists (edited since). */
export function applyChange(doc: CvDocument, change: Change, finalText?: string): CvDocument | null {
  const sec = doc.sections.find(s => s.id === change.sectionId); if (!sec) return null;
  const lines = sec.body.split("\n");
  if (change.kind === "insert") {
    const i = lines.findIndex(l => !l.trim());
    const at = i === -1 ? lines.length : i;
    lines.splice(at, 0, "• " + (finalText ?? change.after));
    return { ...doc, updatedAt: new Date().toISOString(), sections: doc.sections.map(s => s.id === sec.id ? { ...s, body: lines.join("\n") } : s) };
  }
  const idx = lines.findIndex(l => same(isBullet(l) ? stripBullet(l) : l, change.before));
  if (idx === -1) return null;
  const prefix = (lines[idx].match(/^\s*(?:[•●▪◦‣·–—*\-]|\d+[.)])\s+/u) || [""])[0];
  if (change.kind === "remove") lines.splice(idx, 1); else lines[idx] = prefix + (finalText ?? change.after);
  return { ...doc, updatedAt: new Date().toISOString(), sections: doc.sections.map(s => s.id === sec.id ? { ...s, body: lines.join("\n") } : s) };
}
export { startsWithAction };
