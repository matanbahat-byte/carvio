/**
 * Role intent for the CARVIO job index.
 *
 * The index stores employer titles verbatim: "Senior Backend Engineer", "מנהל/ת מכירות",
 * "People Partner". People search with whatever name they use for the job, in Hebrew or
 * English, often with a typo. Matching titles as literal phrases made the engine miss
 * most of the pool: "Software Engineer" matched 275 titles while "Software Developer"
 * matched 16 for the same work, "מהנדס חשמל" matched nothing although "Electrical
 * Engineer" had jobs, and "QA Engineer" pulled in 1,524 unrelated titles through a
 * single shared word.
 *
 * This module resolves a query to a role concept, then decides whether a title is that
 * role (direct), an adjacent role (related, with a reason), or nothing. It keeps intent:
 * Product Manager is not a Project Manager, HRBP is not a Recruiter, Hardware is not
 * Software, and a Junior search does not present Senior jobs as the same job.
 *
 * Pure functions, no network, no paid service, no AI call.
 */

import { GENERIC_CONCEPTS, ROLE_CONCEPTS } from "./role-concept-catalogue.ts";

export type SeniorityLevel = "student" | "intern" | "junior" | "senior" | "lead" | "director" | "vp";

export type RoleConcept = {
  id: string;
  family: string;
  /** Every group must be satisfied by at least one entry; an entry may be a single token or a phrase. */
  core: string[][];
  /** Whole-title equivalents that are direct even when the core groups would not match. */
  phrases?: string[];
  /** Concepts that are adjacent: shown as related, never as direct. */
  related?: string[];
  /** Tokens that disqualify a direct match (a different job that shares a word). */
  veto?: string[];
  /** When set, only titles at one of these levels can be a direct match. */
  levels?: SeniorityLevel[];
  /** Tier for a title that shares this concept's words but carries a disqualifying one. */
  vetoRelatedTier?: 1 | 2;
};

/* ------------------------------------------------------------------ *
 * Normalisation
 * ------------------------------------------------------------------ */

