import { ISRAEL_PROFESSIONS, professionBySlug } from './israel-job-professions.ts';

export const SEO_ORIGIN = 'https://carvio-pi.vercel.app';
export const JOBS_HUB = '/israel-jobs';
export type SeoLanguage = 'he' | 'en';
export const seoLanguage = (value: unknown): SeoLanguage => value === 'en' ? 'en' : 'he';
export const jobsUrl = (path: string, lang: SeoLanguage) => `${path}${lang === 'en' ? '?lang=en' : ''}`;
export const jobsAlternates = (path: string, lang: SeoLanguage) => ({
  canonical: SEO_ORIGIN + jobsUrl(path, lang),
  languages: { he: SEO_ORIGIN + path, en: SEO_ORIGIN + jobsUrl(path, 'en') },
});

// Selected across technology, product, data, and customer-facing roles using the validated inventory.
export const HOME_PROFESSIONS = ['software-engineer', 'product-manager', 'customer-success', 'data-analyst', 'devops-engineer', 'product-designer', 'sales', 'marketing-manager'] as const;
const related: Record<string, readonly string[]> = {
  'software-engineer': ['backend-developer', 'frontend-developer', 'full-stack-developer', 'qa-engineer', 'security-researcher'],
  'backend-developer': ['software-engineer', 'full-stack-developer', 'devops-engineer', 'qa-engineer'],
  'frontend-developer': ['software-engineer', 'full-stack-developer', 'product-designer'],
  'full-stack-developer': ['software-engineer', 'frontend-developer', 'backend-developer', 'qa-engineer', 'devops-engineer'],
  'devops-engineer': ['backend-developer', 'software-engineer', 'security-researcher'],
  'qa-engineer': ['software-engineer', 'frontend-developer', 'backend-developer'],
  'data-scientist': ['data-analyst', 'software-engineer', 'backend-developer'],
  'data-analyst': ['data-scientist', 'product-manager', 'finance'],
  'product-manager': ['product-designer', 'data-analyst', 'marketing-manager', 'customer-success', 'data-scientist'],
  'product-designer': ['product-manager', 'frontend-developer', 'data-analyst'],
  'security-researcher': ['devops-engineer', 'software-engineer', 'backend-developer'],
  'legal-counsel': ['finance', 'hr-business-partner', 'security-researcher'],
  'hr-business-partner': ['legal-counsel', 'finance', 'data-analyst'],
  'marketing-manager': ['sales', 'product-manager', 'data-analyst', 'data-scientist', 'product-designer'],
  'customer-success': ['sales', 'product-manager', 'marketing-manager', 'hr-business-partner', 'legal-counsel'],
  sales: ['customer-success', 'marketing-manager', 'finance', 'legal-counsel'],
  finance: ['data-analyst', 'legal-counsel', 'sales', 'hr-business-partner'],
};
export const relatedProfessions = (slug: string) => (related[slug] ?? []).flatMap(key => professionBySlug(key) ?? []);
export const directoryProfessions = (featured: boolean) => featured ? HOME_PROFESSIONS.flatMap(slug => professionBySlug(slug) ?? []) : ISRAEL_PROFESSIONS;

