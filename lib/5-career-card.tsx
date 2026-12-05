// Career card: rule-based generation (no paid or external AI), editable afterwards.
// A shared card travels inside the link hash, so nothing is stored on a server.

export type CardLang = "he" | "en";
export type CardTheme = "trading" | "poster";
export type CareerCardData = {
  name: string;
  roles: string[];
  about: string;
  skills: string[];
  nickname: string;
  nicknameIndex: number;
  city: string;
  photo: string;
  theme: CardTheme;
  cvUrl: string;
  cvShared: boolean;
  lang: CardLang;
};
export type CardInput = { name: string; roles: string; about: string; city: string; photo: string; lang: CardLang };

type Archetype = { he: string; en: string; words: string[] };

const ARCHETYPES: Archetype[] = [
  { he: "מכונת הפתרונות", en: "The Solution Machine", words: ["פתרון", "בעיות", "problem", "solve", "debug", "engineer", "מהנדס", "פיתוח", "develop"] },
  { he: "סופת הנתונים", en: "The Data Storm", words: ["נתונים", "data", "sql", "analy", "ניתוח", "bi", "דאטה", "מחקר", "research"] },
  { he: "הלב של הצוות", en: "The Heart of the Team", words: ["צוות", "team", "אנשים", "people", "hr", "גיוס", "recruit", "תמיכה", "support", "שירות", "service"] },
  { he: "הגשר בין אנשים לתוצאות", en: "The Bridge to Results", words: ["ניהול", "manager", "lead", "מוביל", "project", "פרויקט", "product", "מוצר", "תפעול", "operations"] },
  { he: "הכוכב שמוכר הכול", en: "The Natural Closer", words: ["מכירות", "sales", "לקוחות", "customer", "עסקי", "business", "שיווק", "marketing", "growth"] },
  { he: "הרעיון שלא עוצר", en: "The Idea Engine", words: ["יצירתי", "creative", "design", "עיצוב", "תוכן", "content", "ux", "brand", "מותג", "כתיבה"] },
  { he: "הלוחם שלא מוותר", en: "The One Who Never Quits", words: [] },
  { he: "המוח מאחורי המספרים", en: "The Mind Behind the Numbers", words: ["כספים", "finance", "חשבונאות", "accounting", "תקציב", "budget", "כלכלה", "controller"] },
];

const FILLER_SKILLS: { words: string[]; he: string[]; en: string[] }[] = [
  { words: ["data", "נתונים", "analy", "ניתוח", "sql", "bi"], he: ["חשיבה אנליטית", "עבודה עם נתונים", "קבלת החלטות"], en: ["Analytical thinking", "Working with data", "Decision making"] },
  { words: ["manager", "ניהול", "lead", "מוביל", "project", "פרויקט"], he: ["הובלת צוותים", "ניהול פרויקטים", "תיעדוף"], en: ["Leading teams", "Project management", "Prioritising"] },
  { words: ["sales", "מכירות", "לקוחות", "customer", "שירות", "support"], he: ["שירות לקוחות", "תקשורת בין-אישית", "סגירת עסקאות"], en: ["Customer care", "Communication", "Closing deals"] },
  { words: ["design", "עיצוב", "ux", "creative", "יצירתי", "תוכן", "content"], he: ["יצירתיות", "תשומת לב לפרטים", "סיפור ויזואלי"], en: ["Creativity", "Eye for detail", "Visual storytelling"] },
  { words: ["engineer", "מהנדס", "פיתוח", "develop", "software", "תוכנה"], he: ["פתרון בעיות", "למידה מהירה", "עבודת צוות"], en: ["Problem solving", "Fast learner", "Teamwork"] },
];
const GENERIC_SKILLS = { he: ["למידה מהירה", "עבודת צוות", "אחריות ויוזמה", "תקשורת טובה"], en: ["Fast learner", "Teamwork", "Ownership", "Clear communication"] };

const clean = (value: string, max: number) => value.replace(/[\u0000-\u001f<>]/g, " ").replace(/\s+/g, " ").trim().slice(0, max);

export function splitList(value: string, maxItems: number, maxLen = 40): string[] {
  const seen = new Set<string>();
  const out: string[] = [];
  for (const part of value.split(/[,\n;·•|]+/)) {
    const item = clean(part, maxLen);
    const key = item.toLowerCase();
    if (item && !seen.has(key)) { seen.add(key); out.push(item); }
    if (out.length >= maxItems) break;
  }
  return out;
}

function pickArchetype(text: string, skip: number): number {
  const lower = text.toLowerCase();
  const scored = ARCHETYPES.map((a, index) => ({ index, score: a.words.reduce((n, w) => n + (lower.includes(w) ? 1 : 0), 0) }));
  scored.sort((a, b) => b.score - a.score || a.index - b.index);
  const base = scored[0].score > 0 ? scored[0].index : ARCHETYPES.length - 2; // default: the one who never quits
  return (base + skip) % ARCHETYPES.length;
}

export function nicknameFor(index: number, lang: CardLang): string {
  const a = ARCHETYPES[((index % ARCHETYPES.length) + ARCHETYPES.length) % ARCHETYPES.length];
  return lang === "he" ? a.he : a.en;
}

