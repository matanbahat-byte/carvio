// Reuses PR #145's strict event boundary; only coarse funnel fields survive.
const uuid = /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;
const events = new Set(["guest_visit","search_submitted","search_opened_by_source","return_visit","search_return_observed","job_link_pasted","job_link_review_started","opportunity_saved","first_meaningful_action","career_tool_opened","landing_cta_clicked","job_alert_join_clicked"]);
const sources = new Set(["linkedin","indeed","google","company","company-careers"]);
const methods = new Set(["public_search","visibility_after_source_click","cv","outreach","interview","job_saved","standard","broadened","google","email_link","job_link_field"]);
export function validateGuestEvent(input: unknown) {
 if (!input || typeof input !== "object" || Array.isArray(input)) return null;
 const row = input as Record<string, unknown>;
 if (typeof row.id !== "string" || !uuid.test(row.id) || typeof row.eventName !== "string" || !events.has(row.eventName)) return null;
 if (row.eventName === "search_opened_by_source" && (typeof row.sourceType !== "string" || !sources.has(row.sourceType))) return null;
 if (row.method !== undefined && (typeof row.method !== "string" || !(methods.has(row.method) || (row.eventName === "job_alert_join_clicked" && row.method === "search_results")))) return null; // search_results is reserved for the opt-in pair, not a shared method
 if (row.elapsedSeconds !== undefined && (typeof row.elapsedSeconds !== "number" || !Number.isInteger(row.elapsedSeconds) || row.elapsedSeconds < 0 || row.elapsedSeconds > 604800)) return null;
 return {id:row.id.toLowerCase(),eventName:row.eventName,
 ...(row.eventName === "search_opened_by_source" ? {sourceType:row.sourceType as string}:{}),
 ...(typeof row.method === "string" ? {method:row.method}:{}),
 ...(typeof row.elapsedSeconds === "number" ? {elapsedSeconds:row.elapsedSeconds}:{})};
}
export type GuestEvent = NonNullable<ReturnType<typeof validateGuestEvent>>;
