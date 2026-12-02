// Rules-based CV analysis. Every score is the weighted share of concrete text checks that pass.
// It reads the text only. It is not an AI model, not an ATS simulation and not a promise to pass any employer system.
import { type CvDocument, type CvLang, bodyLines, dateSpans, experienceBullets, hasHebrew, isBullet, skillList, stripBullet, wordsOf, yearsOfExperience } from "./cv-parse.ts";

export type Bi = { en: string; he: string };
export type Tier = "critical" | "high" | "optional";
export type CriterionId = "content" | "clarity" | "impact" | "ats" | "structure" | "seniority" | "keywords" | "wording";
export type FixKind = "rewrite" | "ask" | "edit";
export type Check = { id: string; criterion: CriterionId; weight: number; tier: Tier; applicable: boolean; pass: boolean; problem: Bi; why: Bi; action: Bi; fix: FixKind; section?: string; lines?: string[] };
export type Criterion = { id: CriterionId; label: Bi; weight: number; score: number; checks: number; passed: number; basis: Bi };
export type Analysis = { overall: number; criteria: Criterion[]; checks: Check[]; recommendations: Check[]; strengths: Bi[]; stats: { words: number; bullets: number; withMetric: number; years: number; seniority: "junior" | "mid" | "senior"; managerial: boolean; skills: number }; explain: Bi };

export const criterionMeta: Record<CriterionId, { label: Bi; weight: number; basis: Bi }> = {
  content: { label: { en: "Content quality", he: "איכות התוכן" }, weight: 20, basis: { en: "Length, experience entries, dates, education.", he: "אורך, תפקידים, תאריכים והשכלה." } },
  clarity: { label: { en: "Professional clarity", he: "בהירות מקצועית" }, weight: 10, basis: { en: "Line length and direct wording.", he: "אורך שורות וניסוח ישיר." } },
  impact: { label: { en: "Achievements and impact", he: "הישגים והשפעה עסקית" }, weight: 20, basis: { en: "Action verbs, measurable results, outcomes.", he: "פעלים, תוצאות מדידות והשפעה." } },
  ats: { label: { en: "ATS readability", he: "התאמה למערכות ATS" }, weight: 15, basis: { en: "Standard headings, contact details, readable text.", he: "כותרות סטנדרטיות, פרטי קשר וטקסט קריא." } },
  structure: { label: { en: "Structure and readability", he: "מבנה וקריאות" }, weight: 10, basis: { en: "Summary, bullets, section order.", he: "תקציר, תבליטים וסדר חלקים." } },
  seniority: { label: { en: "Seniority fit", he: "התאמה לרמת הבכירות" }, weight: 10, basis: { en: "Leadership evidence for the level your CV signals.", he: "ראיות לניהול ולהובלה ברמה שקורות החיים משדרים." } },
  keywords: { label: { en: "Relevant keywords", he: "מילות מפתח רלוונטיות" }, weight: 10, basis: { en: "Skills section and target role words.", he: "סעיף כישורים ומילות תפקיד היעד." } },
  wording: { label: { en: "Repetition and weak wording", he: "כפילויות וניסוחים חלשים" }, weight: 5, basis: { en: "Weak openers, repeated verbs, duplicates, clichés.", he: "פתיחות חלשות, פעלים חוזרים, כפילויות וקלישאות." } },
};

