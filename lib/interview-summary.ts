import type { Language, StudioTurn } from "./interview-studio.ts";
import type { RequirementStatus } from "./interview-readiness.ts";
import { interviewerLines } from "./interview-readiness.ts";

export type SummarySection = { key: "intro" | "strengths" | "examples" | "answers" | "gaps" | "questions"; title: string; items: string[]; empty: string };
export type PrepSummary = { heading: string; sections: SummarySection[]; text: string };

const clip = (text: string, max = 400) => { const clean = text.replace(/\s+/g, " ").trim(); return clean.length > max ? `${clean.slice(0, max - 1).trimEnd()}…` : clean; };

// Personal interview preparation summary. Uses only what the user saved or wrote. Nothing is generated or guessed.
export function buildPrepSummary(input: { role: string; company: string; professionalSummary: string; statuses: RequirementStatus[]; turns: StudioTurn[]; interviewerQuestions: string; language: Language }): PrepSummary {
  const he = input.language === "he";
  const { statuses, turns } = input;
  const heading = he ? `סיכום הכנה לראיון: ${input.role}${input.company ? ` · ${input.company}` : ""}` : `Interview preparation summary: ${input.role}${input.company ? ` · ${input.company}` : ""}`;
  const intro = input.professionalSummary.trim() ? [clip(input.professionalSummary, 600)] : [];
  const strengths = statuses.filter(item => item.status === "ready").map(item => `${item.requirement}: ${clip(item.evidence, 200)}`);
  const examples = statuses.filter(item => item.status !== "gap").map(item => `${item.requirement}: ${clip(item.evidence || item.cvLine, 300)}${item.status === "partial" ? (he ? " (חסרה תוצאה)" : " (result not stated yet)") : ""}`);
  const answers = turns.filter(turn => turn.attempts.length).map(turn => `${turn.question.text}\n${clip(turn.attempts[turn.attempts.length - 1].answer, 900)}`);
  const gaps = statuses.filter(item => item.status === "gap").map(item => he ? `${item.requirement}: אין עדיין ניסיון מתועד` : `${item.requirement}: no documented experience yet`);
  const questions = interviewerLines(input.interviewerQuestions);
  const sections: SummarySection[] = [
    { key: "intro", title: he ? "הצגה עצמית" : "Self-introduction", items: intro, empty: he ? "עוד לא נכתבה. הוסיפו תקציר מקצועי בפרופיל כדי שיופיע כאן." : "Not written yet. Add a professional summary in your profile and it will appear here." },
    { key: "strengths", title: he ? "נקודות חוזקה מתועדות" : "Documented strengths", items: strengths, empty: he ? "אין עדיין דוגמה עם תוצאה." : "No example with a stated result yet." },
    { key: "examples", title: he ? "דוגמאות מקצועיות" : "Professional examples", items: examples, empty: he ? "אין עדיין דוגמאות שמורות." : "No saved examples yet." },
    { key: "answers", title: he ? "תשובות שמורות" : "Saved answers", items: answers, empty: he ? "עוד לא תרגלתם שאלה." : "No practiced questions yet." },
    { key: "gaps", title: he ? "פערים להתכונן אליהם" : "Gaps to prepare for", items: gaps, empty: he ? "אין פערים מתועדים." : "No documented gaps." },
    { key: "questions", title: he ? "שאלות למראיין" : "Questions for the interviewer", items: questions, empty: he ? "עוד לא נכתבו." : "None written yet." },
  ];
  const text = [heading, ...sections.map(section => `\n${section.title}\n${section.items.length ? section.items.map(item => `- ${item}`).join("\n") : `- ${section.empty}`}`)].join("\n");
  return { heading, sections, text };
}
