import { isHomeUXMetric } from "./home-ux-metrics.ts";
import { validateSearchStep } from "./search-funnel-transport.ts";
import { validateWorkspaceSearch } from "./workspace-search-transport.ts";
import { validateActiveTimeTransport } from "./analytics-session-heartbeat.ts";
import { validateEntryTransport } from "./advanced-entry-transport.ts";
import { searchTransportProof } from "./search-analytics-transport.ts";

// Reuses PR #145's strict event boundary; only coarse funnel fields survive.
const uuid = /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;
const events = new Set(["guest_visit","search_submitted","search_opened_by_source","return_visit","search_return_observed","job_link_pasted","job_link_review_started","opportunity_saved","first_meaningful_action","career_tool_opened","landing_cta_clicked","guest_activity_heartbeat","search_started","search_results_viewed"]);
const sources = new Set(["linkedin","indeed","google","company","company-careers"]);
const methods = new Set(["public_search","visibility_after_source_click","cv","outreach","interview","job_saved","standard","broadened","google","email_link","job_link_field","israel_jobs_index","job_radar"]);
const legacyHome=new Set(["quick_search","job_radar_open","job_alerts_inline_email","whatsapp_channel","signin_toggle","sample_board_add","profession_featured","profession_all","profession_overflow","career_cv_match","career_cv_studio","career_interview","career_outreach","career_paste"]);
export function validateGuestEvent(input: unknown) {
 if (!input || typeof input !== "object" || Array.isArray(input)) return null;
 const row = input as Record<string, unknown>;
 if (typeof row.id !== "string" || !uuid.test(row.id) || typeof row.eventName !== "string" || !events.has(row.eventName)) return null;
 if (row.eventName === "search_opened_by_source" && (typeof row.sourceType !== "string" || !sources.has(row.sourceType))) return null;
 if (row.method !== undefined && (typeof row.method !== "string" || !methods.has(row.method) && !(row.eventName === "landing_cta_clicked" && (legacyHome.has(row.method) || isHomeUXMetric(row.method))))) return null;
 if (row.elapsedSeconds !== undefined && (typeof row.elapsedSeconds !== "number" || !Number.isInteger(row.elapsedSeconds) || row.elapsedSeconds < 0 || row.elapsedSeconds > 604800)) return null;
 const candidate=row.eventName==="search_submitted"?searchTransportProof(row.searchProof):null;
 const proof=candidate?.eventId===row.id.toLowerCase()?candidate:null;
 const workspace=row.eventName==='search_submitted'&&!proof&&(row.method==='standard'||row.method==='broadened')?validateWorkspaceSearch(row.workspaceSearch):null;
 const entry=row.eventName==="guest_visit"?validateEntryTransport(row.entry):null;
 const heartbeat=row.eventName==="guest_activity_heartbeat"?validateActiveTimeTransport(row.heartbeat):null;
 if(row.eventName==="guest_activity_heartbeat"&&!heartbeat)return null;
 const step=validateSearchStep(row.searchStep);
 const searchStep=step?.eventId===row.id.toLowerCase()&&((row.eventName==='search_started'&&step.step==='search_start')||(row.eventName==='search_results_viewed'&&step.step==='results_viewed'))?step:null;
 if((row.eventName==='search_started'||row.eventName==='search_results_viewed')&&!searchStep)return null;
 return {id:row.id.toLowerCase(),eventName:row.eventName,
 ...(proof?{searchProof:proof}:{}),
 ...(workspace?.eventId===row.id.toLowerCase()?{workspaceSearch:workspace}:{}),
 ...(entry?{entry}:{}),
 ...(heartbeat?{heartbeat}:{}),
 ...(searchStep?{searchStep}:{}),
 ...(row.eventName === "search_opened_by_source" ? {sourceType:row.sourceType as string}:{}),
 ...(typeof row.method === "string" ? {method:row.method}:{}),
 ...(typeof row.elapsedSeconds === "number" ? {elapsedSeconds:row.elapsedSeconds}:{})};
}
export type GuestEvent = NonNullable<ReturnType<typeof validateGuestEvent>>;
