// Aggregates for the home page charts. Everything is counted from the committed Israel jobs index:
// each job is placed in at most one sector (first matching profession) and one city. Nothing is estimated.
import type { IsraelJobsIndex } from './israel-jobs-index.ts';

export type SectorDef = { id: string; he: string; en: string; pattern: RegExp };
// Rule-based on the job title only, first match wins. Titles that match no rule are counted as "other", never hidden.
export const SECTORS: readonly SectorDef[] = [
  { id: 'security', he: 'סייבר ואבטחה', en: 'Cyber and security', pattern: /\b(security|cyber|appsec|infosec|threat|vulnerability|fraud|ciso|grc)\b|אבטחת מידע|סייבר/ },
  { id: 'marketing', he: 'שיווק', en: 'Marketing', pattern: /\b(marketing|content|growth|seo|demand gen|communications|campaign|pmm|brand)\b|שיווק/ },
  { id: 'product', he: 'מוצר ועיצוב', en: 'Product and design', pattern: /\b(product (manager|owner|designer|lead|operations)|ux|ui|designer|graphic|creative)\b|מוצר|מעצב/ },
  { id: 'engineering', he: 'פיתוח והנדסה', en: 'Engineering', pattern: /\b(engineer|engineering|developer|software|devops|devsecops|sre|architect|qa|firmware|hardware|embedded|fullstack|full stack|backend|back end|frontend|front end|programmer|tech lead|platform|infrastructure|sdet|automation|mobile|ios|android|reliability|cloud|network|systems?|mechanical|electrical|fpga|asic|vlsi|optics|dba|r d|development)\b|מהנדס|מפתח/ },
  { id: 'data', he: 'דאטה ובינה מלאכותית', en: 'Data and AI', pattern: /\b(data|machine learning|ml|mlops|ai|llm|nlp|scientist|analytics|algorithm|algorithms|computer vision|deep learning|researcher|analyst|bi)\b|נתונים/ },
  { id: 'revenue', he: 'מכירות ולקוחות', en: 'Sales and customers', pattern: /\b(sales|account executive|account manager|customer|support|success|business development|sdr|bdr|partner|partnerships|solutions|presales|implementation|onboarding|csm|alliances)\b|מכירות|שירות לקוחות|לקוחות/ },
  { id: 'corporate', he: 'כספים, משפטים ואנשים', en: 'Finance, legal and people', pattern: /\b(finance|financial|accountant|accounting|accounts|controller|legal|counsel|attorney|hr|people|recruiter|recruiting|talent|operations|procurement|payroll|office|admin|administrative|compliance|tax|treasury|supply|logistics|paralegal|pricing)\b|חשב|כספים|משפט|גיוס/ },
];
export const OTHER_SECTOR = 'other';
export type CityDef = { id: string; he: string; en: string; terms: string[] };
export const CITIES: readonly CityDef[] = [
  { id: 'tlv', he: 'תל אביב', en: 'Tel Aviv', terms: ['tel aviv', 'תל אביב'] },
  { id: 'hrz', he: 'הרצליה', en: 'Herzliya', terms: ['herzliya', 'hertzliya', 'hertzelia', 'הרצליה'] },
  { id: 'rg', he: 'רמת גן', en: 'Ramat Gan', terms: ['ramat gan', 'רמת גן'] },
  { id: 'jlm', he: 'ירושלים', en: 'Jerusalem', terms: ['jerusalem', 'ירושלים'] },
  { id: 'hfa', he: 'חיפה', en: 'Haifa', terms: ['haifa', 'חיפה'] },
];
const norm = (s: string) => ` ${s.normalize('NFKC').toLowerCase().replace(/[^\p{L}\p{N}]+/gu, ' ').trim()} `;
const cityOf = (location: string) => { const n = norm(location); return CITIES.find(c => c.terms.some(t => n.includes(norm(t))))?.id ?? null; };

export type MarketStats = {
  generatedAt: string; totalJobs: number; classified: number; companies: number;
  sectors: { id: string; count: number; pct: number }[];
  heat: { sector: string; total: number; cells: { city: string; count: number; pct: number }[] }[];
  citySpecified: number; cityShare: { city: string; pct: number }[];
};
export function marketStats(index: IsraelJobsIndex): MarketStats {
  const byId = new Map(index.jobs.map(j => [j.id, j]));
  const owner = new Map<string, string>();
  for (const j of index.jobs) { const t = norm(j.title); owner.set(j.id, SECTORS.find(x => x.pattern.test(t))?.id ?? OTHER_SECTOR); }
  const classified = [...owner.values()].filter(v => v !== OTHER_SECTOR).length;
  const sectors = [...SECTORS.map(s => s.id), OTHER_SECTOR].map(id => ({ id, count: [...owner.values()].filter(v => v === id).length })).map(s => ({ ...s, pct: index.jobs.length ? s.count / index.jobs.length * 100 : 0 })).sort((a, b) => (a.id === OTHER_SECTOR ? 1 : b.id === OTHER_SECTOR ? -1 : b.count - a.count));
  const heat = sectors.filter(s => s.id !== OTHER_SECTOR).map(s => {
    const ids = [...owner].filter(([, sec]) => sec === s.id).map(([id]) => id);
    const spec = ids.filter(id => cityOf(byId.get(id)!.location)).length;
    return { sector: s.id, total: ids.length, cells: CITIES.map(c => { const count = ids.filter(id => cityOf(byId.get(id)!.location) === c.id).length; return { city: c.id, count, pct: spec ? count / spec * 100 : 0 }; }) };
  });
  const cityCounts = CITIES.map(c => ({ city: c.id, n: index.jobs.filter(j => cityOf(j.location) === c.id).length }));
  const citySpecified = index.jobs.filter(j => cityOf(j.location)).length;
  return { generatedAt: index.generatedAt, totalJobs: index.jobs.length, classified, companies: index.companyCount, sectors, heat, citySpecified, cityShare: cityCounts.map(c => ({ city: c.city, pct: citySpecified ? c.n / citySpecified * 100 : 0 })) };
}
