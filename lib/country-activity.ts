const eventKinds: Record<string, string> = {
  session_started: "visit",
  search_submitted: "search",
  search_opened_by_source: "source_open",
  opportunity_saved: "save",
  career_tool_opened: "tool_open",
  cv_analysis_completed: "tool_completion",
  cv_flow_completed: "tool_completion",
  marked_applied: "application",
  recommendation_completed: "workspace_action",
};

export function countryFromEdge(headers: Headers, environment: string | undefined) {
  if (environment !== "production" && environment !== "preview") return null;
  const country = headers.get("x-vercel-ip-country");
  return country && /^[A-Z]{2}$/.test(country) && country !== "XX" && country !== "ZZ" ? country : null;
}

export function countryEvent(input: unknown) {
  if (!input || typeof input !== "object") return null;
  const { id, event_name } = input as Record<string, unknown>;
  if (typeof id !== "string" || !/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(id)) return null;
  if (typeof event_name !== "string" || !Object.hasOwn(eventKinds, event_name)) return null;
  return { id, kind: eventKinds[event_name] };
}

export function reportDay(input?: string) {
  const today = new Intl.DateTimeFormat("sv-SE", { timeZone: "Asia/Jerusalem" }).format();
  if (!input || !/^\d{4}-\d{2}-\d{2}$/.test(input)) return today;
  const date = new Date(input + "T00:00:00Z");
  return Number.isFinite(date.getTime()) && date.toISOString().slice(0, 10) === input && input >= "2000-01-01" && input <= today ? input : today;
}
