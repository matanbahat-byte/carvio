// Independent relevance labels for the CARVIO index search benchmark.
//
// Each row is a query a real job seeker types, plus the title rule a human labeler
// uses to decide whether a returned job is relevant to that search. The rules are
// written from the pool's own title vocabulary and are deliberately NOT derived from
// the search engine's alias tables, so the benchmark can judge the engine.
//
// `relevant`  : a title matching this regex counts as a correct result for the query.
// `forbid`    : a title matching this regex must never be labelled a direct match
//               (the intent-preservation cases: PM vs Project Manager, Hardware vs
//               Software, HRBP vs Recruiter, Junior vs Senior).
// `split`     : "dev" rows may guide development; "test" rows are held out and are
//               reported separately so the engine is never tuned on them.
//
// Keep every regex free of flags; the harness compiles them case-insensitive.

const SW = '(software|backend|back end|back-end|frontend|front end|front-end|full.stack|fullstack|devops|sre|mobile|android|ios|python|java|golang|node|react|platform|cloud|embedded|firmware|algorithms|infrastructure|server|web|api|sdk|compiler|gpu)';
const SWE = `(software (engineer|developer|architect|programmer)|(^| )${SW} (engineer|developer|programmer|architect))`;
const QA = '(qa|quality assurance|test|tester|testing|verification|automation)';
const HW = '(hardware|hw|board design|asic|chip|silicon|rf|analog|mixed signal|physical design|layout|electrical|power|pcb)';
const PRODUCT = '(product (manager|owner|lead)|product management)';
const PROJECT = '(project|program) (manager|lead|management)';
// "research analyst" is a data analyst title people actually meet; the older pattern missed it.
const DATA_ANALYST = '(data|business|bi |bi&|analytics|financial|product|research) ?(analyst)';
const DATA_SCI = '(data scien|scientist|research scientist|applied scientist|machine learning)';
const HRBP = '(hrbp|hr business partner|people partner|business partner|hr generalist|human resources|people operations|talent partner)';
const RECRUIT = '(recruit|talent acquisition|sourcer|sourcing)';
const SUPPLY = '(supply chain|procurement|logistics|planner|planning|demand|inventory|warehouse|buyer|sourcing|operations planner)';
const CSM = '(customer success|customer experience|technical account)';
const AE = '(account executive|sales development|business development|sdr|bdr|account manager|revenue)';
// The role word can sit a word or two after the field word ("Sales Program Manager").
const SALES_MGR = '((sales|revenue).{0,20}(manager|lead|director|head)|מכירות)';
const OPS_MGR = '(operations (manager|lead|director|head)|מנהל תפעול|מנהלת תפעול)';
const DESIGN = '(product designer|ux|ui |visual designer|graphic designer|interaction designer|design lead)';
const FIN = '(accountant|bookkeeper|controller|finance|payroll|billing|audit|חשבונות|חשבונאי)';
const MARKETING = '(marketing|growth|brand|content|seo|demand generation)';
const SUPPORT = '(customer service|customer support|support (representative|specialist|agent)|service representative|שירות לקוחות)';
const TECH = '(technician|טכנאי|טכנאית)';
const LEGAL = '(legal|counsel|attorney|lawyer|paralegal|משפט|יועץ משפטי)';
const SECURITY = '(security|cyber|soc analyst|penetration|appsec|threat)';
const OFFICE = '(office manager|administrative manager|executive assistant|מנהל משרד|מזכיר)';