const yearRe = /\b(?:19|20)\d{2}\b/g;
export const hasMetric = (line: string) => /\d/.test(line.replace(yearRe, "").replace(/\b(?:q[1-4])\b/gi, ""));
const enVerbs = /^(?:achieved|analy[sz]ed|architected|automated|built|boosted|cut|created|delivered|designed|developed|directed|drove|established|expanded|generated|grew|headed|implemented|improved|increased|introduced|launched|led|managed|migrated|negotiated|optimi[sz]ed|organi[sz]ed|owned|planned|reduced|redesigned|resolved|saved|scaled|secured|shipped|simplified|streamlined|supervised|trained|transformed|won|wrote|oversaw|coordinated|recruited|hired|onboarded|mentored|executed|produced|sold|closed|opened|raised|set up|started|rebuilt|standardi[sz]ed|prioriti[sz]ed|presented|initiated|operated|ran|handled|supported|maintained)\b/i;
const heVerbStems = /^(?:ניהל|הוביל|בנ[יה]|פיתח|פיתוח|יזמ|שיפר|הקמ|ריכז|הגדל|הפחת|חסכ|ייעל|הטמע|גייס|הכשר|הציג|ניתח|תכנ|ביצע|הפעל|יצר|יצירת|הובל|ניהול|בניית|הקמת|ליוו|ליווי|הרחב|קידמ|שדרג|אפיינ|מכר|סגר|ארגנ|תיאמ|פיקח|הגשמ)/u;
export const startsWithAction = (line: string) => { const w = stripBullet(line).split(/\s+/)[0] || ""; return enVerbs.test(w) || heVerbStems.test(w); };
const outcomeRe = /\b(?:reduc|increas|improv|sav|cut|grew|growth|boost|generat|accelerat|shorten|doubl|tripl|won|exceed|achiev|deliver|launch|result|revenue|profit|retention|conversion)\w*|הפחת|הגדל|שיפר|חסכ|קיצר|הכפל|עלייה|ירידה|הכנס|רווח|שימור|המרה|חסכון/iu;
export const weakPhrases: { re: RegExp; en: string; he: string }[] = [
  { re: /\bresponsible for\b/i, en: "responsible for", he: "responsible for" },
  { re: /\b(?:duties included|duties:|tasks included)\b/i, en: "duties included", he: "duties included" },
  { re: /\bhelped (?:with|to|in)\b/i, en: "helped with", he: "helped with" },
  { re: /\bworked on\b/i, en: "worked on", he: "worked on" },
  { re: /\b(?:was|were) involved in\b/i, en: "was involved in", he: "was involved in" },
  { re: /\bassisted (?:with|in)\b/i, en: "assisted with", he: "assisted with" },
  { re: /\betc\.?\b|\band so on\b/i, en: "etc.", he: "etc." },
  { re: /הייתי אחראי(?:ת)? על|אחראי(?:ת)? על|עזרתי ב|הייתי מעורב(?:ת)? ב|בין היתר|וכו['׳]?/u, en: "", he: "" },
];
const clicheRe = /\b(?:team player|hard[- ]?working|results[- ]oriented|detail[- ]oriented|go[- ]getter|self[- ]motivated|dynamic|passionate about|synergy|think outside the box|fast learner)\b|שחקן צוות|יסודי ואחראי|עובד קשה|מוטיבציה גבוהה|ראש גדול/iu;
const mgmtRe = /\b(?:managed|led|supervised|headed|oversaw|directed|mentored|recruited|hired|team of \d+|direct reports|reported to me)\b|ניהלתי|הובלתי|ניהול צוות|מנהל|מנהלת|ראש צוות|סמנכ|אחראי על צוות|הנהלה/iu;
const seniorTitleRe = /\b(?:senior|sr\.?|lead|head of|director|vp|vice president|principal|chief|manager)\b|בכיר|בכירה|ראש |מנהל|מנהלת|סמנכ|מוביל|מובילה|דירקטור/iu;
const sentenceCase = (s: string) => s.slice(0, 1).toUpperCase() + s.slice(1);
const pct = (n: number, d: number) => (d ? n / d : 0);

export function analyzeCv(doc: CvDocument, opts: { targetRole?: string; lang?: CvLang; nowYear?: number } = {}): Analysis {
  const text = [doc.name, doc.contact, ...doc.sections.map(s => s.heading + "\n" + s.body)].join("\n");
  const wordCount = wordsOf(text).length;
  const bullets = experienceBullets(doc);
  const withMetric = bullets.filter(hasMetric);
  const years = yearsOfExperience(doc, opts.nowYear);
  const expText = doc.sections.filter(s => s.key === "experience").map(s => s.body).join("\n");
  const titles = [...(expText.match(/^.{0,80}$/gm) || [])].filter(l => !isBullet(l) && wordsOf(l).length <= 10).join("\n");
  const managerial = mgmtRe.test(expText);
  const seniorTitle = seniorTitleRe.test(titles) || seniorTitleRe.test(doc.sections.filter(s => s.key === "summary").map(s => s.body).join(" "));
  const seniority: "junior" | "mid" | "senior" = years >= 10 || (seniorTitle && years >= 6) ? "senior" : years >= 4 ? "mid" : "junior";
  const skills = skillList(doc);
  const has = (key: string) => doc.sections.some(s => s.key === key && s.body.trim());
  const summary = doc.sections.find(s => s.key === "summary")?.body.trim() || "";
  const expLines = bodyLines(doc, "experience");
  const bulletMarked = expLines.filter(isBullet).length;
  const checks: Check[] = [];
  const add = (c: Omit<Check, "applicable"> & { applicable?: boolean }) => checks.push({ applicable: true, ...c });

  add({ id: "c-length", criterion: "content", weight: 2, tier: "high", pass: wordCount >= 180 && wordCount <= 950, problem: wordCount < 180 ? { en: `The CV has only ${wordCount} words.`, he: `בקורות החיים רק ${wordCount} מילים.` } : { en: `The CV has ${wordCount} words, which is long.`, he: `בקורות החיים ${wordCount} מילים, וזה ארוך.` }, why: { en: "Very short CVs leave out proof of your value. Very long ones are skimmed.", he: "קורות חיים קצרים מדי לא מראים את הערך שלכם, וארוכים מדי נסרקים בחטף." }, action: wordCount < 180 ? { en: "Add one or two lines of real scope and results to each role.", he: "הוסיפו לכל תפקיד שורה או שתיים על היקף ותוצאות אמיתיים." } : { en: "Cut older or minor details so it fits two pages.", he: "קצרו פרטים ישנים או משניים כדי להישאר בשני עמודים." }, fix: wordCount < 180 ? "ask" : "rewrite" });
  add({ id: "c-experience", criterion: "content", weight: 3, tier: "critical", pass: has("experience") && expLines.length >= 3, problem: { en: "No clear experience section with entries was found.", he: "לא נמצא סעיף ניסיון ברור עם פירוט." }, why: { en: "Employers look for experience first.", he: "מעסיקים מחפשים קודם כול ניסיון." }, action: { en: "Add an Experience heading with role, company, dates and 2 to 4 bullets per role.", he: "הוסיפו כותרת ניסיון מקצועי ולכל תפקיד: תפקיד, חברה, תאריכים ו־2 עד 4 תבליטים." }, fix: "edit", section: "experience" });
  add({ id: "c-dates", criterion: "content", weight: 2, tier: "high", pass: dateSpans(expText, opts.nowYear).length >= 2 || (expText.match(yearRe) || []).length >= 2, problem: { en: "Employment dates are missing or unclear.", he: "תאריכי העסקה חסרים או לא ברורים." }, why: { en: "Dates show progression and let readers judge how recent your experience is.", he: "תאריכים מראים התקדמות ומאפשרים להבין עד כמה הניסיון עדכני." }, action: { en: "Add start and end years to every role.", he: "הוסיפו שנת התחלה וסיום לכל תפקיד." }, fix: "edit", section: "experience" });
  add({ id: "c-education", criterion: "content", weight: 1, tier: "optional", pass: has("education"), problem: { en: "No education section.", he: "אין סעיף השכלה." }, why: { en: "Many roles ask for it, and it is a quick credibility signal.", he: "משרות רבות דורשות זאת, וזה סימן אמינות מהיר." }, action: { en: "Add degree, institution and year, or certifications.", he: "הוסיפו תואר, מוסד ושנה, או הסמכות." }, fix: "edit", section: "education" });

  const long = bullets.filter(b => wordsOf(b).length > 35);
  add({ id: "cl-bulletlen", criterion: "clarity", weight: 2, tier: "high", pass: long.length === 0, problem: { en: `${long.length} line(s) run over 35 words.`, he: `${long.length} שורות ארוכות מ־35 מילים.` }, why: { en: "Long lines are hard to scan. Readers give a CV seconds at first.", he: "שורות ארוכות קשות לסריקה, וקוראים נותנים לקורות החיים שניות ראשונות בלבד." }, action: { en: "Split each into an action and a result, or shorten it.", he: "פצלו כל שורה לפעולה ולתוצאה, או קצרו אותה." }, fix: "rewrite", lines: long });
  const avg = bullets.length ? bullets.reduce((n, b) => n + wordsOf(b).length, 0) / bullets.length : 0;
  add({ id: "cl-avglen", criterion: "clarity", weight: 1, tier: "optional", applicable: bullets.length > 0, pass: avg >= 8 && avg <= 26, problem: avg < 8 ? { en: "Bullets are very short and say little.", he: "התבליטים קצרים מאוד ואומרים מעט." } : { en: "Bullets are long on average.", he: "התבליטים ארוכים בממוצע." }, why: { en: "Bullets of about 10 to 22 words carry an action and a result.", he: "תבליט של כ־10 עד 22 מילים מכיל פעולה ותוצאה." }, action: avg < 8 ? { en: "Say what you did and what changed.", he: "כתבו מה עשיתם ומה השתנה." } : { en: "Shorten the longest bullets.", he: "קצרו את התבליטים הארוכים." }, fix: avg < 8 ? "ask" : "rewrite" });
  const firstPerson = bullets.filter(b => /^(?:i|my|me)\b|^(?:אני|שלי)\b/iu.test(b));
  add({ id: "cl-firstperson", criterion: "clarity", weight: 1, tier: "optional", pass: firstPerson.length === 0, problem: { en: "Some bullets start with \"I\" or \"my\".", he: "חלק מהתבליטים פותחים ב\"אני\"." }, why: { en: "CV bullets read stronger when they start with the action.", he: "תבליטים בקורות חיים חזקים יותר כשהם פותחים בפעולה." }, action: { en: "Start with the verb: \"Led\", \"Built\", \"Reduced\".", he: "פתחו בפועל: \"ניהלתי\", \"בניתי\", \"הפחתתי\"." }, fix: "rewrite", lines: firstPerson });

  const metricShare = pct(withMetric.length, bullets.length);
  add({ id: "i-metrics", criterion: "impact", weight: 4, tier: "high", applicable: bullets.length > 0, pass: withMetric.length >= 2 && metricShare >= 0.2, problem: { en: `${withMetric.length} of ${bullets.length} bullets show a number (scale, time, money, people).`, he: `ב־${withMetric.length} מתוך ${bullets.length} תבליטים יש מספר (היקף, זמן, כסף, אנשים).` }, why: { en: "Figures make impact concrete. If you do not have real figures, a clear qualitative result is fine. Never invent numbers.", he: "מספרים הופכים השפעה לקונקרטית. אם אין לכם נתונים אמיתיים, תוצאה איכותנית ברורה מספיקה. לעולם לא להמציא מספרים." }, action: { en: "Answer a few short questions about scale and results. Only your real answers are used.", he: "ענו על כמה שאלות קצרות על היקף ותוצאות. רק התשובות האמיתיות שלכם בשימוש." }, fix: "ask", lines: bullets.filter(b => !hasMetric(b)).slice(0, 6) });
  const verbShare = pct(bullets.filter(startsWithAction).length, bullets.length);
  add({ id: "i-verbs", criterion: "impact", weight: 2, tier: "high", applicable: bullets.length > 0, pass: verbShare >= 0.5, problem: { en: `Only ${Math.round(verbShare * 100)}% of bullets start with an action verb.`, he: `רק ${Math.round(verbShare * 100)}% מהתבליטים פותחים בפועל פעולה.` }, why: { en: "Action verbs show what you personally did.", he: "פעלי פעולה מראים מה אתם עשיתם בפועל." }, action: { en: "Rewrite weak openers so each bullet starts with what you did.", he: "נסחו מחדש פתיחות חלשות כך שכל תבליט פותח במה שעשיתם." }, fix: "rewrite", lines: bullets.filter(b => !startsWithAction(b)).slice(0, 6) });
  add({ id: "i-outcome", criterion: "impact", weight: 2, tier: "high", applicable: bullets.length > 0, pass: bullets.some(b => outcomeRe.test(b)), problem: { en: "No bullet states a result (saved, grew, reduced, improved).", he: "אין תבליט שמציין תוצאה (חסכתי, הגדלתי, הפחתתי, שיפרתי)." }, why: { en: "Results show the business value of your work, not only the task.", he: "תוצאות מראות את הערך העסקי של העבודה ולא רק את המשימה." }, action: { en: "Add the outcome of your most important project in each role.", he: "הוסיפו בכל תפקיד את התוצאה של הפרויקט החשוב ביותר." }, fix: "ask" });

  const emailOk = /[\w.+-]+@[\w-]+\.[\w.-]+/.test(doc.contact + " " + doc.name);
  const phoneOk = /\+?\d[\d\s()-]{7,}\d/.test(doc.contact);
  const known = ["experience", "skills", "education"].filter(k => has(k));
  add({ id: "a-email", criterion: "ats", weight: 2, tier: "critical", pass: emailOk, problem: { en: "No email address found at the top.", he: "לא נמצאה כתובת מייל בראש המסמך." }, why: { en: "Recruiters and systems need a way to reach you.", he: "מגייסים ומערכות צריכים דרך ליצור קשר." }, action: { en: "Add your email in the contact line.", he: "הוסיפו מייל בשורת הקשר." }, fix: "edit" });
  add({ id: "a-phone", criterion: "ats", weight: 1, tier: "high", pass: phoneOk, problem: { en: "No phone number found.", he: "לא נמצא מספר טלפון." }, why: { en: "Most recruiters call first.", he: "רוב המגייסים מתקשרים קודם." }, action: { en: "Add a phone number to the contact line.", he: "הוסיפו מספר טלפון לשורת הקשר." }, fix: "edit" });
  add({ id: "a-headings", criterion: "ats", weight: 3, tier: "critical", pass: known.length >= 2 && has("experience"), problem: { en: "Standard section headings were not found for: " + ["experience", "skills", "education"].filter(k => !known.includes(k)).join(", ") + ".", he: "לא זוהו כותרות סטנדרטיות עבור: " + ["experience", "skills", "education"].filter(k => !known.includes(k)).map(k => ({ experience: "ניסיון", skills: "כישורים", education: "השכלה" }[k])).join(", ") + "." }, why: { en: "Application systems sort your CV by common headings.", he: "מערכות גיוס ממיינות לפי כותרות מקובלות." }, action: { en: "Use plain headings: Experience, Education, Skills.", he: "השתמשו בכותרות פשוטות: ניסיון מקצועי, השכלה, כישורים." }, fix: "edit" });
  const odd = (text.match(/[^\p{L}\p{N}\s.,;:()'"@+\-–—/&%#•●▪◦*|$€₪°!?]/gu) || []).length;
  add({ id: "a-chars", criterion: "ats", weight: 1, tier: "optional", pass: odd <= Math.max(5, wordCount * 0.01), problem: { en: "The text has many unusual symbols.", he: "בטקסט יש הרבה סימנים חריגים." }, why: { en: "Icons and special characters can turn into garbage in application systems.", he: "אייקונים ותווים מיוחדים עלולים להפוך לג'יבריש במערכות גיוס." }, action: { en: "Replace icons with plain text.", he: "החליפו אייקונים בטקסט רגיל." }, fix: "edit" });

  const sw = wordsOf(summary).length;
  add({ id: "s-summary", criterion: "structure", weight: 2, tier: "high", pass: sw >= 20 && sw <= 90, problem: sw === 0 ? { en: "No summary at the top.", he: "אין תקציר בראש המסמך." } : { en: `The summary is ${sw} words.`, he: `התקציר הוא ${sw} מילים.` }, why: { en: "A 2 to 3 line summary tells the reader who you are in seconds.", he: "תקציר של 2 עד 3 שורות מסביר מי אתם תוך שניות." }, action: { en: "Write 2 to 3 lines: your level, field and your strongest proof. The coach can ask for the facts.", he: "כתבו 2 עד 3 שורות: רמה, תחום והוכחה החזקה ביותר. המאמן יכול לשאול על העובדות." }, fix: "ask", section: "summary" });
  add({ id: "s-bullets", criterion: "structure", weight: 1, tier: "optional", applicable: expLines.length >= 4, pass: pct(bulletMarked, expLines.length) >= 0.5, problem: { en: "Experience is written as paragraphs, not bullets.", he: "הניסיון כתוב כפסקאות ולא כתבליטים." }, why: { en: "Bullets are easier to scan.", he: "תבליטים קלים יותר לסריקה." }, action: { en: "Turn each accomplishment into its own bullet.", he: "הפכו כל הישג לתבליט נפרד." }, fix: "edit", section: "experience" });
  const order = doc.sections.map(s => s.key);
  add({ id: "s-order", criterion: "structure", weight: 1, tier: "optional", applicable: order.includes("experience") && order.includes("education") && years >= 3, pass: order.indexOf("experience") < order.indexOf("education"), problem: { en: "Education comes before experience.", he: "השכלה מופיעה לפני ניסיון." }, why: { en: "With 3+ years of experience, experience should lead.", he: "עם 3 שנות ניסיון ויותר, הניסיון צריך לפתוח." }, action: { en: "Move Experience above Education.", he: "העבירו את הניסיון מעל ההשכלה." }, fix: "edit" });

  add({ id: "se-lead", criterion: "seniority", weight: 3, tier: "high", applicable: seniority === "senior", pass: managerial, problem: { en: "Your level looks senior, but no leadership or management is shown.", he: "הרמה נראית בכירה, אבל לא מוצג ניהול או הובלה." }, why: { en: "Senior roles are judged on scope: people, budgets, decisions.", he: "תפקידים בכירים נמדדים לפי היקף: אנשים, תקציבים, החלטות." }, action: { en: "Say how many people you led or what you owned. The coach will ask.", he: "כתבו כמה אנשים הובלתם ומה היה באחריותכם. המאמן ישאל." }, fix: "ask" });
  add({ id: "se-summary", criterion: "seniority", weight: 2, tier: "optional", applicable: years >= 3 && sw > 0, pass: /\b\d+\+?\s*(?:years|yrs)|\d+\+?\s*שנ|senior|lead|manager|director|בכיר|מנהל|ניסיון של/iu.test(summary), problem: { en: "The summary does not state your level or years of experience.", he: "התקציר לא מציין רמה או שנות ניסיון." }, why: { en: "The reader should see your level at once.", he: "הקורא צריך לראות את הרמה מיד." }, action: { en: "Open the summary with your level and field.", he: "פתחו את התקציר ברמה ובתחום." }, fix: "ask", section: "summary" });

  add({ id: "k-skills", criterion: "keywords", weight: 3, tier: "high", pass: skills.length >= 5, problem: skills.length ? { en: `Only ${skills.length} skills are listed.`, he: `מופיעים רק ${skills.length} כישורים.` } : { en: "No skills section found.", he: "לא נמצא סעיף כישורים." }, why: { en: "Searches and filters match on skills and tools.", he: "חיפושים וסינונים מתבססים על כישורים וכלים." }, action: { en: "List 6 to 12 skills and tools you really use.", he: "רשמו 6 עד 12 כישורים וכלים שבהם אתם באמת משתמשים." }, fix: "ask", section: "skills" });
  const roleTokens = (opts.targetRole || "").toLowerCase().match(/[\p{L}\p{N}+#]{3,}/gu) || [];
  const lower = text.toLowerCase();
  add({ id: "k-role", criterion: "keywords", weight: 2, tier: "high", applicable: roleTokens.length > 0, pass: roleTokens.length === 0 || roleTokens.filter(t => lower.includes(t)).length / roleTokens.length >= 0.5, problem: { en: `Words from your target role (${opts.targetRole}) barely appear.`, he: `מילים מתפקיד היעד (${opts.targetRole}) כמעט לא מופיעות.` }, why: { en: "Readers and filters look for the role they are hiring.", he: "קוראים ומסננים מחפשים את התפקיד שהם מגייסים." }, action: { en: "If it is true, use the role's own words in the summary and titles.", he: "אם זה נכון, השתמשו במילות התפקיד בתקציר ובכותרות." }, fix: "edit" });

  const weakLines = bullets.filter(b => weakPhrases.some(w => w.re.test(b)));
  add({ id: "w-weak", criterion: "wording", weight: 3, tier: "high", applicable: bullets.length > 0, pass: weakLines.length === 0, problem: { en: `${weakLines.length} bullet(s) use weak wording such as "responsible for" or "helped with".`, he: `${weakLines.length} תבליטים בניסוח חלש כמו "אחראי על" או "עזרתי ב".` }, why: { en: "These phrases describe a duty, not what you achieved.", he: "ביטויים כאלה מתארים תפקיד ולא הישג." }, action: { en: "Start with the action and add the result.", he: "פתחו בפעולה והוסיפו את התוצאה." }, fix: "rewrite", lines: weakLines });
  const starters: Record<string, number> = {};
  for (const b of bullets) { const w = (b.split(/\s+/)[0] || "").toLowerCase(); if (w.length > 2) starters[w] = (starters[w] || 0) + 1; }
  const repeated = Object.entries(starters).filter(([, n]) => n >= 3).map(([w]) => w);
  add({ id: "w-repeat", criterion: "wording", weight: 2, tier: "optional", pass: repeated.length === 0, problem: { en: `Many bullets start with the same word: ${repeated.join(", ")}.`, he: `הרבה תבליטים פותחים באותה מילה: ${repeated.join(", ")}.` }, why: { en: "Repeated openers make a CV feel generic.", he: "פתיחות חוזרות גורמות לקורות החיים להרגיש גנריים." }, action: { en: "Vary the verbs where the meaning allows.", he: "גוונו את הפעלים כשהמשמעות מאפשרת." }, fix: "rewrite", lines: bullets.filter(b => repeated.includes((b.split(/\s+/)[0] || "").toLowerCase())).slice(0, 5) });
  const seen = new Set<string>(); const dups: string[] = [];
  for (const b of bullets) { const k = b.toLowerCase().replace(/\W+/g, " ").trim(); if (seen.has(k)) dups.push(b); seen.add(k); }
  add({ id: "w-dup", criterion: "wording", weight: 2, tier: "high", pass: dups.length === 0, problem: { en: `${dups.length} duplicated line(s).`, he: `${dups.length} שורות כפולות.` }, why: { en: "Duplicates waste space and look careless.", he: "כפילויות מבזבזות מקום ונראות רשלניות." }, action: { en: "Remove the repeated line.", he: "הסירו את השורה החוזרת." }, fix: "rewrite", lines: dups });
  const cliches = bullets.concat(summary ? [summary] : []).filter(l => clicheRe.test(l));
  add({ id: "w-cliche", criterion: "wording", weight: 1, tier: "optional", pass: cliches.length === 0, problem: { en: "Cliché phrases such as \"team player\" or \"results-oriented\".", he: "ביטויים שחוקים כמו \"שחקן צוות\"." }, why: { en: "Everyone writes them, so they prove nothing.", he: "כולם כותבים אותם ולכן הם לא מוכיחים דבר." }, action: { en: "Replace each with a fact that shows it.", he: "החליפו כל אחד בעובדה שמוכיחה אותו." }, fix: "rewrite", lines: cliches });

  const criteria: Criterion[] = (Object.keys(criterionMeta) as CriterionId[]).map(id => {
    const mine = checks.filter(c => c.criterion === id && c.applicable);
    const total = mine.reduce((n, c) => n + c.weight, 0);
    const got = mine.filter(c => c.pass).reduce((n, c) => n + c.weight, 0);
    return { id, label: criterionMeta[id].label, weight: criterionMeta[id].weight, basis: criterionMeta[id].basis, checks: mine.length, passed: mine.filter(c => c.pass).length, score: total ? Math.round((100 * got) / total) : 100 };
  });
  const wsum = criteria.reduce((n, c) => n + c.weight, 0);
  const overall = Math.round(criteria.reduce((n, c) => n + c.score * c.weight, 0) / wsum);
  const order3: Record<Tier, number> = { critical: 0, high: 1, optional: 2 };
  const recommendations = checks.filter(c => c.applicable && !c.pass).sort((a, b) => order3[a.tier] - order3[b.tier] || b.weight - a.weight);
  const strengths: Bi[] = [];
  if (withMetric.length >= 2) strengths.push({ en: `${withMetric.length} bullets already show a number.`, he: `ב־${withMetric.length} תבליטים כבר יש מספר.` });
  if (managerial) strengths.push({ en: "Leadership or management is visible.", he: "ניהול או הובלה מופיעים בטקסט." });
  if (years >= 3) strengths.push({ en: `About ${years} years of dated experience.`, he: `כ־${years} שנות ניסיון מתוארכות.` });
  if (skills.length >= 5) strengths.push({ en: `${skills.length} skills listed.`, he: `${skills.length} כישורים רשומים.` });
  if (emailOk && phoneOk) strengths.push({ en: "Contact details are complete.", he: "פרטי הקשר שלמים." });
  return { overall, criteria, checks, recommendations, strengths, stats: { words: wordCount, bullets: bullets.length, withMetric: withMetric.length, years, seniority, managerial, skills: skills.length }, explain: { en: `The score is the weighted share of ${checks.filter(c => c.applicable).length} text checks you pass. It reads the text only. It does not predict whether an employer's system will accept the CV.`, he: `הציון הוא החלק המשוקלל של ${checks.filter(c => c.applicable).length} בדיקות טקסט שעברתם. הוא מבוסס על הטקסט בלבד ואינו מנבא אם מערכת של מעסיק תקבל את קורות החיים.` } };
}

export type Insight = { headline: Bi; actions: { id: string; title: Bi; detail: Bi; fix: FixKind; checkId: string }[] };
/** First-value message built only from counted facts in the document. */
export function buildInsights(a: Analysis): Insight {
  const s = a.stats;
  const top = a.recommendations.slice(0, 3);
  const headline: Bi = s.bullets
    ? { en: `We read ${s.bullets} accomplishment lines. ${s.withMetric} show a number. We found ${a.recommendations.length} things to improve, ${a.recommendations.filter(r => r.tier !== "optional").length} of them important.`, he: `קראנו ${s.bullets} שורות הישג. ב־${s.withMetric} יש מספר. מצאנו ${a.recommendations.length} שיפורים אפשריים, ${a.recommendations.filter(r => r.tier !== "optional").length} מהם חשובים.` }
    : { en: `We read your CV (${s.words} words). We found ${a.recommendations.length} things to improve.`, he: `קראנו את קורות החיים (${s.words} מילים). מצאנו ${a.recommendations.length} שיפורים אפשריים.` };
  return { headline, actions: top.map(c => ({ id: c.id, title: c.action, detail: c.problem, fix: c.fix, checkId: c.id })) };
}
export const pick = (b: Bi, lang: CvLang) => b[lang];
export { sentenceCase, hasHebrew };
