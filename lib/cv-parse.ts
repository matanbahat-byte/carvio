// Rules-based CV text parsing. No AI: headings, bullets, dates and contact lines are found with patterns.
export type CvLang = "he" | "en";
export type SectionKey = "summary" | "experience" | "education" | "skills" | "other";
export type CvSection = { id: string; key: SectionKey; heading: string; body: string };
export type CvDocument = {
  id: string; title: string; templateId: string; density: "compact" | "normal" | "airy";
  name: string; contact: string; sections: CvSection[];
  jobId?: string; jobLabel?: string; sourceDocId?: string; updatedAt: string;
};

const headingPatterns: { key: SectionKey; re: RegExp; en: string; he: string }[] = [
  { key: "summary", re: /^(?:professional summary|summary|profile|about me|career objective|objective|תקציר(?: מקצועי)?|פרופיל(?: מקצועי)?|אודות|מטרת(?: הקריירה)?)$/iu, en: "Summary", he: "תקציר מקצועי" },
  { key: "experience", re: /^(?:professional experience|work experience|work history|employment(?: history)?|experience|career history|ניסיון(?: מקצועי| תעסוקתי| בעבודה)?|תעסוקה|היסטוריית תעסוקה)$/iu, en: "Experience", he: "ניסיון מקצועי" },
  { key: "education", re: /^(?:education(?: and training)?|academic background|השכלה(?: והכשרה)?|לימודים|רקע אקדמי)$/iu, en: "Education", he: "השכלה" },
  { key: "skills", re: /^(?:skills|technical skills|core skills|key skills|core competencies|competencies|expertise|tools(?: and technologies)?|כישורים|מיומנויות|יכולות|כלים וטכנולוגיות|תחומי מומחיות|מומחיות)$/iu, en: "Skills", he: "כישורים" },
];
const otherHeading = /^(?:languages|certifications?|certificates|courses|projects|volunteering|military service|awards|publications|references|additional information|שפות|הסמכות|קורסים|פרויקטים|התנדבות|שירות צבאי|פרסים|פרסומים|המלצות|מידע נוסף)$/iu;

export function detectLang(text: string): CvLang {
  const he = (text.match(/[\u0590-\u05FF]/g) || []).length;
  const en = (text.match(/[A-Za-z]/g) || []).length;
  return he > en ? "he" : "en";
}
export function hasHebrew(text: string) { return /[\u0590-\u05FF]/.test(text); }
export const isBullet = (line: string) => /^\s*(?:[•●▪◦‣·–—*\-]|\d+[.)])\s+/u.test(line);
export const stripBullet = (line: string) => line.replace(/^\s*(?:[•●▪◦‣·–—*\-]|\d+[.)])\s+/u, "").trim();
export const wordsOf = (text: string) => text.trim().split(/\s+/).filter(Boolean);
const newId = (p: string) => p + "-" + Math.random().toString(36).slice(2, 9);

export function headingKey(line: string): { key: SectionKey; known: boolean } | null {
  const t = line.trim().replace(/[:：]\s*$/, "").trim();
  if (!t || t.length > 40) return null;
  for (const h of headingPatterns) if (h.re.test(t)) return { key: h.key, known: true };
  if (otherHeading.test(t)) return { key: "other", known: true };
  return null;
}

export function defaultHeading(key: SectionKey, lang: CvLang) {
  const h = headingPatterns.find(item => item.key === key);
  return h ? h[lang] : (lang === "he" ? "נוסף" : "Additional");
}

const contactRe = /@|https?:\/\/|linkedin\.com|\+?\d[\d\s()-]{7,}\d/i;