function extractSkills(about: string, roles: string[], lang: CardLang): string[] {
  const phrases = about
    .split(/[.,;\n!?]+/)
    .map(p => clean(p.replace(/^(אני|יש לי|ניסיון ב|מומחה ב|מומחית ב|i am|i have|experience in|i'm)\s+/i, ""), 32))
    .filter(p => p.length >= 3 && p.split(" ").length <= 5);
  const skills = [...new Set(phrases)].slice(0, 4);
  const context = `${roles.join(" ")} ${about}`.toLowerCase();
  const filler = FILLER_SKILLS.find(f => f.words.some(w => context.includes(w)));
  for (const s of [...(filler ? filler[lang] : []), ...GENERIC_SKILLS[lang]]) {
    if (skills.length >= 4) break;
    if (!skills.some(x => x.toLowerCase() === s.toLowerCase())) skills.push(s);
  }
  return skills.slice(0, 5);
}

export function generateCard(input: CardInput): CareerCardData {
  const roles = splitList(input.roles, 3, 48);
  const about = clean(input.about, 400);
  const lang = input.lang;
  const nicknameIndex = pickArchetype(`${roles.join(" ")} ${about}`, 0);
  const skills = extractSkills(about, roles, lang);
  const first = roles[0] || (lang === "he" ? "תפקיד חדש" : "a new role");
  const city = clean(input.city, 40);
  const summary = about
    ? about.length > 220 ? `${about.slice(0, 217).trim()}...` : about
    : lang === "he"
      ? `מחפש/ת תפקיד של ${first}${skills.length ? `, עם כוחות ב${skills.slice(0, 2).join(" וב")}` : ""}.`
      : `Looking for a ${first} role, strong in ${skills.slice(0, 2).join(" and ")}.`;
  return {
    name: clean(input.name, 40), roles, about: summary, skills, nickname: nicknameFor(nicknameIndex, lang), nicknameIndex, city,
    photo: input.photo.startsWith("data:image/jpeg;base64,") && input.photo.length < 24000 ? input.photo : "",
    theme: "trading", cvUrl: "", cvShared: false, lang,
  };
}

export function safeHttpUrl(value: string): string {
  const trimmed = value.trim();
  if (!trimmed) return "";
  try {
    const url = new URL(/^https?:\/\//i.test(trimmed) ? trimmed : `https://${trimmed}`);
    return url.protocol === "https:" || url.protocol === "http:" ? url.toString().slice(0, 300) : "";
  } catch { return ""; }
}

export function cardNumber(name: string): string {
  let h = 7;
  for (const ch of name || "carvio") h = (h * 31 + ch.charCodeAt(0)) % 97;
  return String(h + 1).padStart(2, "0");
}

function toBase64Url(text: string): string {
  const bytes = new TextEncoder().encode(text);
  let bin = "";
  bytes.forEach(b => { bin += String.fromCharCode(b); });
  return btoa(bin).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
}
function fromBase64Url(text: string): string {
  const padded = text.replace(/-/g, "+").replace(/_/g, "/") + "===".slice((text.length + 3) % 4);
  const bin = atob(padded);
  return new TextDecoder().decode(Uint8Array.from(bin, c => c.charCodeAt(0)));
}

// The shared payload never includes the CV link unless the owner switched it on.
export function encodeCard(card: CareerCardData): string {
  const cv = card.cvShared ? safeHttpUrl(card.cvUrl) : "";
  return toBase64Url(JSON.stringify({ v: 1, n: card.name, r: card.roles, a: card.about, s: card.skills, k: card.nickname, c: card.city, p: card.photo, t: card.theme, u: cv, l: card.lang }));
}

export function decodeCard(payload: string): CareerCardData | null {
  try {
    const d = JSON.parse(fromBase64Url(payload.slice(0, 40000)));
    if (!d || d.v !== 1) return null;
    const list = (x: unknown, n: number) => Array.isArray(x) ? x.filter((i): i is string => typeof i === "string").map(i => clean(i, 48)).slice(0, n) : [];
    const lang: CardLang = d.l === "en" ? "en" : "he";
    const photo = typeof d.p === "string" && d.p.startsWith("data:image/jpeg;base64,") && d.p.length < 24000 && /^[A-Za-z0-9+/=,:;a-z-]+$/.test(d.p) ? d.p : "";
    const cv = typeof d.u === "string" ? safeHttpUrl(d.u) : "";
    return {
      name: clean(String(d.n ?? ""), 40), roles: list(d.r, 3), about: clean(String(d.a ?? ""), 400), skills: list(d.s, 5),
      nickname: clean(String(d.k ?? ""), 48), nicknameIndex: 0, city: clean(String(d.c ?? ""), 40), photo,
      theme: d.t === "poster" ? "poster" : "trading", cvUrl: cv, cvShared: !!cv, lang,
    };
  } catch { return null; }
}

export function shareLinks(url: string, card: CareerCardData) {
  const he = card.lang === "he";
  const text = he
    ? `${card.nickname}${card.roles[0] ? ` | ${card.roles[0]}` : ""}. הכרטיס הקריירה שלי ב-CARVIO:`
    : `${card.nickname}${card.roles[0] ? ` | ${card.roles[0]}` : ""}. My career card on CARVIO:`;
  return {
    linkedin: `https://www.linkedin.com/sharing/share-offsite/?url=${encodeURIComponent(url)}`,
    whatsapp: `https://wa.me/?text=${encodeURIComponent(`${text} ${url}`)}`,
    email: `mailto:?subject=${encodeURIComponent(he ? "הכרטיס הקריירה שלי" : "My career card")}&body=${encodeURIComponent(`${text}\n${url}`)}`,
    text,
  };
}
