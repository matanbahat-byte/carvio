// Rules-based job match. Compares job requirements with real lines in the CV and confirmed Career DNA facts.
// A word overlap shows where the CV talks about similar things. It is not proof that a requirement is met.
import { extractJobRequirements, splitRequirementText } from "./job-requirements.ts";
import { tokens } from "./cv-grounding.ts";
import { type CvDocument, isBullet, stripBullet, yearsOfExperience, skillList } from "./cv-parse.ts";
import type { Bi } from "./cv-analysis.ts";

export type JobInput = { id: string; role: string; company: string; requirements?: string; jobDescription?: string };
export type Req = { text: string; level: "must" | "nice" };
export type Status = "match" | "partial" | "gap";
export type MatchRow = Req & { status: Status; evidence?: string; shared: string[]; source?: "cv" | "dna"; experienceYearsUnverified?: true };
export type JobSuggestion = { id: string; kind: "move" | "words" | "confirm"; requirement: string; line?: string; title: Bi; why: Bi };
export type JobMatch = { rows: MatchRow[]; counts: Record<Status, number>; seniority?: Bi; suggestions: JobSuggestion[]; usedDescription: boolean; keywordsMissing: string[] };

const niceRe = /^(?:nice[- ]to[- ]haves?|preferred(?: qualifications?| skills?)?|optional|bonus|יתרון(?: משמעותי)?|רצוי|דרישות יתרון)\s*[:：]/i;

/** Uses saved requirements first and falls back to the saved job description, so nothing is asked twice. */
export function jobRequirements(job: JobInput): { reqs: Req[]; usedDescription: boolean } {
  const saved = (job.requirements || "").trim();
  const list = saved ? splitRequirementText(saved) : extractJobRequirements(job.jobDescription || "");
  const reqs = list.map(text => niceRe.test(text) ? { text: text.replace(niceRe, "").trim(), level: "nice" as const } : { text, level: "must" as const }).filter(r => r.text);
  return { reqs: reqs.slice(0, 14), usedDescription: !saved && reqs.length > 0 };
}

// Date ranges estimate overall career span, never time spent in a specific skill.
// Guard common numeric experience requirements before treating word overlap as a match.
function asksForExperienceYears(text: string): boolean {
  const value = text.normalize("NFKC");
  return /\b\d{1,2}\s*\+?\s*(?:years?|yrs?)(?:\s+of)?\s+[^.;\n]{0,65}\bexperience\b/i.test(value)
    || /\bexperience\b[^.;\n]{0,35}\b\d{1,2}\s*\+?\s*(?:years?|yrs?)\b/i.test(value)
    || /^(?:(?:at least|minimum(?: of)?)\s+\d{1,2}\s*\+?|\d{1,2}\s*\+)\s*(?:years?|yrs?)\b(?!\s+ago\b)/i.test(value)
    || /\d{1,2}\s*\+?\s*(?:שנות|שנים|שנה)[^.;\n]{0,40}ניסיון|ניסיון[^.;\n]{0,35}\d{1,2}\s*\+?\s*(?:שנות|שנים|שנה)/u.test(value);
}
const uid = () => Math.random().toString(36).slice(2, 8);

