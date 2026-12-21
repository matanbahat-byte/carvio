// Intent labels are intentionally independent from the engine. They are judged
// against employer titles and city; adjacent roles do not satisfy the target.
export const cases = [
  ['Product Manager', 'product'], ['מנהל מוצר', 'product'], ['מנהלת מוצר', 'product'],
  ['looking for a product manager job in Israel', 'product'], ['מחפשת משרה כמנהלת מוצר בישראל', 'product'],
  ['HR Business Partner', 'hrbp'], ['HRBP', 'hrbp'], ['שותף עסקי משאבי אנוש', 'hrbp'],
  ['HR Director', 'hr-director'], ['מנהל משאבי אנוש', 'hr-manager'],
  ['משאבי אנוש', 'hr'], ['Human Resources', 'hr'], ['Talent Acquisition', 'recruit'], ['גיוס', 'recruit'],
  ['Supply Chain Manager', 'supply-manager'], ['מנהל שרשרת אספקה', 'supply-manager'],
  ['Demand Planner', 'demand-planner'], ['Senior Planner', 'senior-planner'], ['פלנר', 'planner'],
  ['Software Engineer', 'software-engineer'], ['Software Development', 'software'], ['פיתוח תוכנה', 'software'],
  ['Junior Developer', 'junior-dev'], ['מפתח תוכנה ג׳וניור', 'junior-dev'], ['Senior Software Engineer', 'senior-software'],
  ['Data Analyst', 'data-analyst'], ['אנליסט נתונים', 'data-analyst'],
  ['Customer Success Manager', 'csm'], ['Project Manager', 'project'], ['מנהל פרויקטים', 'project'],
  ['Operations Manager', 'ops'], ['Marketing Manager', 'marketing'], ['Student Position', 'student'], ['משרת סטודנט', 'student'],
  ['Working Student', 'student'], ['משרה ללא ניסיון', 'no-exp'], ['Software Engineer', 'software-engineer', 'Tel Aviv'],
  ['Data Analyst', 'data-analyst', 'Haifa'], ['Logistics Manager', 'logistics'], ['אבטחת סייבר', 'cyber'],
  ['VP Human Resources', 'hr-vp'], ['Junior QA', 'junior-qa'], ['Project Manager', 'project', 'Jerusalem'],
];

// Separate audit rubric: don't use tier, direct, alternatives or engine aliases
// to judge results. A neighboring profession does not meet a query's intent.
const eligibility = {
  product: /\bproduct manager\b|מנהל(?:ת)? מוצר/i,
  hrbp: /\b(?:hrbp|(?:hr|human resources|people) business partner|people partner|hr partner)\b|שותפ[ה]?(?: עסקי(?:ת)?)? משאבי אנוש/i,
  'hr-director': /\b(?:director(?: of)? (?:hr|human resources|people)|(?:hr|human resources|people(?: operations)?) director)\b|דירקטור(?:ית)? משאבי אנוש/i,
  'hr-manager': /\b(?:(?:hr|human resources|people operations) manager|manager of human resources)\b|מנהל(?:ת)? משאבי אנוש/i,
  hr: /\b(?:hr|hrbp|human resources|people (?:operations|(?:business )?partner|and culture)|talent acquisition|recruiter|recruitment)\b|משאבי אנוש/i,
  recruit: /\b(?:talent acquisition|recruitment|recruiting|recruiter)\b|גיוס/i,
  'supply-manager': /\b(?:supply chain manager|manager[,]? (?:of )?supply chain)\b|מנהל(?:ת)? שרשרת אספקה/i,
  'demand-planner': /\b(?:demand planner|demand planning)\b|(?:מתכננ?[ןת]|פלנר(?:ית)?) ביקושים/i,
  'senior-planner': /\b(?:senior|sr\.?)\b.*\bplanner\b|פלנר(?:ית)? בכיר(?:ה)?/i,
  planner: /\bplanner\b|פלנר(?:ית)?/i,
  'software-engineer': /\b(?:software (?:development )?engineer|(?:back[- ]?end|front[- ]?end|full[- ]?stack|fullstack) engineer)\b|מהנדס(?:ת)? תוכנה/i,
  software: /\b(?:software (?:engineer|developer|development)|(?:back[- ]?end|front[- ]?end|full[- ]?stack|fullstack|react|python) (?:developer|engineer)|firmware sw engineer)\b|(?:מפתח(?:ת)?|מהנדס(?:ת)?|פיתוח) תוכנה/i,
  'junior-dev': /\b(?:junior|jr|entry-level|new grad(?:uate)?)\b.*\b(?:developer|software engineer|firmware sw engineer)\b|מפתח(?:ת)? תוכנה ג[׳']?וניור/i,
  'senior-software': /\b(?:senior|sr\.?|staff|principal)\b.*\bsoftware (?:development )?engineer\b|מהנדס(?:ת)? תוכנה בכיר(?:ה)?/i,
  'data-analyst': /\bdata analyst\b|אנליסט(?:ית)? נתונים/i,
  csm: /\bcustomer success manager\b|מנהל(?:ת)? הצלחת לקוחות/i,
  project: /\bproject manager\b|מנהל(?:ת)? פרויקט(?:ים)?/i,
  ops: /^(?:(?:senior|junior|global|regional) )?(?:operations manager|מנהל(?:ת)? תפעול)(?:\b|\s|$)/i,
  marketing: /\bmarketing manager\b|מנהל(?:ת)? שיווק/i,
  student: /\b(?:working student|student (?:position|intern|role|job|temp))\b|(?:^|[\s(])student(?:\s*@.*|\s*[/)]?.*|$)(?!hood)|סטודנט(?:ית)?/i,
  'no-exp': /\b(?:no (?:prior )?experience (?:required|needed)|without experience)\b|(?:ללא|בלי) ניסיון/i,
  logistics: /\blogistics manager\b|מנהל(?:ת)? לוגיסטיקה/i,
  cyber: /\bcyber[- ]?security\b|סייבר/i,
  'hr-vp': /\b(?:vp|vice president)\s+(?:of\s+)?(?:hr|human resources|people(?: & culture)?)\b|סמנכ[״"]?ל(?:ית)? משאבי אנוש/i,
  'junior-qa': /\b(?:junior|jr|entry[- ]level|new grad(?:uate)?|graduate)\b.*\b(?:qa|quality assurance)\b|ג[׳']?וניור.*בדיקות תוכנה/i,
};
export function matchesAuditIntent(job, intent, city) {
  if (!eligibility[intent].test(job.title)) return false;
  if (['planner', 'senior-planner'].includes(intent) && /\b(?:financial|media|urban|transportation|town|city|event|wedding) planner\b/i.test(job.title)) return false;
  if (intent === 'student' && /student (?:affairs|experience|success|recruitment|marketing|support)|studenthood/i.test(job.title)) return false;
  if (!city) return true; // All candidate jobs come from the employer-sourced Israel snapshot.
  const normalizeCity = city => city.toLowerCase().replaceAll('-', ' ').replace(/\btel aviv district\b|\bhaifa district\b|\bjerusalem district\b/ig, ' ');
  return new RegExp(`(?:^|[^\\p{L}])${normalizeCity(city)}(?=$|[^\\p{L}])`, 'u').test(normalizeCity(job.location));
}