export type PilotCopy = { title: string; description: string; heading: string; intro: string; question: string; answer: string };
export const PILOT_COPY: Partial<Record<string, Record<SeoLanguage, PilotCopy>>> = {
  'software-engineer': {
    he: { title: 'משרות פיתוח תוכנה בישראל | CARVIO', description: 'עיינו במשרות פיתוח תוכנה בישראל לפי חברה ומיקום, ובדקו את המשרה באתר המעסיק. אפשר להמשיך גם ללוחות Backend, Frontend ו־Full Stack.', heading: 'משרות פיתוח תוכנה בישראל', intro: 'התחילו מסוג הפיתוח שמתאים לכם: פיתוח בצד השרת, בממשק או במערכות משובצות. גם כשכותרת המשרה זהה, כדאי להשוות בין תחומי האחריות, רמת הניסיון ומיקום הצוות לפני ששולחים קורות חיים.', question: 'האם כדאי לחפש גם לפי שם ההתמחות?', answer: 'כן. אם אתם מחפשים בעיקר צד שרת או ממשקי משתמש, המשיכו לדף המקצוע המתאים. במודעה המקורית בדקו באיזה חלק של המערכת הצוות עובד ובאילו טכנולוגיות הוא משתמש.' },
    en: { title: 'Software Engineer Jobs in Israel | CARVIO', description: 'Browse software engineering roles in Israel by employer and location. Check the original listing or narrow your search to Backend, Frontend or Full Stack.', heading: 'Software engineering jobs in Israel', intro: 'Start with the kind of software you want to build: services, interfaces or embedded systems. Two listings with the same title can cover different parts of a system, so compare team scope, seniority and location before applying.', question: 'Should I search by specialization too?', answer: 'Yes. If you mainly build server-side services or user interfaces, use the related profession links. Check the original listing for the part of the system and the technology the team works on.' },
  },
  'product-manager': {
    he: { title: 'משרות ניהול מוצר בישראל | CARVIO', description: 'מצאו משרות ניהול מוצר בישראל לפי חברה ומיקום. בדקו איזה מוצר ולקוחות התפקיד משרת והגישו דרך המודעה המקורית של המעסיק.', heading: 'משרות ניהול מוצר בישראל', intro: 'כותרת של מנהל או מנהלת מוצר לא תמיד מספרת על מה תהיו אחראים. במודעות בישראל חפשו אם מדובר במוצר ללקוחות, בפלטפורמה פנימית או בתחום צמיחה, ומה תידרשו להוביל עם צוותי הפיתוח והעיצוב.', question: 'איך משווים בין שתי משרות עם אותה כותרת?', answer: 'בדקו מי משתמש במוצר, אילו החלטות תקבלו בעצמכם, ואיך מודדים הצלחה. שלושת הפרטים האלה יעזרו לכם לבחור איזה ניסיון להציג בהגשה.' },
    en: { title: 'Product Manager Jobs in Israel | CARVIO', description: 'Compare product management jobs in Israel by company and location. Look for the product scope and customer type, then apply through the employer’s listing.', heading: 'Product management jobs in Israel', intro: 'A Product Manager title does not tell you what you will own. As you browse roles in Israel, look for a customer product, an internal platform or a growth area, and check what you would lead with engineering and design.', question: 'How do I compare two roles with the same title?', answer: 'Look for who uses the product, which decisions you would own and how success is measured. Use those details to decide which experience to cite when you apply.' },
  },
  'customer-success': {
    he: { title: 'משרות Customer Success בישראל | CARVIO', description: 'עיינו במשרות הצלחת לקוחות בישראל. השוו בין תפקידי ניהול לקוחות, הטמעה ועבודה טכנית, ופתחו את המודעות באתרי המעסיקים.', heading: 'משרות הצלחת לקוחות בישראל', intro: 'בתפקידי Customer Success בישראל, בדקו אם עיקר העבודה הוא קליטת לקוחות, הרחבת שימוש במוצר או טיפול טכני. אם התפקיד פונה ללקוחות בחו״ל, שימו לב לשפות העבודה ולשעות החפיפה המבוקשות במודעה.', question: 'האם התפקיד כולל גם מכירות?', answer: 'לפעמים. בדקו מי אחראי לחידושי חוזים או להרחבת חשבונות, והאם התפקיד נמדד לפי אימוץ המוצר, שימור לקוחות או הכנסות.' },
    en: { title: 'Customer Success Jobs in Israel | CARVIO', description: 'Explore Customer Success roles in Israel, from account adoption to technical onboarding. Compare employers and locations, then open the original listing.', heading: 'Customer Success jobs in Israel', intro: 'Check whether a Customer Success role in Israel focuses on onboarding, adoption or technical problem-solving. For roles supporting customers abroad, read the listing for working languages and any required overlap with customer time zones.', question: 'Does Customer Success include sales?', answer: 'Sometimes. Check who owns renewals and account expansion, and whether the role is measured by product adoption, retention or revenue.' },
  },
  'data-analyst': {
    he: { title: 'משרות Data Analyst בישראל | CARVIO', description: 'חפשו משרות אנליסט דאטה בישראל לפי חברה ומיקום. השוו בין תחומי האנליזה ובדקו דרישות SQL, דשבורדים וניסויים במודעה המקורית.', heading: 'משרות אנליסטים ואנליסטיות דאטה בישראל', intro: 'תפקידי Data Analyst בישראל יכולים להתמקד במוצר, בשיווק, בכספים או בתפעול. חפשו מה הצוות מנסה להחליט בעזרת הנתונים, והאם תידרשו לכתוב שאילתות, לתחזק דשבורדים או לנתח ניסויים.', question: 'מה כדאי להדגיש בהגשה?', answer: 'בחרו דוגמה שבה הנתונים שינו החלטה: מה שאלתם, איך בדקתם את איכות הנתונים, ומה הצוות עשה בעקבות התוצאה. התאימו את הדוגמה לסוג האנליזה במודעה.' },
    en: { title: 'Data Analyst Jobs in Israel | CARVIO', description: 'Find Data Analyst jobs in Israel by employer and location. Compare analytics specialties and check each original listing for SQL, reporting or experiment work.', heading: 'Data Analyst jobs in Israel', intro: 'Data Analyst roles in Israel can sit in product, marketing, finance or operations. Look for the decisions the team wants to make with data and whether you would write queries, maintain dashboards or analyze experiments.', question: 'What should I highlight when I apply?', answer: 'Pick an example where the data changed a decision. Explain the question, how you checked the data and what the team did next. Choose an example that fits the listing.' },
  },
  'product-designer': {
    he: { title: 'משרות מעצב מוצר (Product Designer, UX/UI) בישראל | CARVIO', description: 'חפשו משרות עיצוב מוצר בישראל לפי מעסיק ומיקום. השוו תחומי אחריות ב־UX/UI ובדקו מה להציג בתיק העבודות לפני ההגשה.', heading: 'משרות עיצוב מוצר (UX/UI) בישראל', intro: 'גם כששתי מודעות משתמשות בכותרת מעצב או מעצבת מוצר, אחת עשויה להתמקד במחקר ובאפיון והשנייה בעיצוב ממשק ובספריית רכיבים. בדקו אם תובילו תהליך מקצה לקצה, באיזה שלב נמצא המוצר ועם מי תעבדו.', question: 'מה כדאי להראות בתיק העבודות למשרת עיצוב מוצר?', answer: 'בחרו פרויקט שדומה לסוג הבעיה שהחברה מתארת. הסבירו מי השתמש במוצר, מה שיניתם בעקבות משוב, מה היה החלק שלכם ואיך ידעתם שהפתרון עבד.' },
    en: { title: 'Product Designer & UX/UI Jobs in Israel | CARVIO', description: 'Browse Product Designer jobs in Israel by employer and location. Compare UX/UI responsibilities and check what each role asks for in a portfolio.', heading: 'Product Designer and UX/UI jobs in Israel', intro: 'Two Product Designer listings can have very different scopes: one may focus on research and interaction design, another on interfaces and design systems. Check what you would own from start to finish, the stage of the product and who you would work with.', question: 'What should I show in my Product Designer portfolio?', answer: 'Pick one project with a problem like the one in the listing. Explain who used the product, what changed after feedback, what you contributed and how you knew the design worked.' },
  },
};

export const snapshotBoardKey = (id: string) => id.split(':').slice(0, 2).join(':');
