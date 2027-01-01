export type MetroJob = {title:string; company:string; location:string; url:string; date:string; track:string; early:boolean; basis?:string; until:string};
const nj = ['Allendale', 'Basking Ridge', 'Bayonne', 'Bedminster', 'Belleville', 'Bergenfield', 'Berkeley Heights', 'Bloomfield', 'Bound Brook', 'Branchburg', 'Bridgewater', 'Bridgewater Township', 'Caldwell', 'Carlstadt', 'Carteret', 'Cedar Knolls', 'Clifton', 'Cranford', 'Denville', 'East Brunswick', 'East Hanover', 'East Rutherford', 'Edgewater', 'Edison', 'Elizabeth', 'Englewood', 'Englewood Cliffs', 'Fair Lawn', 'Fairfield', 'Florham Park', 'Fort Lee', 'Franklin Lakes', 'Franklin Township', 'Guttenberg', 'Hackensack', 'Harrison', 'Hoboken', 'Iselin', 'Jersey City', 'Kearny', 'Kenilworth', 'Linden', 'Little Falls', 'Livingston', 'Lyndhurst', 'Madison', 'Mahwah', 'Montclair', 'Montvale', 'Montville', 'Morris Plains', 'Morristown', 'Mountainside', 'New Brunswick', 'New Providence', 'Newark', 'North Bergen', 'North Brunswick', 'North Brunswick Township', 'Northvale', 'Oakland', 'Paramus', 'Parsippany', 'Parsippany-Troy Hills', 'Paterson', 'Peapack', 'Peapack and Gladstone', 'Piscataway', 'Rahway', 'Raritan', 'Ridgefield', 'Ridgefield Park', 'Ridgewood', 'Roseland', 'Rutherford', 'Secaucus', 'Short Hills', 'Somerset', 'Somerville', 'South Brunswick Township', 'South Hackensack', 'South Orange', 'South Plainfield', 'Summit', 'Teaneck', 'Teterboro', 'Totowa', 'Union', 'Union City', 'Union Township', 'Warren', 'Warren Township', 'Wayne', 'Weehawken', 'West New York', 'West Orange', 'Westfield', 'Wharton', 'Whippany', 'Woodbridge', 'Woodbridge Township', 'Woodcliff Lake'];
const boroughs = ['Manhattan','Brooklyn','Queens','Bronx','Staten Island'];
const norm=(s:string)=>s.toLowerCase().replace(/[.,]/g,' ').trim().replace(/\s+/g,' ');
export function metroArea(raw:string){
 const s=norm(raw);
 if(['nyc','new york','new york ny','new york city','new york city ny','nyc ny','ניו יורק','ניו יורק סיטי'].includes(s)) return 'NYC';
 if(['new jersey','nj','northern new jersey','ניו ג׳רזי',"ניו ג'רזי"].includes(s))return 'NJ';
 return [...boroughs,...nj].find(c=>s===norm(c)||s===norm(c)+(nj.includes(c)?' nj':' ny'))||'';
}
export function metroLocations(raw:string){
 const result:string[]=[];
 for(const place of raw.split(/\s*(?:[;|•/]|\s+or\s+)\s*/i)){
  const s=norm(place.replace(/\b(?:hq|office|hybrid|onsite|in.office|on.site|us|usa|united states)\b/gi,' ').replace(/[()–—-]/g,' '));
  const city=nj.find(c=>s===norm(c)+' nj'||s===norm(c)+' new jersey'||(c==='Jersey City'&&s==='jersey city'));
  if(city) result.push(city+', NJ');
  else if(/^(?:new york(?: city)?|nyc)(?: ny| new york)?$/.test(s)) result.push('New York, NY');
  else if(/^(?:long island city|flushing|east elmhurst|jamaica|corona|ozone park) ny$/.test(s))result.push('Queens, NY');
  else for (const b of boroughs) if(s===norm(b)||s===norm(b)+' ny'||s===norm(b)+' new york')result.push(b+', NY');
 }
 return [...new Set(result)].sort().join(' / ');
}
export function metroMatch(j:MetroJob,area:string){
 return !area||j.location.split(' / ').some(c=>area==='NYC'?c.endsWith(', NY'):area==='NJ'?c.endsWith(', NJ'):c.startsWith(area+', '));
}
export function searchMetro(jobs:MetroJob[],area:string,q:string,track:string,early:boolean,now:number,since=''){
 const terms=norm(q).replace(/\bentry[- ]level\b/g,'').split(/\s+/).filter(Boolean);
 const cutoff=since==='24h'?now-86400000:since==='7d'?now-604800000:0;
 return jobs.filter(j=>metroMatch(j,area)&&(!early||j.early)&&(!track||track===j.track)&&
 (!j.until||Date.parse(j.until)>now)&&Date.parse(j.date)>=cutoff&&
 (!/\bentry[- ]level\b/i.test(q)||j.early)&&terms.every(t=>norm(j.title+' '+j.company).split(/[^a-z0-9+#]+/).some(w=>w===t||w===t+'s'||(t.length>=5&&w.startsWith(t)))));
}
