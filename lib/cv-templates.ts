// Five ATS-friendly CV templates. Single column, real text, no images. Switching a template only changes presentation: content is never touched.
import { type CvDocument, type SectionKey, hasHebrew, isBullet, stripBullet } from "./cv-parse.ts";
import type { Bi } from "./cv-analysis.ts";

export type TemplateId = "executive" | "modern" | "classic" | "technology" | "minimal";
export type Density = "compact" | "normal" | "airy";
type Tpl = { id: TemplateId; name: Bi; desc: Bi; font: string; accent: string; head: "rule" | "bar" | "caps" | "mono" | "plain"; order: SectionKey[]; nameSize: number; center: boolean };
export const templates: Tpl[] = [
  { id: "executive", name: { en: "Executive", he: "מנהלים" }, desc: { en: "Serif, calm, summary first.", he: "סריף שקט, תקציר בראש." }, font: "Georgia, 'Times New Roman', serif", accent: "#1f2a44", head: "rule", order: ["summary", "experience", "education", "skills", "other"], nameSize: 24, center: true },
  { id: "modern", name: { en: "Modern", he: "מודרני" }, desc: { en: "Clean sans-serif with a turquoise accent.", he: "סנס־סריף נקי עם גוון טורקיז." }, font: "Arial, Helvetica, sans-serif", accent: "#0b8f86", head: "bar", order: ["summary", "experience", "skills", "education", "other"], nameSize: 26, center: false },
  { id: "classic", name: { en: "Classic ATS", he: "קלאסי ATS" }, desc: { en: "Plain black and white, maximum compatibility.", he: "שחור לבן פשוט, תאימות מקסימלית." }, font: "Arial, Helvetica, sans-serif", accent: "#000000", head: "caps", order: ["summary", "experience", "education", "skills", "other"], nameSize: 20, center: false },
  { id: "technology", name: { en: "Technology", he: "טכנולוגיה" }, desc: { en: "Skills up front, compact.", he: "כישורים בהתחלה, קומפקטי." }, font: "'Segoe UI', Arial, sans-serif", accent: "#0e7490", head: "mono", order: ["summary", "skills", "experience", "education", "other"], nameSize: 22, center: false },
  { id: "minimal", name: { en: "Minimal", he: "מינימלי" }, desc: { en: "Light and spacious.", he: "קליל ומרווח." }, font: "'Helvetica Neue', Arial, sans-serif", accent: "#4b5563", head: "plain", order: ["summary", "experience", "education", "skills", "other"], nameSize: 22, center: false },
];
export const templateById = (id: string) => templates.find(t => t.id === id) || templates[1];
const esc = (s: string) => s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");
const dens = { compact: { size: 9.5, lh: 1.32, gap: 7 }, normal: { size: 10.5, lh: 1.42, gap: 11 }, airy: { size: 11, lh: 1.55, gap: 16 } };

export function docIsRtl(doc: CvDocument) {
  const t = [doc.name, doc.contact, ...doc.sections.map(s => s.body)].join(" ");
  const he = (t.match(/[\u0590-\u05FF]/g) || []).length; const en = (t.match(/[A-Za-z]/g) || []).length;
  return he > en;
}
const sorted = (doc: CvDocument, tpl: Tpl) => { const out: typeof doc.sections = []; for (const k of tpl.order) out.push(...doc.sections.filter(s => s.key === k)); return out; };

export function estimatePages(doc: CvDocument, density: Density) {
  const per = { compact: 64, normal: 54, airy: 45 }[density];
  const lines = sorted(doc, templates[0]).reduce((n, s) => n + 2 + s.body.split("\n").reduce((m, l) => m + Math.max(1, Math.ceil(l.length / 92)), 0), 0) + 4 + doc.contact.split("\n").length;
  return Math.max(1, Math.round((lines / per) * 10) / 10);
}

/** Self-contained HTML (own CSS). Used for the live preview iframe and for printing to PDF. */
export function renderCvHtml(doc: CvDocument, templateId: string, density: Density = "normal"): string {
  const tpl = templateById(templateId); const d = dens[density]; const rtl = docIsRtl(doc);
  const headCss = { rule: `border-bottom:1.5px solid ${tpl.accent};padding-bottom:3px;letter-spacing:.06em;text-transform:uppercase;`, bar: `border-${rtl ? "right" : "left"}:4px solid ${tpl.accent};padding-${rtl ? "right" : "left"}:8px;`, caps: `border-bottom:1px solid #000;text-transform:uppercase;`, mono: `font-family:'Courier New',monospace;text-transform:lowercase;border-bottom:1px dashed ${tpl.accent};`, plain: `font-weight:500;letter-spacing:.12em;text-transform:uppercase;font-size:${d.size - 1.5}pt;` }[tpl.head];
  const css = `*{box-sizing:border-box}html,body{margin:0;background:#fff}body{font-family:${tpl.font};font-size:${d.size}pt;line-height:${d.lh};color:#111827;padding:18mm 16mm}.cv h1{font-size:${tpl.nameSize}pt;margin:0 0 4px;color:${tpl.accent};font-weight:${tpl.id === "minimal" ? 300 : 700};text-align:${tpl.center ? "center" : "start"}}.contact{color:#374151;font-size:${d.size - 1}pt;margin-bottom:${d.gap}px;text-align:${tpl.center ? "center" : "start"}}.contact div{display:inline}.contact div+div::before{content:"  |  "}h2{font-size:${d.size + 1}pt;margin:${d.gap + 4}px 0 ${d.gap / 2}px;color:${tpl.accent};${headCss}}p{margin:0 0 ${d.gap / 3}px}p.role{font-weight:700;margin-top:${d.gap / 2}px}ul{margin:0 0 ${d.gap / 2}px;padding-${rtl ? "right" : "left"}:18px}li{margin:0 0 2px}@page{size:A4;margin:0}@media print{body{padding:16mm 15mm}}`;
  const dateRe = /(?:19|20)\d{2}\s*[-–—]/;
  const body = sorted(doc, tpl).map(s => {
    const out: string[] = []; let list: string[] = [];
    const flush = () => { if (list.length) { out.push(`<ul>${list.join("")}</ul>`); list = []; } };
    s.body.split("\n").forEach(raw => {
      const t = raw.trim(); if (!t) { flush(); return; }
      if (isBullet(t)) list.push(`<li dir="auto">${esc(stripBullet(t))}</li>`);
      else { flush(); out.push(`<p dir="auto"${s.key === "experience" && (dateRe.test(t) || t.split(/\s+/).length <= 9) ? ` class="role"` : ""}>${esc(t)}</p>`); }
    });
    flush();
    return `<section><h2 dir="auto">${esc(s.heading)}</h2>${out.join("")}</section>`;
  }).join("");
  const contact = doc.contact.split("\n").map(l => l.trim()).filter(Boolean).map(l => `<div dir="auto">${esc(l)}</div>`).join("");
  return `<!doctype html><html lang="${rtl ? "he" : "en"}" dir="${rtl ? "rtl" : "ltr"}"><head><meta charset="utf-8"><title>${esc(doc.title)}</title><style>${css}</style></head><body><div class="cv">${doc.name ? `<h1 dir="auto">${esc(doc.name)}</h1>` : ""}<div class="contact">${contact}</div>${body}</div></body></html>`;
}
export { hasHebrew };