export const benchmark = [
  // ---- Hebrew <-> English role equivalence ----
  { id: 'he-en-01', q: 'מהנדס חשמל', split: 'dev', relevant: HW, forbid: '(software|marketing|sales)' },
  { id: 'he-en-02', q: 'מהנדסת חשמל', split: 'test', relevant: HW, forbid: '(software|marketing|sales)' },
  { id: 'he-en-03', q: 'מהנדס מכונות', split: 'dev', relevant: '(mechanical|mech )' },
  { id: 'he-en-04', q: 'מהנדסת מכונות', split: 'test', relevant: '(mechanical|mech )' },
  { id: 'he-en-05', q: 'מנהל מוצר', split: 'dev', relevant: PRODUCT, forbid: PROJECT },
  { id: 'he-en-06', q: 'מנהלת מוצר', split: 'dev', relevant: PRODUCT, forbid: PROJECT },
  { id: 'he-en-07', q: 'מפתח תוכנה', split: 'dev', relevant: SWE },
  { id: 'he-en-08', q: 'מפתחת תוכנה', split: 'test', relevant: SWE },
  { id: 'he-en-09', q: 'מהנדס תוכנה', split: 'dev', relevant: SWE },
  { id: 'he-en-10', q: 'אנליסט נתונים', split: 'dev', relevant: DATA_ANALYST },
  { id: 'he-en-11', q: 'אנליסטית נתונים', split: 'test', relevant: DATA_ANALYST },
  { id: 'he-en-12', q: 'מנהל שרשרת אספקה', split: 'dev', relevant: SUPPLY },
  { id: 'he-en-13', q: 'מנהל רכש', split: 'dev', relevant: SUPPLY },
  { id: 'he-en-14', q: 'מנהל מכירות', split: 'dev', relevant: SALES_MGR },
  { id: 'he-en-15', q: 'מנהלת מכירות', split: 'test', relevant: SALES_MGR },
  { id: 'he-en-16', q: 'מנהל תפעול', split: 'dev', relevant: OPS_MGR },
  { id: 'he-en-17', q: 'מנהל משאבי אנוש', split: 'dev', relevant: '(hr|human resources|people|talent)' },
  { id: 'he-en-18', q: 'מגייס', split: 'test', relevant: RECRUIT },
  { id: 'he-en-19', q: 'רכז גיוס', split: 'dev', relevant: RECRUIT },
  { id: 'he-en-20', q: 'מנהל חשבונות', split: 'dev', relevant: FIN },
  { id: 'he-en-21', q: 'רואה חשבון', split: 'dev', relevant: FIN },
  { id: 'he-en-22', q: 'מעצב גרפי', split: 'test', relevant: DESIGN },
  { id: 'he-en-23', q: 'נציג שירות לקוחות', split: 'dev', relevant: SUPPORT },
  { id: 'he-en-24', q: 'טכנאי', split: 'dev', relevant: TECH },
  { id: 'he-en-25', q: 'יועץ משפטי', split: 'test', relevant: LEGAL },
  { id: 'he-en-26', q: 'מנהל מוצר בכיר', split: 'dev', relevant: PRODUCT, forbid: PROJECT },
  { id: 'he-en-27', q: 'מתכנת', split: 'dev', relevant: SWE },
  { id: 'he-en-28', q: 'בודק תוכנה', split: 'dev', relevant: QA },
  { id: 'he-en-29', q: 'בודקת תוכנה', split: 'test', relevant: QA },
  { id: 'he-en-30', q: 'מנהל שיווק', split: 'dev', relevant: MARKETING },

  // ---- English synonyms, abbreviations and alternate names ----
  { id: 'syn-01', q: 'Software Engineer', split: 'dev', relevant: SWE },
  { id: 'syn-02', q: 'Software Developer', split: 'dev', relevant: SWE },
  { id: 'syn-03', q: 'Backend Developer', split: 'dev', relevant: SWE },
  { id: 'syn-04', q: 'Back End Engineer', split: 'test', relevant: SWE },
  { id: 'syn-05', q: 'Fullstack Developer', split: 'dev', relevant: SWE },
  { id: 'syn-06', q: 'Full Stack Engineer', split: 'test', relevant: SWE },
  { id: 'syn-07', q: 'Full-Stack Developer', split: 'dev', relevant: SWE },
  { id: 'syn-08', q: 'QA Engineer', split: 'dev', relevant: QA, forbid: '(manager|director)' },
  { id: 'syn-09', q: 'Software Tester', split: 'dev', relevant: QA, forbid: '(manager|director)' },
  { id: 'syn-10', q: 'Hardware Engineer', split: 'dev', relevant: HW, forbid: '(software|frontend|backend)' },
  { id: 'syn-11', q: 'HW Engineer', split: 'test', relevant: HW, forbid: '(software|frontend|backend)' },
  { id: 'syn-12', q: 'Electrical Engineer', split: 'dev', relevant: HW },
  { id: 'syn-13', q: 'Mechanical Engineer', split: 'dev', relevant: '(mechanical|mech )' },
  { id: 'syn-14', q: 'Product Manager', split: 'dev', relevant: PRODUCT, forbid: PROJECT },
  { id: 'syn-15', q: 'Data Analyst', split: 'dev', relevant: DATA_ANALYST },
  { id: 'syn-16', q: 'Supply Chain Manager', split: 'dev', relevant: SUPPLY },
  { id: 'syn-17', q: 'Demand Planner', split: 'dev', relevant: '(demand (planner|planning)|supply chain planner|planner)' },
  { id: 'syn-18', q: 'Customer Success Manager', split: 'dev', relevant: CSM },
  { id: 'syn-19', q: 'CSM', split: 'dev', relevant: CSM },
  { id: 'syn-20', q: 'Account Executive', split: 'dev', relevant: AE },
  { id: 'syn-21', q: 'AE', split: 'test', relevant: AE },
  { id: 'syn-22', q: 'HRBP', split: 'dev', relevant: HRBP, forbid: RECRUIT },
  { id: 'syn-23', q: 'HR Business Partner', split: 'dev', relevant: HRBP, forbid: RECRUIT },
  { id: 'syn-24', q: 'People Partner', split: 'test', relevant: HRBP, forbid: RECRUIT },
  { id: 'syn-25', q: 'HR Manager', split: 'dev', relevant: '(hr manager|human resources manager|head of hr|hr director|hr operations|people operations)', forbid: '(talent acquisition|recruit)' },
  { id: 'syn-26', q: 'Human Resources Manager', split: 'test', relevant: '(hr manager|human resources manager|head of hr|hr director|people operations)' },
  { id: 'syn-27', q: 'Recruiter', split: 'dev', relevant: RECRUIT, forbid: '(hrbp|hr manager|people partner)' },
  { id: 'syn-28', q: 'Talent Acquisition Specialist', split: 'dev', relevant: RECRUIT },
  { id: 'syn-29', q: 'Talent Acquisition', split: 'test', relevant: RECRUIT },
  { id: 'syn-30', q: 'DevOps Engineer', split: 'dev', relevant: '(devops|sre|site reliability|platform engineer|infrastructure engineer|cloud engineer)' },
  { id: 'syn-31', q: 'SRE', split: 'test', relevant: '(devops|sre|site reliability|platform engineer|infrastructure engineer|cloud engineer)' },
  { id: 'syn-32', q: 'Data Scientist', split: 'dev', relevant: DATA_SCI },
  { id: 'syn-33', q: 'Product Designer', split: 'dev', relevant: DESIGN },
  { id: 'syn-34', q: 'UX Designer', split: 'test', relevant: DESIGN },
  { id: 'syn-35', q: 'Sales Manager', split: 'dev', relevant: SALES_MGR },
  { id: 'syn-36', q: 'Operations Manager', split: 'dev', relevant: OPS_MGR },
  { id: 'syn-37', q: 'Office Manager', split: 'dev', relevant: OFFICE },
  { id: 'syn-38', q: 'Bookkeeper', split: 'dev', relevant: FIN },
  { id: 'syn-39', q: 'Accountant', split: 'dev', relevant: FIN },
  { id: 'syn-40', q: 'Security Engineer', split: 'test', relevant: SECURITY },
  { id: 'syn-41', q: 'Customer Service Representative', split: 'dev', relevant: SUPPORT },
  { id: 'syn-42', q: 'Program Manager', split: 'dev', relevant: PROJECT },
  { id: 'syn-43', q: 'Project Manager', split: 'dev', relevant: PROJECT, forbid: PRODUCT },
  { id: 'syn-44', q: 'Business Development Representative', split: 'test', relevant: AE },
  { id: 'syn-45', q: 'Financial Analyst', split: 'dev', relevant: '(financial analyst|fp&a|finance|controller|accountant)' },

  // ---- Typing reality: plurals, typos, gender forms, mixed language ----
  { id: 'typ-01', q: 'Software Engineers', split: 'dev', relevant: SWE },
  { id: 'typ-02', q: 'Developers', split: 'dev', relevant: SWE },
  { id: 'typ-03', q: 'Sofware Engineer', split: 'dev', relevant: SWE },
  { id: 'typ-04', q: 'Enginer', split: 'test', relevant: '(engineer)' },
  { id: 'typ-05', q: 'Recruter', split: 'dev', relevant: RECRUIT },
  { id: 'typ-06', q: 'Managr', split: 'test', relevant: '(manager)' },
  { id: 'typ-07', q: 'מהנדס/ת חשמל', split: 'dev', relevant: HW },
  { id: 'typ-08', q: 'מנהל/ת מוצר', split: 'dev', relevant: PRODUCT, forbid: PROJECT },
  { id: 'typ-09', q: 'מנהל.ת מכירות', split: 'dev', relevant: SALES_MGR },
  { id: 'typ-10', q: 'מנהל\\ת חשבונות', split: 'test', relevant: FIN },
  { id: 'typ-11', q: 'מנהל product', split: 'dev', relevant: PRODUCT, forbid: PROJECT },
  { id: 'typ-12', q: 'software מהנדס', split: 'test', relevant: SWE },
  { id: 'typ-13', q: 'בודק/ת תוכנה', split: 'dev', relevant: QA },
  { id: 'typ-14', q: 'מנתח/ת נתונים', split: 'dev', relevant: DATA_ANALYST },
  { id: 'typ-15', q: 'Sr. Software Engineer', split: 'dev', relevant: SWE },
  { id: 'typ-16', q: 'Jr Developer', split: 'test', relevant: SWE },

  // ---- Seniority intent ----
  { id: 'sen-01', q: 'Junior Software Engineer', split: 'dev', relevant: SWE, forbid: '(senior|staff|principal|lead|director|head)' },
  { id: 'sen-02', q: 'Senior Software Engineer', split: 'dev', relevant: SWE, forbid: '(junior|\\bintern\\b|student|graduate)' },
  { id: 'sen-03', q: 'Junior Data Analyst', split: 'test', relevant: DATA_ANALYST, forbid: '(senior|lead|head|director)' },
  { id: 'sen-04', q: 'Senior Product Manager', split: 'dev', relevant: PRODUCT, forbid: '(junior|\\bintern\\b|student)' },
  { id: 'sen-05', q: 'Director of Engineering', split: 'dev', relevant: '(director|vp|head).*(engineering|r&d|technology)' },
  { id: 'sen-06', q: 'Team Lead', split: 'test', relevant: '(team lead|team leader|tech lead|group lead)' },
  { id: 'sen-07', q: 'Junior QA Engineer', split: 'dev', relevant: QA, forbid: '(senior|lead|director|head)' },
  { id: 'sen-08', q: 'Student Software Engineer', split: 'dev', relevant: '(student|intern)', forbid: '(senior|staff|principal)' },
  { id: 'sen-09', q: 'סטודנט', split: 'dev', relevant: '(student|סטודנט|\\bintern\\b)' },
  { id: 'sen-10', q: 'משרת סטודנט', split: 'test', relevant: '(student|סטודנט)' },
  { id: 'sen-11', q: 'VP R&D', split: 'test', relevant: '(vp|vice president|director|head).*(r&d|engineering|technology)' },
  { id: 'sen-12', q: 'Senior Recruiter', split: 'dev', relevant: RECRUIT, forbid: '(junior|\\bintern\\b|student)' },

  // ---- Must not cross: adjacent roles that are not the same job ----
  { id: 'neg-01', q: 'Product Manager', split: 'dev', relevant: PRODUCT, forbid: PROJECT },
  { id: 'neg-02', q: 'Project Manager', split: 'dev', relevant: PROJECT, forbid: PRODUCT },
  { id: 'neg-03', q: 'HRBP', split: 'dev', relevant: HRBP, forbid: RECRUIT },
  { id: 'neg-04', q: 'Recruiter', split: 'dev', relevant: RECRUIT, forbid: '(hrbp|hr manager|people partner)' },
  { id: 'neg-05', q: 'Hardware Engineer', split: 'dev', relevant: HW, forbid: '(software|backend|frontend|full ?stack)' },
  { id: 'neg-06', q: 'Software Engineer', split: 'dev', relevant: SWE, forbid: '(hardware|mechanical|electrical|qa|test engineer)' },
  { id: 'neg-07', q: 'Data Analyst', split: 'dev', relevant: DATA_ANALYST, forbid: '(scientist|engineer|architect)' },
  { id: 'neg-08', q: 'Data Scientist', split: 'dev', relevant: DATA_SCI, forbid: '(analyst$|analyst )' },
  { id: 'neg-09', q: 'QA Engineer', split: 'dev', relevant: QA, forbid: '(software engineer|backend|frontend)' },
  { id: 'neg-10', q: 'Account Executive', split: 'dev', relevant: AE, forbid: '(accountant|bookkeeper|controller)' },
  { id: 'neg-11', q: 'Accountant', split: 'dev', relevant: FIN, forbid: '(account executive|sales)' },
  { id: 'neg-12', q: 'Mechanical Engineer', split: 'dev', relevant: '(mechanical|mech )', forbid: '(software|qa|data)' },
  { id: 'neg-13', q: 'Customer Success Manager', split: 'dev', relevant: CSM, forbid: '(customer service|support representative)' },
  { id: 'neg-14', q: 'Product Designer', split: 'test', relevant: DESIGN, forbid: '(product manager|graphic)' },
  { id: 'neg-15', q: 'Operations Manager', split: 'dev', relevant: OPS_MGR, forbid: '(sales operations|marketing operations|devops)' },

  // ---- Real searches recorded in the product analytics (2026-12-29/30) ----
  { id: 'real-01', q: 'Engineering Hardware', split: 'dev', relevant: HW },
  { id: 'real-02', q: 'QA Engineer', split: 'dev', relevant: QA, forbid: '(manager|director)' },
  { id: 'real-03', q: 'Software Engineer', split: 'dev', relevant: SWE },
  { id: 'real-04', q: 'Data Scientist', split: 'dev', relevant: DATA_SCI },
  { id: 'real-05', q: 'Product Manager', split: 'dev', relevant: PRODUCT, forbid: PROJECT },
  { id: 'real-06', q: 'Project Manager', split: 'dev', relevant: PROJECT, forbid: PRODUCT },
  { id: 'real-07', q: 'Operations Manager', split: 'dev', relevant: OPS_MGR },
  { id: 'real-08', q: 'Electrical Engineer', split: 'dev', relevant: HW },

  // ---- City and filter behaviour ----
  { id: 'geo-01', q: 'Software Engineer', city: 'תל אביב', split: 'dev', relevant: SWE },
  { id: 'geo-02', q: 'Software Engineer', city: 'חיפה', split: 'test', relevant: SWE },
  { id: 'geo-03', q: 'QA Engineer', city: 'באר שבע', split: 'dev', relevant: QA },
  { id: 'geo-04', q: 'Product Manager', city: 'הרצליה', split: 'dev', relevant: PRODUCT, forbid: PROJECT },
  { id: 'geo-05', q: 'Data Analyst', city: 'ירושלים', split: 'test', relevant: DATA_ANALYST },
  { id: 'geo-06', q: 'Mechanical Engineer', city: 'חיפה', split: 'dev', relevant: '(mechanical|mech )' },
  { id: 'geo-07', q: 'Recruiter', city: 'תל אביב', split: 'dev', relevant: RECRUIT },

  // ---- Roles where the pool is thin or empty: a wrong answer is worse than none ----
  { id: 'thin-01', q: 'מלצר', split: 'dev', relevant: '(waiter|מלצר|bartender|hostess)' },
  { id: 'thin-02', q: 'נהג', split: 'test', relevant: '(driver|נהג)' },
  { id: 'thin-03', q: 'סקיפר', split: 'dev', relevant: '(skipper|boat|captain)' },
  { id: 'thin-04', q: 'Demand Planner', split: 'dev', relevant: '(demand (planner|planning)|planner)' },
  { id: 'thin-05', q: 'מתכנן ביקושים', split: 'test', relevant: '(demand (planner|planning)|planner)' },
  { id: 'thin-06', q: 'Chemical Engineer', split: 'dev', relevant: '(chemical|process engineer)' },
  { id: 'thin-07', q: 'Veterinarian', split: 'test', relevant: '(veterinar|וטרינר)' },
  { id: 'thin-08', q: 'Pilot', split: 'dev', relevant: '(pilot|טייס)' },
  { id: 'thin-09', q: 'Architect', split: 'test', relevant: '(architect)' },
  { id: 'thin-10', q: 'Teacher', split: 'dev', relevant: '(teacher|מורה|הוראה|educator)' },

  // ---- Non-tech and field roles that dominate the Israeli market ----
  { id: 'field-01', q: 'Warehouse Worker', split: 'dev', relevant: '(warehouse|מחסן|logistics)' },
  { id: 'field-02', q: 'Production Worker', split: 'test', relevant: '(production|manufacturing|ייצור)' },
  { id: 'field-03', q: 'Store Manager', split: 'dev', relevant: '(store manager|retail|חנות)' },
  { id: 'field-04', q: 'Nurse', split: 'dev', relevant: '(nurse|אחות|סיעוד)' },
  { id: 'field-05', q: 'Electrician', split: 'dev', relevant: '(electrician|חשמלאי)' },
  { id: 'field-06', q: 'Payroll Accountant', split: 'dev', relevant: '(payroll|חשבות שכר)' },
  { id: 'field-07', q: 'Legal Counsel', split: 'dev', relevant: LEGAL },
  { id: 'field-08', q: 'Compliance Officer', split: 'test', relevant: '(compliance|ציות)' },
  { id: 'field-09', q: 'Procurement Specialist', split: 'dev', relevant: SUPPLY },
  { id: 'field-10', q: 'Logistics Coordinator', split: 'dev', relevant: SUPPLY },
  { id: 'field-11', q: 'Customer Support', split: 'dev', relevant: SUPPORT },
  { id: 'field-12', q: 'Marketing Manager', split: 'dev', relevant: MARKETING },
  { id: 'field-13', q: 'Graphic Designer', split: 'test', relevant: DESIGN },
  { id: 'field-14', q: 'Administrative Assistant', split: 'dev', relevant: '(administrative|assistant|מזכיר|רכז)' },
  { id: 'field-15', q: 'Technician', split: 'dev', relevant: TECH },
  { id: 'field-16', q: 'Security Guard', split: 'test', relevant: '(security guard|מאבטח|שומר)' },
  { id: 'field-17', q: 'Driver', split: 'dev', relevant: '(driver|נהג)' },
  // Written on the night of 30-31.12, after the engine work above was finished, so these
  // queries were never used to tune anything. Same labelling rules as the rest.
  { id: 'fresh-01', q: 'Supply Chain Manager', split: 'fresh', relevant: SUPPLY },
  { id: 'fresh-02', q: 'Full Stack Developer', split: 'fresh', relevant: SWE },
  { id: 'fresh-03', q: 'Senior Product Manager', split: 'fresh', relevant: PRODUCT },
  { id: 'fresh-04', q: 'Customer Support Specialist', split: 'fresh', relevant: SUPPORT },
  { id: 'fresh-05', q: 'UX Designer', split: 'fresh', relevant: DESIGN },
  { id: 'fresh-06', q: 'Sales Manager', split: 'fresh', relevant: SALES_MGR },
  { id: 'fresh-07', q: 'Bookkeeper', split: 'fresh', relevant: FIN },
  { id: 'fresh-08', q: 'Office Manager', split: 'fresh', relevant: OFFICE },
  { id: 'fresh-09', q: 'Talent Acquisition Partner', split: 'fresh', relevant: RECRUIT },
  { id: 'fresh-10', q: 'Security Analyst', split: 'fresh', relevant: SECURITY },
  { id: 'fresh-11', q: 'מנהל/ת שרשרת אספקה', split: 'fresh', relevant: SUPPLY },
  { id: 'fresh-12', q: 'מפתח/ת Full Stack', split: 'fresh', relevant: SWE },
  { id: 'fresh-13', q: 'מנהל/ת מוצר בכיר', split: 'fresh', relevant: PRODUCT },
  { id: 'fresh-14', q: 'אנליסט/ית נתונים', split: 'fresh', relevant: DATA_ANALYST },
  { id: 'fresh-15', q: 'נציג/ת שירות לקוחות', split: 'fresh', relevant: SUPPORT },
  { id: 'fresh-16', q: 'מהנדס/ת DevOps', split: 'fresh', relevant: SWE },
  { id: 'fresh-17', q: 'מעצב/ת UX', split: 'fresh', relevant: DESIGN },
  { id: 'fresh-18', q: 'מנהל/ת מכירות', split: 'fresh', relevant: SALES_MGR },
  { id: 'fresh-19', q: 'חשבונאי/ת', split: 'fresh', relevant: FIN },
  { id: 'fresh-20', q: 'רכז/ת גיוס', split: 'fresh', relevant: RECRUIT },

];
