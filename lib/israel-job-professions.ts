// Public profession landing pages built from the Israel jobs index. Each page lists real open jobs only.
// `role` is the search term passed to searchIsraelJobs (its synonym families add Hebrew and related titles).
export type Profession = { slug: string; he: string; en: string; role: string };
export const ISRAEL_PROFESSIONS: readonly Profession[] = [
  { slug: 'software-engineer', he: 'מפתח/ת תוכנה', en: 'Software Engineer', role: 'Software Engineer' },
  { slug: 'backend-developer', he: 'מפתח/ת Backend', en: 'Backend Developer', role: 'Backend Developer' },
  { slug: 'frontend-developer', he: 'מפתח/ת Frontend', en: 'Frontend Developer', role: 'Frontend Developer' },
  { slug: 'full-stack-developer', he: 'מפתח/ת Full Stack', en: 'Full Stack Developer', role: 'Full Stack Developer' },
  { slug: 'devops-engineer', he: 'מהנדס/ת DevOps', en: 'DevOps Engineer', role: 'DevOps Engineer' },
  { slug: 'qa-engineer', he: 'בודק/ת תוכנה QA', en: 'QA Engineer', role: 'QA Engineer' },
  { slug: 'data-scientist', he: 'מדען/ית נתונים', en: 'Data Scientist', role: 'Data Scientist' },
  { slug: 'data-analyst', he: 'אנליסט/ית דאטה', en: 'Data Analyst', role: 'Data Analyst' },
  { slug: 'product-manager', he: 'מנהל/ת מוצר', en: 'Product Manager', role: 'Product Manager' },
  { slug: 'product-designer', he: 'מעצב/ת מוצר UX/UI', en: 'Product Designer', role: 'Product Designer' },
  { slug: 'security-researcher', he: 'חוקר/ת סייבר ואבטחת מידע', en: 'Security Researcher', role: 'Security' },
  { slug: 'legal-counsel', he: 'יועץ/ת משפטי/ת', en: 'Legal Counsel', role: 'יועץ משפטי' },
  { slug: 'hr-business-partner', he: 'שותף/ה עסקי/ת משאבי אנוש', en: 'HR Business Partner', role: 'HRBP' },
  { slug: 'marketing-manager', he: 'מנהל/ת שיווק', en: 'Marketing Manager', role: 'Marketing Manager' },
  { slug: 'customer-success', he: 'הצלחת לקוחות', en: 'Customer Success', role: 'Customer Success' },
  { slug: 'sales', he: 'מכירות ופיתוח עסקי', en: 'Sales and Business Development', role: 'Sales' },
  { slug: 'finance', he: 'כספים וחשבונאות', en: 'Finance', role: 'Finance' },
];
export const professionBySlug = (slug: string) => ISRAEL_PROFESSIONS.find(p => p.slug === slug);
