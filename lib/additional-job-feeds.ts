import type { IndexedJob } from './israel-jobs-index.ts';

const sites = {
  amdocs: ['jobs.amdocs.com','amdocs.com','Amdocs','jobs.amdocs.com'],
  nvidia: ['nvidia.eightfold.ai','nvidia.com','NVIDIA','jobs.nvidia.com'],
  microsoft: ['apply.careers.microsoft.com','microsoft.com','Microsoft','apply.careers.microsoft.com'],
  qualcomm: ['careers.qualcomm.com','qualcomm.com','Qualcomm','careers.qualcomm.com'],
} as const;
type Row = Record<string, unknown>;
const str = (s: unknown) => typeof s === 'string' ? s.trim() : '';
const row = (x: unknown): Row => x && typeof x === 'object' ? x as Row : {};
const site = (t: string) => Object.hasOwn(sites,t) ? sites[t as keyof typeof sites] : null;
export function endpoint(key: string, offset = 0) {
  if (key === 'elbit:systems') return 'https://elbitsystemscareer.com/cron/jobs.json';
  const [p,t] = key.split(':');
  if (!/^[a-z0-9_-]+$/i.test(t)) throw Error('Invalid board');
  if (p === 'workable') return 'https://apply.workable.com/api/v1/widget/accounts/'+t;
  if (p === 'smart') return 'https://api.smartrecruiters.com/v1/companies/'+t+'/postings?country=il&limit=100&offset='+offset;
  if (key === 'amazon:amazon') return 'https://www.amazon.jobs/en/search.json?offset='+offset+'&result_limit=100&country=ISR';
  const s = site(t);
  if (p !== 'eightfold' || !s) throw Error('Unknown board');
  return 'https://'+s[0]+'/api/pcsx/search?domain='+s[1]+'&query=&location=Israel&start='+offset+'&sort_by=relevance';
}
export function parseFeed(key: string, payload: unknown) {
  if (key === 'elbit:systems') return elbitJobs(payload);
  const [provider,t] = key.split(':') as [IndexedJob['provider'],string];
  const s = site(t);
  const data = row(provider === 'eightfold' ? row(payload).data : payload);
  const records = data.jobs ?? data.positions ?? data.content;
  if (!Array.isArray(records)) throw Error('Invalid feed');
  const jobs: IndexedJob[] = [];
  for (const item of records) {
    const j = row(item);
    let id = '', url = '', company = '', city = '', title = str(j.title), date = '';
    if (provider === 'workable' && j.country === 'Israel') {
      id = str(j.shortcode);
      if (!/^[A-Z0-9]+$/.test(id) || j.url !== 'https://apply.workable.com/j/'+id) continue;
      company = str(data.name); city = str(j.city); url = str(j.url); date = str(j.published_on);
    } else if (provider === 'smart' && row(j.location).country === 'il') {
      id = str(j.id);
      if (!/^\d+$/.test(id) || row(j.company).identifier !== t) continue;
      company = str(row(j.company).name); city = str(row(j.location).city); title = str(j.name);
      url = 'https://jobs.smartrecruiters.com/'+t+'/'+id; date = str(j.releasedDate);
    } else if (provider === 'amazon' && j.country_code === 'ISR') {
      id = str(j.id_icims);
      if (!/^\d+$/.test(id) || !str(j.job_path).startsWith('/en/jobs/'+id+'/') || !/^\/en\/jobs\/\d+\/[\w-]+$/.test(str(j.job_path))) continue;
      company = 'Amazon'; city = str(j.location).replace(/^IL, */,''); date = str(j.posted_date);
      url = 'https://www.amazon.jobs'+j.job_path;
    } else if (provider === 'eightfold' && s && Array.isArray(j.locations)) {
      const places: string[] = j.locations.map(str).map(x => t === 'amdocs' && /^(Israel- RAANANA [(]Amdocs Site[)]|Raanana,Israel)$/i.test(x) ? 'Raanana, Israel' : x).filter(x => /(^|, )Israel(,|$)/.test(x));
      if (!places.length || !Number.isSafeInteger(j.id) || j.positionUrl !== '/careers/job/'+j.id) continue;
      id = str(j.displayJobId);
      if (!/^[\w-]+$/.test(id)) continue;
      city = [...new Set(places.flatMap(x => x.split(', ').filter((v:string) => v !== 'Israel' && v !== 'Multiple Locations' && !v.endsWith(' District'))))].join(', ');
      url = 'https://'+s[3]+j.positionUrl; company = s[2]; title = str(j.name);
      if (typeof j.postedTs === 'number' && j.postedTs > 0 && j.postedTs < 1e10) date = new Date(j.postedTs*1000).toISOString();
    }
    const ms = Date.parse(date);
    if (!id || !company || !title || !url || !Number.isFinite(ms) || ms > Date.now() || ms < Date.now()-365*86400000) continue;
    if (/talent pool|general application|future opportunities|open application|talent community/i.test(title)) continue;
    jobs.push({id:key+':'+id, url, title, company, provider, location:city ? city+', Israel' : 'Israel',postedAt:new Date(ms).toISOString()});
  }
  return {jobs, size:records.length, total:Number(data.totalFound ?? data.hits ?? data.count ?? records.length)};
}

