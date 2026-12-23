export const APPROVED_ANALYTICS_CAMPAIGNS = [
  ["linkedin", "organic_social", "carvio_p0", "comment"],
  ["linkedin", "organic_social", "carvio_p0", "post"],
  ["whatsapp", "messaging", "carvio_p0", "channel"],
  ["whatsapp", "messaging", "carvio_p0", "group"],
  ["facebook", "organic_social", "carvio_p0", ""],
  ["instagram", "organic_social", "carvio_p0", ""],
  ["email", "email", "carvio_p0", ""],
  ["linkedin", "organic_social", "job_search_reset", "launch"],
  ["facebook", "organic_social", "job_search_reset", "launch"],
  ["community", "referral", "job_search_reset", "partner"],
  ["linkedin", "company_page", "profile", ""],
  ["linkedin", "organic_social", "7min_reset", "carousel"],
] as const;
const UTM_KEYS = ["utm_source", "utm_medium", "utm_campaign", "utm_content"] as const;
export function allowlistedCampaign(search: string) {
  const params = new URLSearchParams(search);
  if (UTM_KEYS.some(key => params.getAll(key).length > 1)) return null;
  const values = UTM_KEYS.map(key => params.get(key) || "");
  const tags = APPROVED_ANALYTICS_CAMPAIGNS.find(tagset => tagset.every((part, i) => part === values[i]));
  return tags ? {source:tags[0],medium:tags[1],campaign:tags[2],content:tags[3] || null} : null;
}
