import { runJoaPreviewHourlyCheck } from '../../lib/joa-preview-control.ts';
import { runJoaFreeSync, type JoaFixedScope } from '../../lib/joa-free-sync.ts';
import { createJoaFreeTransport } from '../../lib/joa-free-transport.ts';
import { openJoaPreviewStore } from './free-sync-store.ts';

/** Explicit server-side entry for a future isolated worker. Nothing calls or schedules this in the application. */
export async function runJoaIsolatedPreview(mode:'intake'|'removal',env:Record<string,string|undefined>,scope:JoaFixedScope,fetcher:typeof fetch,clock:()=>number,log:(event:Record<string,unknown>)=>void) {
  const store=openJoaPreviewStore(env,fetcher);
  if(!store||!env.JOA_FREE_PREVIEW_PROVIDER_KEY)throw Error('Preview isolation or provider key not configured');
  const api=createJoaFreeTransport(env.JOA_FREE_PREVIEW_PROVIDER_KEY,fetcher,clock);
  if(mode==='intake'){
    try{
      const event=await runJoaFreeSync(store.intake,api,scope,clock);
      log({lane:'joa-intake',...event});
      return event;
    } catch { log({lane:'joa-intake',status:'held',jobsAdded:0,jobsRemoved:0}); throw Error('Isolated intake did not complete'); }
  }
  const before=await store.load();
  if(!before)throw Error('No isolated Preview seed');
  try{
    await runJoaPreviewHourlyCheck(store.removal,api.readRemovals,clock);
    const after=await store.load();
    if(!after||after.removal.phase!=='ready')throw Error('Removal readback not verified');
    const nowRemoved=new Set(after.intake.jobs.filter(j=>j.status==='removed').map(j=>j.id));
    const candidatesRemoved=before.intake.jobs.filter(j=>j.status==='held'&&nowRemoved.has(j.id)).length;
    const report={lane:'joa-removal',status:'checked',recordsUsed:0,jobsAdded:0,jobsRemoved:0,candidatesRemoved,checkedAt:after.removal.completedAt};
    log(report);return report;
  }catch{log({lane:'joa-removal',status:'held',recordsUsed:0,jobsAdded:0,jobsRemoved:0});throw Error('Isolated removal did not complete');}
}