const HEBREW_MARKS = /[\u0591-\u05C7]/g;
const SEPARATORS = /[.,;:!?()[\]{}"“”'’`״׳|\\/\u05BE\u2013\u2014–—•·]+/g;

/** Hebrew gender and plural forms of the same job: מנהל/ת, מנהל.ת, מנהל\ת all read as מנהל. */
function cleanHebrewGenderForms(text: string) {
  return text
    .replace(/([א-ת])[/\\.](?:ת|ית)(?=\s|$)/g, "$1")
    .replace(/\s(?:ת|ית)(?=\s|$)/g, " ");
}

export function normalizeRoleText(value: string) {
  return cleanHebrewGenderForms(
    value
      .normalize("NFKC")
      .toLowerCase()
      .replace(HEBREW_MARKS, "")
      .replace(/[\u2019']/g, "")
  )
    .replace(SEPARATORS, " ")
    .replace(/\s+/g, " ")
    .trim();
}

/** Word-level Hebrew to English, so a Hebrew query and an English title meet. */
const HEBREW_WORDS: Record<string, string[]> = {
  מהנדס: ["engineer"], מהנדסת: ["engineer"], הנדסה: ["engineering"], הנדסת: ["engineering"],
  מפתח: ["developer"], מפתחת: ["developer"], מתכנת: ["developer"], מתכנתת: ["developer"],
  תוכנה: ["software"], תוכנת: ["software"], חומרה: ["hardware"], מערכות: ["systems"], מערכת: ["system"],
  חשמל: ["electrical"], חשמלי: ["electrical"], חשמלית: ["electrical"], אלקטרוניקה: ["electronics"], אלקטרוני: ["electronic"],
  מכונות: ["mechanical"], מכונה: ["machine"], מכני: ["mechanical"], מכנית: ["mechanical"],
  מנהל: ["manager"], מנהלת: ["manager"], ניהול: ["management"], מנהלים: ["managers"],
  מוצר: ["product"], מוצרים: ["products"], פרויקט: ["project"], פרויקטים: ["project"], פרויקטלית: ["project"],
  תוכנית: ["program"], תוכניות: ["program"], נתונים: ["data"], נתון: ["data"],
  אנליסט: ["analyst"], אנליסטית: ["analyst"], אנליזה: ["analytics"], ניתוח: ["analytics"],
  מנתח: ["analyst"], מנתחת: ["analyst"], ביקושים: ["demand"], מתכנן: ["planner"], מתכננת: ["planner"], תכנון: ["planning"],
  מדען: ["scientist"], מדענית: ["scientist"], מחקר: ["research"], חוקר: ["researcher"], חוקרת: ["researcher"],
  מכירות: ["sales"], מכירה: ["sales"], שיווק: ["marketing"], שיווקי: ["marketing"],
  רכש: ["procurement"], רכשית: ["procurement"], קניות: ["purchasing"], אספקה: ["supply"], שרשרת: ["chain"],
  לוגיסטיקה: ["logistics"], לוגיסטי: ["logistics"], מחסן: ["warehouse"], מלאי: ["inventory"],
  תפעול: ["operations"], תפעולי: ["operations"], מבצעים: ["operations"],
  חשבונות: ["bookkeeping", "accounting"], חשבונאי: ["accountant"], חשבונאית: ["accountant"], הנהלת: ["accounting"],
  גיוס: ["recruiting"], מגייס: ["recruiter"], מגייסת: ["recruiter"], גיוסית: ["recruiting"],
  משאבי: ["human"], אנוש: ["resources"], אנשים: ["people"], כוח: ["workforce"],
  לקוחות: ["customer"], לקוח: ["customer"], שירות: ["service"], תמיכה: ["support"], נציג: ["representative"], נציגת: ["representative"],
  סטודנט: ["student"], סטודנטית: ["student"], סטודנטים: ["student"], סטודנטיות: ["student"], מתמחה: ["intern"], מתמחית: ["intern"], התמחות: ["internship"],
  בכיר: ["senior"], בכירה: ["senior"], זוטר: ["junior"], זוטרה: ["junior"], מוביל: ["lead"], מובילה: ["lead"],
  צוות: ["team"], ראש: ["head"], דירקטור: ["director"], דירקטורית: ["director"], סמנכ: ["vp"], סמנכל: ["vp"],
  מעצב: ["designer"], מעצבת: ["designer"], עיצוב: ["design"], גרפי: ["graphic"], גרפית: ["graphic"],
  טכנאי: ["technician"], טכנאית: ["technician"], מזכיר: ["secretary"], מזכירה: ["secretary"],
  רכז: ["coordinator"], רכזת: ["coordinator"], אדמיניסטרטיבי: ["administrative"], משרד: ["office"],
  יועץ: ["advisor"], יועצת: ["advisor"], משפטי: ["legal"], משפטית: ["legal"], דין: ["law"], עורך: ["attorney"], עורכת: ["attorney"],
  רואה: ["accountant"], בודק: ["tester"], בודקת: ["tester"], בדיקות: ["testing"], בדיקה: ["testing"], איכות: ["quality"],
  אבטחה: ["security"], סייבר: ["cyber"], מידע: ["information"], רשת: ["network"], רשתות: ["networks"],
  פיננסים: ["finance"], פיננסי: ["finance"], כספים: ["finance"], תקציב: ["budget"],
  משפט: ["legal"], רגולציה: ["regulatory"], ציות: ["compliance"], רפואי: ["medical"], רפואה: ["medical"],
  מכירותית: ["sales"], שירותית: ["service"], ייצור: ["production"], ייצורית: ["production"], מפעל: ["plant"],
  בנייה: ["construction"], חשמלאי: ["electrician"], נהג: ["driver"], מלצר: ["waiter"], מלצרית: ["waitress"],
  מורה: ["teacher"], הוראה: ["teaching"], אחות: ["nurse"], סיעוד: ["nursing"], רוקח: ["pharmacist"],
  נהגת: ["driver"], נסיעות: ["travel"], מחסנאי: ["warehouse"], מחסנאית: ["warehouse"],
};

/** Hebrew attaches ה/ו/ב/ל/מ/ש/כ to the front of a word: "הסיעוד" is "סיעוד". */
function hebrewWithPrefix(token: string): string[] | undefined {
  if (token.length < 4 || !/^[הבלמשכו]/.test(token)) return undefined;
  return HEBREW_WORDS[token.slice(1)];
}

const LEVEL_TOKENS: Record<string, SeniorityLevel> = {
  student: "student", students: "student", סטודנט: "student", סטודנטית: "student", סטודנטים: "student", סטודנטיות: "student", "סטודנט/ית": "student",
  intern: "intern", internship: "intern", מתמחה: "intern", מתמחית: "intern",
  junior: "junior", jr: "junior", graduate: "junior", entry: "junior", זוטר: "junior", זוטרה: "junior",
  senior: "senior", sr: "senior", בכיר: "senior", בכירה: "senior",
  lead: "lead", leader: "lead", "team-lead": "lead", principal: "lead", staff: "lead", מוביל: "lead", מובילה: "lead",
  director: "director", דירקטור: "director", דירקטורית: "director", head: "director",
  vp: "vp", "vice": "vp", president: "vp", סמנכ: "vp", סמנכל: "vp",
};

/** Tokens that carry a level but are also part of real titles; they stay in the text. */
const LEVEL_KEEP = new Set(["head", "vice", "president", "lead"]);

export function tokenizeRole(value: string) {
  const normalized = normalizeRoleText(value);
  if (!normalized) return [] as string[];
  const tokens: string[] = [];
  for (const token of normalized.split(" ")) {
    // "מנהל/ת" leaves a bare ת behind when the slash is normalised away.
    if (token === "ת" || token === "ית" || token === "ה") continue;
    const mapped = HEBREW_WORDS[token] ?? hebrewWithPrefix(token);
    if (mapped) tokens.push(...mapped);
    else tokens.push(token);
  }
  return tokens;
}

export function seniorityOf(tokens: readonly string[]): SeniorityLevel | null {
  let level: SeniorityLevel | null = null;
  for (const token of tokens) {
    const found = LEVEL_TOKENS[token];
    if (!found) continue;
    if (found === "vp") return "vp";
    // A "vp" token already returned above, so level can never be "vp" here.
    if (found === "director") level = "director";
    else if (found === "lead" && !level) level = "lead";
    else if (found === "senior" && !level) level = "senior";
    else if (found === "junior" && !level) level = "junior";
    else if ((found === "student" || found === "intern") && !level) level = found;
  }
  return level;
}

/* ------------------------------------------------------------------ *
 * Token comparison: plurals, Hebrew plurals, one-letter typos
 * ------------------------------------------------------------------ */

export function stemToken(token: string) {
  if (token.length > 4 && /(ים|ות)$/.test(token)) return token.slice(0, -2);
  if (token.length > 5 && /ies$/.test(token)) return token.slice(0, -3) + "y";
  if (token.length > 5 && /(ches|shes|xes)$/.test(token)) return token.slice(0, -2);
  if (token.length > 4 && /[^s]s$/.test(token)) return token.slice(0, -1);
  return token;
}

function editDistanceAtMostOne(a: string, b: string) {
  if (a === b) return true;
  if (Math.abs(a.length - b.length) > 1) return false;
  let i = 0, j = 0, edits = 0;
  while (i < a.length && j < b.length) {
    if (a[i] === b[j]) { i++; j++; continue; }
    if (++edits > 1) return false;
    if (a.length > b.length) i++;
    else if (b.length > a.length) j++;
    else { i++; j++; }
  }
  return edits + (a.length - i) + (b.length - j) <= 1;
}

const isLatin = (token: string) => /^[a-z]+$/.test(token);
const isHebrew = (token: string) => /^[\u05D0-\u05EA]+$/.test(token);

/** Equality after stemming, with a single-character typo tolerated for longer words. */
export function tokenMatches(titleToken: string, wanted: string) {
  if (titleToken === wanted) return true;
  const a = stemToken(titleToken), b = stemToken(wanted);
  if (a === b) return true;
  if (a.length < 4 || b.length < 4) return false;
  if (a[0] !== b[0]) return false;
  if ((isLatin(a) && isLatin(b)) || (isHebrew(a) && isHebrew(b))) return editDistanceAtMostOne(a, b);
  return false;
}

type CompiledEntry = { kind: "token"; stem: string; raw: string } | { kind: "phrase"; tokens: string[] };
type CompiledConcept = { groups: CompiledEntry[][]; phrases: string[][]; veto: CompiledEntry[]; source: RoleConcept };
const compiledCache = new WeakMap<RoleConcept, CompiledConcept>();

const compile = (entry: string): CompiledEntry => entry.includes(" ")
  ? { kind: "phrase", tokens: tokenizeRole(entry) }
  : { kind: "token", stem: stemToken(normalizeRoleText(entry)), raw: normalizeRoleText(entry) };

function compiled(concept: RoleConcept): CompiledConcept {
  let value = compiledCache.get(concept);
  if (!value) {
    value = {
      groups: concept.core.map(group => group.map(compile)),
      phrases: (concept.phrases ?? []).map(phrase => tokenizeRole(phrase)),
      veto: (concept.veto ?? []).map(compile),
      source: concept,
    };
    compiledCache.set(concept, value);
  }
  return value;
}

/** A title prepared once: its tokens and a stem set, so matching is a set lookup. */
export type TitleView = { tokens: string[]; stems: Set<string> };

const viewCache = new WeakMap<object, TitleView>();

export function titleView(title: string, key?: object): TitleView {
  if (key) {
    const cached = viewCache.get(key);
    if (cached) return cached;
  }
  const tokens = tokenizeRole(title);
  const view = { tokens, stems: new Set(tokens.map(stemToken)) };
  if (key) viewCache.set(key, view);
  return view;
}

function tokensContainPhrase(tokens: readonly string[], phrase: readonly string[]) {
  if (!phrase.length || phrase.length > tokens.length) return false;
  for (let start = 0; start + phrase.length <= tokens.length; start++) {
    let all = true;
    for (let offset = 0; offset < phrase.length; offset++) {
      if (!tokenMatches(tokens[start + offset], phrase[offset])) { all = false; break; }
    }
    if (all) return true;
  }
  return false;
}

/**
 * Typos are tolerated on the query side only: people mistype searches, employers do not
 * mistype their own job titles. Keeping the title side exact is also what keeps a search
 * at a few milliseconds over the whole pool.
 */
function entryMatches(view: TitleView, entry: CompiledEntry, fuzzy = false) {
  if (entry.kind === "phrase") return tokensContainPhrase(view.tokens, entry.tokens);
  if (view.stems.has(entry.stem)) return true;
  if (!fuzzy || entry.raw.length < 4) return false;
  return view.tokens.some(token => token.length >= 4 && token[0] === entry.raw[0] && tokenMatches(token, entry.raw));
}

function conceptMatchesView(concept: RoleConcept, view: TitleView, options: { ignoreVeto?: boolean; fuzzy?: boolean } = {}) {
  const form = compiled(concept);
  if (!form.groups.every(group => group.some(entry => entryMatches(view, entry, options.fuzzy)))) return false;
  if (!options.ignoreVeto && form.veto.some(entry => entryMatches(view, entry, options.fuzzy))) return false;
  return true;
}

function conceptMatches(concept: RoleConcept, view: TitleView) {
  return conceptMatchesView(concept, view);
}

/**
 * Decide what one title is for one resolved query.
 * strength: 3 exact title, 2 same concept, 1 related concept.
 */
const CONCEPTS_BY_ID = new Map([...ROLE_CONCEPTS, ...GENERIC_CONCEPTS].map(concept => [concept.id, concept]));

/**
 * The tokens a matching title must contain at least one of (the first core group). The job
 * index uses them to visit only the titles that can possibly match, instead of the whole pool.
 */
export function anchorStems(intent: RoleIntent): string[] {
  const stems = new Set<string>();
  const addConcept = (concept: RoleConcept) => {
    for (const entry of compiled(concept).groups[0] ?? []) {
      if (entry.kind === "token") stems.add(entry.stem);
      else for (const token of entry.tokens) stems.add(stemToken(token));
    }
  };
  for (const concept of intent.concepts) {
    addConcept(concept);
    // Related roles are shown too, so their anchor words must also pull candidates in.
    for (const relatedId of concept.related ?? []) {
      const adjacent = CONCEPTS_BY_ID.get(relatedId);
      if (adjacent) addConcept(adjacent);
    }
  }
  return [...stems];
}

export type RoleIntent = {
  query: string;
  tokens: string[];
  level: SeniorityLevel | null;
  concepts: RoleConcept[];
  /** False when no concept covers the query; the index then keeps its literal matching. */
  covered: boolean;
};

const intentCache = new Map<string, RoleIntent>();

function conceptAppliesToQuery(concept: RoleConcept, query: string, tokens: readonly string[], level: SeniorityLevel | null) {
  if (concept.levels && (!level || !concept.levels.includes(level))) return false;
  if (concept.phrases?.some(phrase => normalizeRoleText(phrase) === normalizeRoleText(query))) return true;
  return conceptMatchesView(concept, { tokens: [...tokens], stems: new Set(tokens.map(stemToken)) }, { fuzzy: true });
}

/**
 * Generic heads carry no information on their own: every software title says developer or
 * engineer, and requiring that word would only re-state the concept. The words that do
 * distinguish one job from another are the rest: backend, frontend, payroll, security.
 */
const GENERIC_HEADS = new Set([
  "developer", "engineer", "programmer", "manager", "analyst", "specialist", "consultant",
  "coordinator", "administrator", "architect", "designer", "officer", "assistant", "technician",
]);

/**
 * The words a title has to carry for a multi-word query. A person who types "Backend Developer"
 * means both words: the concept behind it answers with the whole software family, while only some
 * of those titles are actually backend. Level words (senior, junior, student) are a preference
 * rather than part of the role, and a generic head is carried by every title in the family.
 */
export function intentRequiredTokens(intent: RoleIntent): string[] {
  return intent.tokens
    .filter(token => LEVEL_TOKENS[token] === undefined)
    .map(stemToken)
    .filter(token => token.length > 2 && !GENERIC_HEADS.has(token));
}

export function resolveRoleIntent(query: string): RoleIntent {
  const cached = intentCache.get(query);
  if (cached) return cached;
  const tokens = tokenizeRole(query);
  const level = seniorityOf(tokens);
  const withoutLevel = tokens.filter(token => !LEVEL_TOKENS[token] || LEVEL_KEEP.has(token));
  const specific = tokens.length ? ROLE_CONCEPTS.filter(concept => conceptAppliesToQuery(concept, query, concept.levels ? tokens : withoutLevel, level)) : [];
  const bareQuery = withoutLevel.length === 1;
  const concepts = specific.length ? specific : bareQuery ? GENERIC_CONCEPTS.filter(concept => conceptAppliesToQuery(concept, query, withoutLevel, level)) : [];
  const intent: RoleIntent = { query, tokens, level, concepts, covered: concepts.length > 0 };
  if (intentCache.size < 2000) intentCache.set(query, intent);
  return intent;
}

/**
 * Business-function words that change the job when they sit in front of a generic role:
 * "Billing Operations Manager" is not an Operations Manager, "Product Marketing Manager"
 * is not a Marketing Manager. The list is deliberately short: a word that is part of the
 * role's own vocabulary (growth for marketing, supply for supply chain) is not here.
 */
const DOMAIN_PREFIXES = new Set([
  "billing", "product", "demand", "venue", "revenue", "partner", "growth",
  "material", "retention",
]);

/**
 * The qualifier the title adds, when the query itself is the bare role and the title puts a
 * business-function word in front of it. Returns null when the query already carries a
 * qualifier of its own ("Product Marketing Manager"), so a specific search keeps its matches.
 */
function domainPrefix(intent: RoleIntent, titleTokens: readonly string[], concept: RoleConcept): string | null {
  // An abbreviation carries no words of its own: "HRBP" is "HR Business Partner".
  if (intent.tokens.length === 1 && intent.query.trim().length <= 5) return null;
  const core = new Set<string>();
  for (const group of concept.core) {
    for (const entry of group) {
      const normalized = normalizeRoleText(entry);
      if (normalized && !normalized.includes(" ")) core.add(stemToken(normalized));
    }
  }
  // The query must be the bare role, with no qualifier of its own.
  const bareQuery = intent.tokens.every(token => core.has(stemToken(token)) || LEVEL_TOKENS[token]);
  if (!bareQuery) return null;
  // Only a word in front of the role head qualifies the job: "Product Marketing Manager"
  // is not a Marketing Manager, but "Product Manager, Growth" is still a Product Manager.
  const head = intent.tokens[intent.tokens.length - 1];
  const headAt = titleTokens.findIndex(token => tokenMatches(token, head));
  if (headAt < 0) return null;
  const asked = new Set(intent.tokens.map(stemToken));
  for (const token of titleTokens.slice(0, headAt)) {
    if (token.length < 4) continue;
    if (LEVEL_TOKENS[token]) continue;
    const stem = stemToken(token);
    if (asked.has(stem) || core.has(stem)) continue;
    if (DOMAIN_PREFIXES.has(stem)) return token;
  }
  return null;
}

export type TitleMatch = { direct: boolean; related: boolean; reason: string | null; strength: number; vetoTier?: 1 | 2 };

const NO_MATCH: TitleMatch = { direct: false, related: false, reason: null, strength: 0 };

/** Level compatibility: a junior search does not present senior work as the same job, and vice versa. */
export function levelsCompatible(wanted: SeniorityLevel | null, title: SeniorityLevel | null) {
  if (!wanted) return true;
  const low = (level: SeniorityLevel | null) => level === "student" || level === "intern" || level === "junior";
  const high = (level: SeniorityLevel | null) => level === "senior" || level === "lead" || level === "director" || level === "vp";
  if (low(wanted) && high(title)) return false;
  if (high(wanted) && low(title)) return false;
  if (wanted === "director" || wanted === "vp") return title === "director" || title === "vp" || title === "senior" || title === null;
  // A student or internship search is looking for those positions specifically.
  if (wanted === "student" || wanted === "intern") return title === "student" || title === "intern";
  return true;
}

/**
 * Decide what one title is for one resolved query.
 * strength: 3 the title contains the query phrase, 2 same concept, 1 related.
 */
export function matchTitleToIntent(intent: RoleIntent, title: string, view?: TitleView, options: { strict?: boolean } = {}): TitleMatch {
  const prepared = view ?? titleView(title);
  const tokens = prepared.tokens;
  if (!tokens.length || !intent.covered) return NO_MATCH;
  const titleLevel = seniorityOf(tokens);
  const normalizedTitle = tokens.join(" ");
  const normalizedQuery = intent.tokens.join(" ");

  for (const concept of intent.concepts) {
    if (concept.levels && (!titleLevel || !concept.levels.includes(titleLevel))) continue;
    const form = compiled(concept);
    const phraseHit = form.phrases.some(phrase => tokensContainPhrase(tokens, phrase));
    const vetoed = form.veto.some(entry => entryMatches(prepared, entry));
    if (!phraseHit && !conceptMatches(concept, prepared)) continue;
    if (phraseHit && vetoed) continue;
    if (!levelsCompatible(intent.level, titleLevel)) return { direct: false, related: true, reason: "level", strength: 1 };
    // Strict callers (profession and SEO pages) list the jobs whose title is this role,
    // so every word the person typed has to be in the title, in any order.
    if (options.strict) {
      // A Hebrew query is matched through its English name, so there is no Hebrew word to
      // look for in the title; the concept match above already did that work.
      const hebrewQuery = /[\u05D0-\u05EA]/.test(intent.query);
      // An abbreviation (HRBP, AE, CSM, SRE) has no words of its own to look for.
      const abbreviation = intent.tokens.length === 1 && intent.query.trim().length <= 5;
      const wanted = intent.tokens.filter(token => !LEVEL_TOKENS[token] || LEVEL_KEEP.has(token));
      if (!hebrewQuery && !abbreviation && !wanted.every(token => tokens.some(titleToken => tokenMatches(titleToken, token)))) return NO_MATCH;
    }
    // A generic query and a title that puts a business-function word in front of the role
    // name a different job: related, with the reason shown on the card.
    const prefix = domainPrefix(intent, tokens, concept);
    if (prefix) return { direct: false, related: true, reason: "word", strength: 1, vetoTier: concept.vetoRelatedTier };
    const exact = normalizedTitle === normalizedQuery || tokensContainPhrase(tokens, intent.tokens.filter(token => !LEVEL_TOKENS[token] || LEVEL_KEEP.has(token)));
    return { direct: true, related: false, reason: null, strength: exact ? 3 : 2 };
  }

  for (const concept of intent.concepts) {
    for (const relatedId of concept.related ?? []) {
      const adjacent = CONCEPTS_BY_ID.get(relatedId);
      if (!adjacent) continue;
      if (adjacent.levels && (!titleLevel || !adjacent.levels.includes(titleLevel))) continue;
      if (conceptMatches(adjacent, prepared)) return { direct: false, related: true, reason: "adjacent", strength: 1 };
    }
  }

  // Same role family but the title carries a word that changes the job
  // ("Sales Operations Manager" for an Operations Manager search): related, never direct.
  for (const concept of intent.concepts) {
    if (conceptMatchesView(concept, prepared, { ignoreVeto: true })) return { direct: false, related: true, reason: "word", strength: 1, vetoTier: concept.vetoRelatedTier };
  }
  return NO_MATCH;
}

/** Human wording for a related job, shown on the result card. */
export function relatedReasonText(reason: string | null, language: "he" | "en") {
  const he = language === "he";
  if (reason === "level") return he ? "אותו תחום, רמת בכירות אחרת" : "Same field, different seniority";
  if (reason === "adjacent") return he ? "תפקיד סמוך בתחום" : "Adjacent role in the field";
  if (reason === "word") return he ? "חלק משם התפקיד מתאים" : "Shares part of the job title";
  return he ? "תפקיד קרוב" : "Related role";
}

/** The English title a Hebrew query stands for, used for the external-search handoff and copy. */
export function canonicalRoleName(query: string): string | null {
  const intent = resolveRoleIntent(query);
  const concept = intent.concepts[0];
  if (!concept) return null;
  const phrase = concept.phrases?.[0];
  if (phrase) return phrase.replace(/\b\w/g, letter => letter.toUpperCase());
  const first = (group: string[]) => group.find(entry => !entry.includes(" ")) ?? group[0];
  const label = `${first(concept.core[0])} ${first(concept.core[1] ?? [])}`.replace(/\s+/g, " ").trim();
  return label ? label.replace(/\b\w/g, letter => letter.toUpperCase()) : null;
}