export async function verifyFeedJob(job: IndexedJob) {
  const [p,t,id] = job.id.split(':');
  const key = p+':'+t;
  const options = { cache:'no-store', redirect:'error', signal:AbortSignal.timeout(8500) } as const;
  let url = endpoint(key);
  const s = site(t);
  if (p === 'eightfold' && s) {
    const pos = new URL(job.url).pathname.split('/').pop();
    if (!pos || !/^\d+$/.test(pos) || job.url !== 'https://'+s[3]+'/careers/job/'+pos) return false;
    url = 'https://'+s[0]+'/api/pcsx/position_details?domain='+s[1]+'&position_id='+pos;
  } else if (p === 'smart') {
    if (!/^\d+$/.test(id)) return false;
    url = url.split('?')[0]+'/'+id;
  } else if (p === 'amazon') {
    if (!/^\d+$/.test(id) || !job.url.startsWith('https://www.amazon.jobs/en/jobs/'+id+'/') || !/^\/en\/jobs\/\d+\/[\w-]+$/.test(new URL(job.url).pathname)) return false;
    url = job.url;
  }
  const res = await fetch(url,options);
  if (res.status === 404 || res.status === 410) return false;
  if (!res.ok) throw Error('Feed unavailable');
  if (p === 'amazon') return (await res.text()).includes('/applicant/jobs/'+id+'/apply');
  const json = await res.json();
  const payload = p === 'smart' ? {content:[json]} : p === 'eightfold' ? {data:{positions:[json.data]}} : json;
  return parseFeed(key,payload).jobs.some(j => j.id === job.id && j.url === job.url);
}
const elbitCities = new Map(Object.entries({
  416:'Haifa',524:'Karmiel',966:'Ramat Hasharon',975:'Ramla',816:'Netanya',
  1203:'Yavne',134:'Beer Sheva',992:'Rehovot',1008:'Rosh HaAyin',467:'Holon',
  72:'Arad',1050:'Sderot',628:'Lod',964:'Ramat Gan',770:'Modiin',1227:'Yokneam'
}));

function elbitJobs(payload: unknown) {
  if (!Array.isArray(payload) || !payload.length) throw Error('Invalid feed');
  const jobs: IndexedJob[] = [];
  const codes = new Set<string>(), seen = new Set<string>();
  const now = Date.now();
  for (const item of payload) {
    const j = row(item);
    const title = str(j.jobTitle).replace(/\s+/gu,' ');
    const code = str(j.jobCode);
    if (j.status !== 1 || !Number.isSafeInteger(j.jobId) || Number(j.jobId) <= 0 ||
        !/^\d+$/.test(code) || !title || /relocation|talent pool|general application|רילוקיישן|מאגר מועמדים/i.test(title) ||
        str(j.description).length < 100 || !Array.isArray(j.extendedProperties)) continue;
    const city = elbitCities.get(str(row(j.extendedProperties.find(p => row(p).PropertyName === 'Cities')).Value));
    if (!city || !['North','South','Center','Sharon','Shfela','Haifa','Jerusalem Area'].includes(str(j.area))) continue;
    // Employer timestamps have no offset. Compare calendar dates and keep the original opening date.
    const opened = Date.parse(str(j.openDate).split('T')[0]);
    const updated = Date.parse(str(j.updateDate).split('T')[0]);
    if (!(opened > 0 && opened <= updated && updated <= now && updated >= now - 90*86400000)) continue;
    const key = city + ':' + title.normalize('NFKC').toLowerCase().replace(/[^\p{L}\p{N}]/gu,'');
    if (codes.has(code) || seen.has(key)) continue;
    codes.add(code);
    seen.add(key);
    jobs.push({id:'elbit:systems:'+j.jobId, provider:'elbit', company:'Elbit Systems', title,
      url:'https://elbitsystemscareer.com/job/?jid='+j.jobId, location:city+', Israel', postedAt:new Date(opened).toISOString()});
  }
  if (!jobs.length) throw Error('Invalid feed');
  return {jobs, size:payload.length, total:payload.length};
}

