// Separate operator test. This module has no subscriber store or production runner dependency.
import {createRadarGmailTransport,type GmailCredentials} from './job-radar-gmail.ts';
export async function runRadarGithubOwnerTest(o:{
 expectedRun:string; runId:string; attempt:string; recipient:string; approvedRecipient:string;
 opensAt:string; closesAt:string; now:()=>number; credentials:GmailCredentials; request:typeof fetch;
}) {
 const opens=Date.parse(o.opensAt), closes=Date.parse(o.closesAt);
 const inWindow=()=>{const now=o.now();return Number.isFinite(now)&&now>=opens&&now<closes;};
 if(!/^[1-9][0-9]{0,19}$/.test(o.expectedRun)||o.runId!==o.expectedRun||o.attempt!=='1'||
    !/^[A-Za-z0-9.!#$%&'*+\/=?^_`{|}~-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}$/.test(o.recipient)||
    o.recipient!==o.approvedRecipient||!Number.isFinite(opens)||!Number.isFinite(closes)||closes<=opens||closes-opens>600000||!inWindow())return {outcome:'blocked'};
 const gmail=createRadarGmailTransport(o.credentials,o.request);
 try {await gmail.verifySender();} catch {return {outcome:'not_sent'};}
 if(!inWindow())return {outcome:'blocked'};
 const text='זהו מייל בדיקה חד-פעמי של התזמון האוטומטי. לא נשלח מייל למנויים במסגרת הבדיקה.';
 try {
  const receipt=await gmail.send(o.recipient,{subject:'[בדיקה] השליחה האוטומטית של CARVIO',text,html:`<p dir="rtl">${text}</p>`},`owner-proof-${o.runId}`);
  return {outcome:'accepted',receipt};
 }catch{return {outcome:'unknown'};}
}
