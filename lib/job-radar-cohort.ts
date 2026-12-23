import type {SupabaseClient} from '@supabase/supabase-js';
export async function radarExternalCohort(client:SupabaseClient, timeout=10000) {
 const rows=[];
 for(let offset=0;offset<2000;offset+=100){
  const q=await client.rpc('radar_external_cohort').order('user_id').range(offset,offset+99).abortSignal(AbortSignal.timeout(timeout));
  if(q.error||!Array.isArray(q.data)) throw Error('subscription_enumeration_unavailable');
  rows.push(...q.data);
  if(q.data.length<100)return rows;
 }
 throw Error('external_cohort_scan_limit');
}
export async function radarManualSlot(client:SupabaseClient,slot:string, timeout=10000) {
 const rows=[];
 for(let offset=0;offset<2000;offset+=100){
  const q=await client.rpc('radar_manual_slot',{p_slot:slot}).order('user_id').range(offset,offset+99).abortSignal(AbortSignal.timeout(timeout));
  if(q.error||!Array.isArray(q.data)) throw Error('manual_receipt_read_unavailable');
  rows.push(...q.data);
  if(q.data.length<100)return rows;
 }
 throw Error('manual_receipt_scan_limit');
}
