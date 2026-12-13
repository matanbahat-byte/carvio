import type {PublicJob} from './free-job-sources.ts';
// Internal server composition. Construct once per batch, never expose as a browser endpoint.
import type {SupabaseClient} from '@supabase/supabase-js';
import {createRadarDispatchStore} from './job-radar-worker-store.ts';
import {runRadarDispatch,type DispatchMode} from './job-radar-dispatch.ts';
import {createRadarSourceCollector,verifyRadarApplication} from './job-radar-sources.ts';
import {APPROVED_RADAR_BOARDS,type ApprovedRadarBoard} from './job-radar-selection.ts';
import {prepareRadarEmail} from './job-radar-email.ts';
import {createRadarGmailTransport,type GmailCredentials} from './job-radar-gmail.ts';
export function createRadarWorker(client:SupabaseClient,options:{credentials?:GmailCredentials;approvedBoards?:readonly ApprovedRadarBoard[];request?:typeof fetch;liveEnabled?:boolean;postalAddress?:string;probeEmailPrefix?:string;now?:()=>Date;verifyApplications?:boolean}={}) {
  const request=options.request||fetch;
  const collectFresh=createRadarSourceCollector(request,options.approvedBoards||APPROVED_RADAR_BOARDS);
  const checked = new Map<string, { until: number; result: Promise<PublicJob | null> }>();
  const verifyApplication = options.verifyApplications ? (job: PublicJob) => {
    const existing = checked.get(job.id);
    if (existing && existing.until > Date.now()) return existing.result;
    const result = verifyRadarApplication(job, request);
    checked.set(job.id, { until: Date.now() + 25_000, result });
    return result;
  } : undefined;
 const deps={store:createRadarDispatchStore(client),collectFresh,publish:(input:Parameters<typeof prepareRadarEmail>[1])=>prepareRadarEmail(client,input),transport:options.credentials?createRadarGmailTransport(options.credentials,options.request):undefined,liveEnabled:options.liveEnabled===true,postalAddress:options.postalAddress,approvedBoards:options.approvedBoards,verifyApplication,probeEmailPrefix:options.probeEmailPrefix,now:options.now};
 return {dispatch:(userId:string,mode:DispatchMode='dry-run')=>runRadarDispatch(userId,deps,mode)};
}
