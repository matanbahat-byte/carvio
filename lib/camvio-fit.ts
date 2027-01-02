// An experience threshold is a search signal, not a claim that a particular person qualifies.
export type CampusSignal = { basis: string; source: '' | 'ats' | 'title' | 'description' };

// The same decision as campusSignal, but it also records what decided it, so the
// coverage of the student view can be audited by source instead of taken on trust.
export function campusSignalDetail(title:string,level?:string,description=''):CampusSignal {
 const d=description.replace(/&lt;/gi,'<').replace(/&gt;/gi,'>').replace(/<[^>]*>/g,' ').replace(/&(?:amp;)?(?:nbsp|ndash|mdash|#160);/gi,' ').replace(/\s+/g,' ');
 const student=/\b(interns?|internships?|co-op|college aide|apprentice|trainee)\b/i.test(title);
 if(!student&&/\b(manager|supervisor|senior|director|principal|physician|chief|sr|II|III|lead|vp|staff engineer|president|head of)\b/i.test(title)&&!/\bjunior\b/i.test(title))return {basis:'',source:''};
 if(!student&&/\b(?:[3-9]|\d{2}|three|four|five|six|seven|eight|nine|ten)(?:\+|\s*[-–]\s*\d+)?\s*(?:years?|yrs?)\b.{0,50}\b(?:experience|working|in a|in the)\b/i.test(d.replace(/\b[012]\s*(?:-|–|to)\s*\d+/gi,'2')))return {basis:'',source:''};
 if(student)return {basis:'Student / training',source:'title'};
 if(level==='Student')return {basis:'Student / training',source:'ats'};
 if(level==='Entry-Level'||/\b(graduates?|new grad|recent grad|early career|college grad|entry[- ]level|class of 2027|junior)\b/i.test(title))
  return {basis:'Entry / graduate',source:level?'ats':'title'};
 if(level)return {basis:'',source:''};
 if(/\b(?:new|recent) (?:college |university )?graduates? (?:are )?(?:encouraged|welcome)|\bno (?:prior |previous )?(?:work |professional )?experience (?:is )?(?:necessary|required)/i.test(d))
  return {basis:'Graduate welcome',source:'description'};
 const m=d.match(/\b(0|1|2|one|two)(?:\s*(?:\+|[-–]|to)\s*(?:[1-5])?)?\s*(?:years?|yrs?)\b(?:(?![.;]).){0,45}?\b(?:experience|working in)\b/i);
 if(m)return {basis:'Experience minimum: '+(new Map([['one','1'],['two','2']]).get(m[1].toLowerCase())||m[1])+'y',source:'description'};
 return {basis:'',source:''};
}

export function campusSignal(title:string,level?:string,description=''){
 return campusSignalDetail(title,level,description).basis;
}

// ── Eligibility classes (brief §9) ───────────────────────────────────────────
// A job only lands in a class its own data supports. Nothing is promoted to
// "student fit" because its title contains "Analyst".
export type CamvioLevel = 'A' | 'B' | 'C' | 'D' | 'E';

export const CAMVIO_LEVELS: Record<CamvioLevel, {label:string; note:string}> = {
 A: {label:'Internship / student', note:'Internship, co-op, trainee or student programme'},
 B: {label:'New graduate', note:'Graduate programme, or no experience required'},
 C: {label:'Entry level', note:'Up to 1 year of experience'},
 D: {label:'Early career', note:'Up to 2 years of experience'},
 E: {label:'Eligibility not confirmed', note:'The listing does not state an experience level'},
};

// What a student reads on a card. The internal basis string ("Entry / graduate")
// is the rule that classified the role, not a label for a person.
export function camvioLevelLabel(level: CamvioLevel): string {
 return level === 'A' ? 'Internship' : level === 'B' ? 'New grad' : level === 'C' ? 'Entry level (1 year)' : level === 'D' ? 'Up to 2 years' : 'Level not stated';
}

export function camvioLevel(job:{basis?:string; early?:boolean}): CamvioLevel {
 const basis=(job.basis||'').trim();
 if(basis==='Student / training') return 'A';
 if(basis==='Entry / graduate'||basis==='Graduate welcome'||basis==='Experience minimum: 0y') return 'B';
 if(basis==='Experience minimum: 1y') return 'C';
 if(basis==='Experience minimum: 2y') return 'D';
 return 'E';
}

// The entry-level view is A-C. A listing that states two years of experience is
// not an entry-level role, and E states nothing at all, so neither is counted as
// verified student inventory nor shown in the default student search.
export const CAMVIO_ENTRY_LEVELS: CamvioLevel[] = ['A', 'B', 'C'];

export function isEntryLevel(level: CamvioLevel): boolean {
 return CAMVIO_ENTRY_LEVELS.includes(level);
}

export function countsAsVerifiedEarly(job:{basis?:string; early?:boolean}): boolean {
 return isEntryLevel(camvioLevel(job));
}

// ── Degree to role mapping (brief §7) ────────────────────────────────────────
// Deterministic keyword rules. No paid model, no network call: the same degree
// always produces the same role families and the same ranking.
export type DegreeFamily = {
 key: string;
 label: string;
 roles: string[];
 tracks: string[];
 title: RegExp;
};

const family = (key:string, label:string, roles:string[], tracks:string[], title:string):DegreeFamily =>
 ({key, label, roles, tracks, title:new RegExp(title,'i')});

export const DEGREE_FAMILIES: DegreeFamily[] = [
 family('computer-science','Computer Science',
  ['Software Engineer','QA Engineer','Data Analyst','Cybersecurity Analyst','IT Support','Junior Developer'],
  ['Software & IT','Data & analytics'],
  'software|developer|engineer(?:ing)? (?:intern|i\\b)|qa\\b|quality assurance|cyber|security|information technology|\\bit\\b|help ?desk|desktop support|full.?stack|backend|front.?end|platform|devops|site reliability|data engineer'),
 family('data-science','Data Science',
  ['Data Analyst','Data Scientist','Machine Learning Engineer','Business Intelligence Analyst','Research Assistant'],
  ['Data & analytics','Software & IT'],
  'data|analytics|analyst|machine learning|\\bml\\b|business intelligence|statistic|research'),
 family('business-administration','Business Administration',
  ['Business Analyst','Operations Coordinator','Management Trainee','Project Coordinator'],
  ['Business & sales','HR & administration','Supply chain & operations'],
  'business|operations|management trainee|project coordinator|program coordinator|rotational|general manager|strategy'),
 family('finance','Finance',
  ['Financial Analyst','Credit Analyst','Risk Analyst','Investment Banking Analyst'],
  ['Finance & accounting'],
  'financial|finance|credit|risk|investment|banking|treasury|capital markets|equity|portfolio|underwrit|fp&a|valuation'),
 family('accounting','Accounting',
  ['Junior Accountant','Audit Associate','Tax Associate','Bookkeeper'],
  ['Finance & accounting'],
  'account|audit|tax\\b|bookkeep|payroll|controller'),
 family('marketing','Marketing',
  ['Marketing Coordinator','Digital Marketing Assistant','Social Media Coordinator','CRM Associate'],
  ['Marketing & communications','Business & sales'],
  'marketing|digital marketing|social media|brand|crm|content|communications|copywrit|advertis|growth'),
 family('psychology','Psychology',
  ['HR Coordinator','Recruiting Coordinator','Research Assistant','Behavioral Health Assistant'],
  ['HR & administration','Healthcare & social services','Education'],
  'human resources|recruit|talent|people|behavioral|mental health|social work|counsel|research assistant|case manag'),
 family('supply-chain','Supply Chain',
  ['Supply Chain Analyst','Demand Planning Assistant','Logistics Coordinator','Procurement Associate'],
  ['Supply chain & operations'],
  'supply chain|demand planning|logistic|procurement|sourcing|inventory|fulfillment|warehouse|transportation|buyer|planner'),
 family('engineering','Engineering',
  ['Junior Engineer','Quality Engineer','Manufacturing Engineer','Project Engineer'],
  ['Engineering & science'],
  'engineer|engineering|manufactur|mechanical|civil|electrical|industrial|quality engineer|field engineer|construction|design engineer'),
 family('economics','Economics',
  ['Economic Analyst','Research Analyst','Pricing Analyst','Policy Analyst'],
  ['Finance & accounting','Data & analytics','Law & public policy'],
  'econom|research analyst|pricing|policy analyst|quantitative'),
 family('communications','Communications',
  ['Communications Coordinator','Public Relations Assistant','Content Writer','Media Assistant'],
  ['Marketing & communications'],
  'communications|public relations|\\bpr\\b|media|writer|editor|journalis|social media'),
 family('education','Education',
  ['Teaching Assistant','Tutor','Education Coordinator','Program Assistant'],
  ['Education'],
  'teacher|teaching|tutor|education|instructor|school|academic'),
 family('healthcare','Healthcare',
  ['Patient Coordinator','Clinical Assistant','Health Services Assistant','Medical Administrative Assistant'],
  ['Healthcare & social services'],
  'patient|clinical|medical|health|nurs|pharmacy|care coordinator|therapist'),
 family('biology','Biology',
  ['Research Assistant','Laboratory Technician','Quality Control Associate'],
  ['Engineering & science','Healthcare & social services'],
  'biolog|laboratory|lab technician|research associate|microbiolog|biochem|quality control'),
 family('chemistry','Chemistry',
  ['Laboratory Technician','Quality Control Associate','Research Assistant'],
  ['Engineering & science'],
  'chemist|chemistry|laboratory|quality control|analytical'),
 family('mathematics','Mathematics',
  ['Data Analyst','Actuarial Analyst','Research Assistant'],
  ['Data & analytics','Finance & accounting'],
  'analyst|actuar|quantitative|research|data'),
 family('statistics','Statistics',
  ['Statistical Analyst','Data Analyst','Biostatistician'],
  ['Data & analytics'],
  'statistic|analyst|data|biostat'),
 family('public-policy','Public Policy',
  ['Policy Analyst','Program Coordinator','Government Affairs Assistant'],
  ['Law & public policy'],
  'policy|government|public affairs|program coordinator|regulatory|legislative'),
 family('social-sciences','Social Sciences',
  ['Research Assistant','Case Manager','Community Outreach Coordinator'],
  ['Healthcare & social services','Education','Law & public policy'],
  'research|case manag|community|outreach|social services'),
 family('graphic-design','Graphic Design',
  ['Graphic Designer','Junior Designer','Creative Assistant'],
  ['Marketing & communications'],
  'design|creative|visual|ux|ui\\b'),
 family('architecture','Architecture',
  ['Architectural Designer','Junior Architect','Drafting Technician'],
  ['Engineering & science'],
  'architect|drafting|designer'),
 family('legal-support','Legal Support',
  ['Paralegal','Legal Assistant','Contracts Assistant'],
  ['Law & public policy'],
  'paralegal|legal|contracts|litigation|compliance'),
];

export function degreeFamily(key:string): DegreeFamily | undefined {
 return DEGREE_FAMILIES.find(f=>f.key===key);
}

// A license or an advanced degree can be a hard gate. When the listing says so,
// the job is not shown as a full match for a bachelor's graduate.
export function requiresAdvancedCredential(title:string): boolean {
 return /\b(licensed|licensure|r\.?n\b|registered nurse|nurse practitioner|physician|attorney|esq|cpa required|pe license|pharmacist|clinical psychologist|lmsw|lcs\w)\b/i.test(title);
}

export type DegreeMatch = {score:number; reason:string};

export function degreeMatch(
 job:{title:string; track:string; basis?:string; early?:boolean},
 degreeKey:string,
): DegreeMatch {
 const family=degreeFamily(degreeKey);
 if(!family) return {score:0, reason:'unknown degree'};
 if(requiresAdvancedCredential(job.title) && job.basis!=='Student / training') return {score:0, reason:'professional licence or advanced degree required'};
 if(family.title.test(job.title)) return {score:3, reason:'job title is in this field'};
 if(family.tracks.includes(job.track)) return {score:2, reason:'job family is related to this degree'};
 return {score:0, reason:'no relation found'};
}

export function degreeKeysForTrack(track:string): string[] {
 return DEGREE_FAMILIES.filter(f=>f.tracks.includes(track)).map(f=>f.key);
}
