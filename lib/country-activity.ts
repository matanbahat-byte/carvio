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

// ISO 3166-1 alpha-2 assigned codes; unknown/reserved values are not collected.
const assignedCountries = new Set("AD AE AF AG AI AL AM AO AQ AR AS AT AU AW AX AZ BA BB BD BE BF BG BH BI BJ BL BM BN BO BQ BR BS BT BV BW BY BZ CA CC CD CF CG CH CI CK CL CM CN CO CR CU CV CW CX CY CZ DE DJ DK DM DO DZ EC EE EG EH ER ES ET FI FJ FK FM FO FR GA GB GD GE GF GG GH GI GL GM GN GP GQ GR GS GT GU GW GY HK HM HN HR HT HU ID IE IL IM IN IO IQ IR IS IT JE JM JO JP KE KG KH KI KM KN KP KR KW KY KZ LA LB LC LI LK LR LS LT LU LV LY MA MC MD ME MF MG MH MK ML MM MN MO MP MQ MR MS MT MU MV MW MX MY MZ NA NC NE NF NG NI NL NO NP NR NU NZ OM PA PE PF PG PH PK PL PM PN PR PS PT PW PY QA RE RO RS RU RW SA SB SC SD SE SG SH SI SJ SK SL SM SN SO SR SS ST SV SX SY SZ TC TD TF TG TH TJ TK TL TM TN TO TR TT TV TW TZ UA UG UM US UY UZ VA VC VE VG VI VN VU WF WS YE YT ZA ZM ZW".split(" "));

export function countryFromEdge(headers: Headers, environment: string | undefined) {
  if (environment !== "production" && environment !== "preview") return null;
  const country = headers.get("x-vercel-ip-country");
  return country && assignedCountries.has(country) ? country : null;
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
