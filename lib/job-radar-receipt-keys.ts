// Stable history aliases for public applications sent through a manual path.
export function radarReceiptKeys(value:string):string[] {
 const u=new URL(value);
 if(u.protocol!=='https:' || u.username || u.password) throw Error('invalid_job_url');
 const host=u.hostname.toLowerCase();
 const parts=u.pathname.replace(/\/+$/,'').split('/').slice(1);
 const ids:string[]=[];
 const uuid=/^[0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i;
 const gh=u.searchParams.get('gh_jid') || (['boards.greenhouse.io','job-boards.greenhouse.io','boards.eu.greenhouse.io','job-boards.eu.greenhouse.io'].includes(host)&&parts[1]==='jobs'?parts[2]:null);
 if(gh&&/^\d+$/.test(gh))ids.push(`radar-exposure:greenhouse:${gh}`);
 if(['jobs.lever.co','jobs.eu.lever.co'].includes(host)&&uuid.test(parts[1]||''))ids.push(`radar-exposure:lever:${parts[1].toLowerCase()}`);
 if(host==='jobs.ashbyhq.com'&&uuid.test(parts[1]||''))ids.push(`radar-exposure:ashby:${parts[1].toLowerCase()}`);
 if(['comeet.com','www.comeet.com'].includes(host)&&parts.length===5&&parts[0]==='jobs'&&/^[a-z0-9]+\.[a-z0-9]+$/i.test(parts[4]))ids.push(`radar-exposure:comeet:${parts[1].toLowerCase()}:${parts[4].toLowerCase()}`);
 return ids;
}