export function matchJob(doc: CvDocument, job: JobInput, dnaFacts: string[] = []): JobMatch {
  const { reqs, usedDescription } = jobRequirements(job);
  const cvLines = doc.sections.flatMap(s => s.body.split("\n")).map(l => stripBullet(l)).filter(l => l.length >= 8);
  const pool = [...cvLines.map(text => ({ text, source: "cv" as const })), ...dnaFacts.map(text => ({ text, source: "dna" as const }))].map(p => ({ ...p, set: new Set(tokens(p.text)) }));
  const rows: MatchRow[] = reqs.map(r => {
    const need = Array.from(new Set(tokens(r.text)));
    let best: { text: string; shared: string[]; source: "cv" | "dna" } | null = null;
    for (const p of pool) {
      const shared = need.filter(t => p.set.has(t));
      if (!best || shared.length > best.shared.length) best = { text: p.text, shared, source: p.source };
    }
    const ratio = best && need.length ? best.shared.length / need.length : 0;
    const status: Status = !best || !best.shared.length ? "gap" : ratio >= 0.6 || (need.length <= 2 && best.shared.length === need.length) ? "match" : "partial";
    const experienceYearsUnverified = asksForExperienceYears(r.text);
    return { ...r, status: experienceYearsUnverified && status === "match" ? "partial" : status, ...(experienceYearsUnverified ? { experienceYearsUnverified: true as const } : {}), evidence: status === "gap" ? undefined : best!.text, shared: best?.shared || [], source: status === "gap" ? undefined : best!.source };
  });
  const counts = { match: 0, partial: 0, gap: 0 } as Record<Status, number>;
  rows.forEach(r => { counts[r.status]++; });
  const text = `${job.role}\n${job.jobDescription || ""}\n${job.requirements || ""}`;
  const yrs = text.match(/(\d{1,2})\s*\+?\s*(?:years|yrs|שנות|שנים)/i);
  const cvYears = yearsOfExperience(doc);
  const wantsLead = /\b(?:lead|manage|head|director|senior)\b|ניהול|מנהל|בכיר|הובלה/i.test(text);
  const seniority: Bi | undefined = rows.some(r => r.experienceYearsUnverified) ? {
    en: cvYears ? `Your CV dates span about ${cvYears} years overall. They do not verify how many years of the relevant experience you have.` : "There are no usable date ranges in this CV to check years of relevant experience.",
    he: cvYears ? `טווח התאריכים בקורות החיים הוא כ־${cvYears} שנים בסך הכול. אי אפשר להסיק ממנו כמה שנות ניסיון רלוונטי יש לכם.` : "אין בקורות החיים טווחי תאריכים שאפשר להסתמך עליהם כדי לבדוק שנות ניסיון רלוונטי.",
  } : yrs ? { en: `The job asks for about ${yrs[1]}+ years. Your CV shows about ${cvYears || "no dated"} years${wantsLead ? ", and the job points to leadership" : ""}.`, he: `המשרה מבקשת כ־${yrs[1]}+ שנים. בקורות החיים מופיעות כ־${cvYears || "ללא תאריכים"} שנים${wantsLead ? ", והמשרה מצביעה על הובלה" : ""}.` } : wantsLead ? { en: "The job points to leadership or seniority. Check that your CV shows it.", he: "המשרה מצביעה על הובלה או בכירות. ודאו שקורות החיים מראים זאת." } : undefined;
  const suggestions: JobSuggestion[] = [];
  for (const r of rows) {
    if (r.experienceYearsUnverified) continue;
    if (r.status === "match" && r.evidence && r.source === "cv") suggestions.push({ id: uid(), kind: "move", requirement: r.text, line: r.evidence, title: { en: "Move this line higher in its role", he: "העבירו שורה זו גבוה יותר בתפקיד" }, why: { en: `It is your evidence for "${r.text}". Employers read the top lines first.`, he: `זו הראיה שלכם ל"${r.text}". מעסיקים קוראים קודם את השורות העליונות.` } });
    else if (r.status === "partial" && r.evidence) suggestions.push({ id: uid(), kind: "words", requirement: r.text, line: r.evidence, title: { en: "Use the job's own words here, only if accurate", he: "השתמשו במילות המשרה כאן, רק אם זה מדויק" }, why: { en: `This line relates to "${r.text}" but shares only: ${r.shared.join(", ")}. Matching wording helps a reader see the link.`, he: `השורה קשורה ל"${r.text}" אך משותף רק: ${r.shared.join(", ")}. ניסוח תואם עוזר לקורא לראות את הקשר.` } });
    else if (r.status === "gap") suggestions.push({ id: uid(), kind: "confirm", requirement: r.text, title: { en: `No evidence for "${r.text}"`, he: `אין ראיה ל"${r.text}"` }, why: { en: "Do not add it unless you really have this experience. If you do, tell the coach and it becomes a line you approve.", he: "אל תוסיפו אם אין לכם ניסיון אמיתי. אם יש, ספרו למאמן והוא יהפוך זאת לשורה שתאשרו." } });
  }
  const cvTok = new Set(tokens(doc.sections.map(s => s.body).join("\n")));
  const keywordsMissing = Array.from(new Set(rows.flatMap(r => tokens(r.text)))).filter(t => !cvTok.has(t)).slice(0, 12);
  return { rows, counts, seniority, suggestions: suggestions.slice(0, 10), usedDescription, keywordsMissing };
}

/** Creates a job-specific copy. Only reorders existing lines: matched skills first, matched bullets first inside a block. Never adds a requirement. */
export function createJobVersion(doc: CvDocument, job: JobInput, match: JobMatch): CvDocument {
  const evidence = new Set(match.rows.filter(r => r.status !== "gap" && r.source === "cv" && r.evidence).map(r => r.evidence as string));
  const reqTokens = new Set(match.rows.flatMap(r => tokens(r.text)));
  const sections = doc.sections.map(s => {
    if (s.key === "skills") {
      const items = skillList({ ...doc, sections: [s] });
      if (items.length < 3 || /\n/.test(s.body.trim()) && !/,/.test(s.body)) return s;
      const hit = items.filter(i => tokens(i).some(t => reqTokens.has(t)));
      return { ...s, id: "sec-" + uid(), body: [...hit, ...items.filter(i => !hit.includes(i))].join(", ") };
    }
    if (s.key !== "experience") return { ...s, id: "sec-" + uid() };
    const lines = s.body.split("\n");
    const out: string[] = []; let run: string[] = [];
    const flush = () => { if (run.length) { const rank = (l: string) => evidence.has(stripBullet(l)) ? 0 : 1; out.push(...run.map((l, i) => ({ l, i })).sort((a, b) => rank(a.l) - rank(b.l) || a.i - b.i).map(x => x.l)); run = []; } };
    for (const l of lines) { if (isBullet(l)) run.push(l); else { flush(); out.push(l); } }
    flush();
    return { ...s, id: "sec-" + uid(), body: out.join("\n") };
  });
  return { ...doc, id: "cv-" + uid(), title: `${doc.title.split(" · ")[0]} · ${job.role}${job.company ? " @ " + job.company : ""}`, jobId: job.id, jobLabel: `${job.role}${job.company ? " · " + job.company : ""}`, sourceDocId: doc.id, sections, updatedAt: new Date().toISOString() };
}
