// Offline receipt-map parser. No network, credentials, writes, or automatic send path.
import {readFileSync} from 'node:fs';
const uuid=/^[0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i;
const localDay=stamp=>new Intl.DateTimeFormat('en-CA',{timeZone:'Asia/Jerusalem',year:'numeric',month:'2-digit',day:'2-digit'}).format(new Date(stamp));
export function collectManualReceipts(docs) {
 const byProvider=new Map();
 for(const doc of docs){
  const rows=doc.receipts??doc.rows; if(!Array.isArray(rows))throw Error('missing_receipts');
  for(const r of rows){
   const acceptedAt=r.local_time??null;
   const slot=r.slot_date??doc.date??(acceptedAt?localDay(acceptedAt):'');
   if (!uuid.test(r.user_id??'')||!/^[0-9a-f]{10,64}$/.test(r.gmail_id??'')||!/^\d{4}-\d{2}-\d{2}$/.test(slot)||Number.isNaN(Date.parse(slot))||new Date(slot).toISOString().slice(0,10)!==slot||acceptedAt&&(!Number.isFinite(Date.parse(acceptedAt))||localDay(acceptedAt)!==slot))throw Error('invalid_receipt_metadata');
   if(!Array.isArray(r.job_urls)||r.job_urls.length<1||r.job_urls.length>5)throw Error('invalid_receipt_cards');
   for(const job of r.job_urls){const u=new URL(job);if(u.protocol!=='https:'||u.username||u.password||job.length>2048||/\s/.test(job))throw Error('invalid_receipt_job_url');}
   const rec={providerId:r.gmail_id,userId:r.user_id,slot,acceptedAt,urls:[...r.job_urls]};
   if (byProvider.has(rec.providerId) && JSON.stringify(byProvider.get(rec.providerId))!==JSON.stringify(rec))throw Error('conflicting_receipt_evidence');
   byProvider.set(rec.providerId,rec);
  }
 }
 return [...byProvider.values()].sort((a,b)=>a.slot.localeCompare(b.slot)||a.providerId.localeCompare(b.providerId));
}
if(import.meta.url===new URL(`file://${process.argv[1]}`).href){
 if(process.argv.length<3)throw Error('receipt_map_required');
 const rows=collectManualReceipts(process.argv.slice(2).map(p=>JSON.parse(readFileSync(p,'utf8'))));
 console.log(JSON.stringify({receipts:rows.length,cards:rows.reduce((sum,r)=>sum+r.urls.length,0),exactTimestamps:rows.filter(r=>r.acceptedAt).length,dates:[...new Set(rows.map(r=>r.slot))]}));
}
