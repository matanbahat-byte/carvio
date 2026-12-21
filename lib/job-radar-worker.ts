// Internal server composition. Construct once per batch, never expose as a browser endpoint.
import type {SupabaseClient} from '@supabase/supabase-js';
import {createRadarDispatchStore} from './job-radar-worker-store.ts';
import {runRadarDispatch,type DispatchMode,type RadarLiveTargetGuard} from './job-radar-dispatch.ts';
import {createRadarSourceCollector,verifyRadarApplication} from './job-radar-sources.ts';
import {APPROVED_RADAR_BOARDS,type ApprovedRadarBoard} from './job-radar-selection.ts';
import {prepareRadarEmail} from './job-radar-email.ts';
import {createRadarGmailTransport,type GmailCredentials} from './job-radar-gmail.ts';
export function createRadarWorker(client:SupabaseClient,options:{credentials?:GmailCredentials;approvedBoards?:readonly ApprovedRadarBoard[];request?:typeof fetch;liveEnabled?:boolean;postalAddress?:string;probeEmailPrefix?:string;liveTargetGuard?:RadarLiveTargetGuard;qaPreviewOrigin?:string;now?:()=>Date}={}) {
 const request=options.request||fetch;
 const collectFresh=createRadarSourceCollector(request,options.approvedBoards||APPROVED_RADAR_BOARDS);
 const deps={store:createRadarDispatchStore(client),collectFresh,verifyApplication:(job:Parameters<typeof verifyRadarApplication>[0])=>verifyRadarApplication(job,request),publish:(input:Parameters<typeof prepareRadarEmail>[1])=>prepareRadarEmail(client,input),transport:options.credentials?createRadarGmailTransport(options.credentials,options.request):undefined,liveEnabled:options.liveEnabled===true,postalAddress:options.postalAddress,approvedBoards:options.approvedBoards,probeEmailPrefix:options.probeEmailPrefix,liveTargetGuard:options.liveTargetGuard,qaPreviewOrigin:options.qaPreviewOrigin,now:options.now};
 return {dispatch:(userId:string,mode:DispatchMode='dry-run')=>runRadarDispatch(userId,deps,mode)};
}