/** Parse pasted or extracted CV text into a document. Lines before the first heading become name and contact. */
export function parseCv(text: string, lang: CvLang = detectLang(text), title = ""): CvDocument {
  const lines = text.replace(/\r\n?/g, "\n").split("\n").map(l => l.replace(/\s+$/, ""));
  const sections: CvSection[] = [];
  const head: string[] = [];
  let current: CvSection | null = null;
  for (const raw of lines) {
    const line = raw.trim();
    const h = line ? headingKey(line) : null;
    if (h && !isBullet(line)) {
      current = { id: newId("sec"), key: h.key, heading: line.replace(/[:：]\s*$/, ""), body: "" };
      sections.push(current);
      continue;
    }
    if (current) current.body += (current.body ? "\n" : "") + raw;
    else head.push(raw);
  }
  const headClean = head.filter(l => l.trim());
  let name = "";
  const contactLines: string[] = [];
  const summaryLines: string[] = [];
  headClean.forEach((l, i) => {
    const t = l.trim();
    if (!name && i === 0 && wordsOf(t).length <= 5 && !contactRe.test(t) && !/\d/.test(t)) name = t;
    else if (contactRe.test(t) || (i < 4 && wordsOf(t).length <= 8)) contactLines.push(t);
    else summaryLines.push(t);
  });
  if (summaryLines.length && !sections.some(s => s.key === "summary")) sections.unshift({ id: newId("sec"), key: "summary", heading: defaultHeading("summary", lang), body: summaryLines.join("\n") });
  else if (summaryLines.length) sections[0].body = summaryLines.join("\n") + "\n" + sections[0].body;
  for (const s of sections) s.body = s.body.replace(/^\n+|\n+$/g, "");
  return { id: newId("cv"), title: title || name || (lang === "he" ? "קורות חיים" : "My CV"), templateId: "modern", density: "normal", name, contact: contactLines.join("\n"), sections, updatedAt: new Date().toISOString() };
}

export function serializeCv(doc: CvDocument): string {
  const parts: string[] = [];
  if (doc.name.trim()) parts.push(doc.name.trim());
  if (doc.contact.trim()) parts.push(doc.contact.trim());
  const head = parts.join("\n");
  const body = doc.sections.filter(s => s.body.trim() || s.heading.trim()).map(s => s.heading.trim() + "\n" + s.body.trim()).join("\n\n");
  return [head, body].filter(Boolean).join("\n\n");
}

export function bodyLines(doc: CvDocument, key?: SectionKey) {
  return doc.sections.filter(s => !key || s.key === key).flatMap(s => s.body.split("\n")).map(l => l.trim()).filter(Boolean);
}

/** Lines of the experience section that read as accomplishments (bullets, or long lines). */
export function experienceBullets(doc: CvDocument): string[] {
  const out: string[] = [];
  for (const s of doc.sections.filter(s => s.key === "experience" || s.key === "other")) {
    for (const raw of s.body.split("\n")) {
      const t = raw.trim();
      if (!t) continue;
      if (isBullet(t)) out.push(stripBullet(t));
      else if (wordsOf(t).length >= 9 && !/^\W*(?:\d{4}|jan|feb|mar|apr|may|jun|jul|aug|sep|oct|nov|dec)/i.test(t)) out.push(t);
    }
  }
  return out;
}

export function skillList(doc: CvDocument): string[] {
  const body = doc.sections.filter(s => s.key === "skills").map(s => s.body).join("\n");
  return body.split(/[\n,;|•·●▪]+/).map(s => stripBullet(s).replace(/^[^:]{1,30}:\s*/, "").trim()).flatMap(s => s.split(/\s*[,;]\s*/)).map(s => s.trim()).filter(s => s.length >= 2 && s.length <= 40);
}

export type DateSpan = { start: number; end: number };
export function dateSpans(text: string, nowYear = new Date().getFullYear()): DateSpan[] {
  const spans: DateSpan[] = [];
  const re = /\b((?:19|20)\d{2})\b\s*(?:[-–—]|to|עד|until)\s*\b((?:19|20)\d{2}|present|current|now|today|היום|כיום|הווה|היום)?/giu;
  let m: RegExpExecArray | null;
  while ((m = re.exec(text))) {
    const start = Number(m[1]);
    const endRaw = m[2];
    const end = endRaw && /^\d{4}$/.test(endRaw) ? Number(endRaw) : nowYear;
    if (end >= start && end - start < 50) spans.push({ start, end });
  }
  return spans;
}
export function yearsOfExperience(doc: CvDocument, nowYear = new Date().getFullYear()): number {
  const text = doc.sections.filter(s => s.key === "experience").map(s => s.body).join("\n");
  const spans = dateSpans(text, nowYear);
  if (!spans.length) return 0;
  const min = Math.min(...spans.map(s => s.start));
  const max = Math.max(...spans.map(s => s.end));
  return Math.max(0, max - min);
}
