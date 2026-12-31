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
  // Per-asset identification for the channels that had no measurable label.
  // Every asset is enumerated here on purpose: the tag still has to match a known row exactly,
  // so no free text and no unbounded value can reach the database. Adding a video, a reel or a
  // referral partner is one row here plus one row in the matching label migration.
  ["youtube", "organic_social", "carvio_p0", "short_01"],
  ["youtube", "organic_social", "carvio_p0", "short_02"],
  ["youtube", "organic_social", "carvio_p0", "short_03"],
  ["youtube", "organic_social", "carvio_p0", "short_04"],
  ["youtube", "organic_social", "carvio_p0", "short_05"],
  ["youtube", "organic_social", "carvio_p0", "video_01"],
  ["youtube", "organic_social", "carvio_p0", "video_02"],
  ["youtube", "organic_social", "carvio_p0", "video_03"],
  ["instagram", "organic_social", "carvio_p0", "reel_01"],
  ["instagram", "organic_social", "carvio_p0", "reel_02"],
  ["instagram", "organic_social", "carvio_p0", "reel_03"],
  ["instagram", "organic_social", "carvio_p0", "post_01"],
  ["instagram", "organic_social", "carvio_p0", "post_02"],
  ["instagram", "organic_social", "carvio_p0", "post_03"],
  ["email", "email", "carvio_p0", "outreach_01"],
  ["email", "email", "carvio_p0", "outreach_02"],
  ["email", "email", "carvio_p0", "outreach_03"],
  ["community", "referral", "carvio_p0", "hr_01"],
  ["community", "referral", "carvio_p0", "hr_02"],
  ["community", "referral", "carvio_p0", "hr_03"],
  // Per-comment labels, appended so the array index still equals the campaign key. The plain
  // `comment` tuple above stays valid for links already published; each new comment takes the next
  // number, so one comment can be told from another.
  ["linkedin", "organic_social", "carvio_p0", "comment_01"],
  ["linkedin", "organic_social", "carvio_p0", "comment_02"],
  ["linkedin", "organic_social", "carvio_p0", "comment_03"],
  ["linkedin", "organic_social", "carvio_p0", "comment_04"],
  ["linkedin", "organic_social", "carvio_p0", "comment_05"],
  ["linkedin", "organic_social", "carvio_p0", "comment_06"],
  ["linkedin", "organic_social", "carvio_p0", "comment_07"],
  ["linkedin", "organic_social", "carvio_p0", "comment_08"],
  ["linkedin", "organic_social", "carvio_p0", "comment_09"],
  ["linkedin", "organic_social", "carvio_p0", "comment_10"],
  ["linkedin", "organic_social", "carvio_p0", "comment_11"],
  ["linkedin", "organic_social", "carvio_p0", "comment_12"],
  ["linkedin", "organic_social", "carvio_p0", "comment_13"],
  ["linkedin", "organic_social", "carvio_p0", "comment_14"],
  ["linkedin", "organic_social", "carvio_p0", "comment_15"],
  ["linkedin", "organic_social", "carvio_p0", "comment_16"],
  ["linkedin", "organic_social", "carvio_p0", "comment_17"],
  ["linkedin", "organic_social", "carvio_p0", "comment_18"],
  ["linkedin", "organic_social", "carvio_p0", "comment_19"],
  ["linkedin", "organic_social", "carvio_p0", "comment_20"],
] as const;
const UTM_KEYS = ["utm_source", "utm_medium", "utm_campaign", "utm_content"] as const;
export function allowlistedCampaign(search: string) {
  const params = new URLSearchParams(search);
  if (UTM_KEYS.some(key => params.getAll(key).length > 1)) return null;
  const values = UTM_KEYS.map(key => params.get(key) || "");
  const tags = APPROVED_ANALYTICS_CAMPAIGNS.find(tagset => tagset.every((part, i) => part === values[i]));
  return tags ? {source:tags[0],medium:tags[1],campaign:tags[2],content:tags[3] || null} : null;
}
