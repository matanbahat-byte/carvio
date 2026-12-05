import { buildOutreachMessages, cleanOutreachInput, parseOutreachJson, validateOutreach } from "@/lib/outreach-ai";
import { makeQuota } from "@/lib/cv-ai-guard";

// Needs GROQ_API_KEY (Preview env only, scoped to the outreach-ai branch). Never enable it for Production without explicit approval.
// Without the key the route answers 503 and the tool keeps the local template draft.
// Free-plan Groq limits are shared by the whole organization, so the caps stay low. In-memory counters are per server instance.
export const maxDuration = 30;
const quota = makeQuota(Number(process.env.OUTREACH_AI_DAILY_PER_VISITOR) || 6, Number(process.env.OUTREACH_AI_DAILY_TOTAL) || 40);
const MODEL = process.env.OUTREACH_AI_MODEL || process.env.CV_AI_MODEL || "openai/gpt-oss-120b";

async function visitorKey(request: Request): Promise<string> {
  const raw = (request.headers.get("x-forwarded-for") || "").split(",")[0].trim() || "unknown";
  const digest = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(`oa:${raw}`));
  return Array.from(new Uint8Array(digest)).slice(0, 8).map((b) => b.toString(16).padStart(2, "0")).join("");
}

export async function POST(request: Request) {
  const headers = { "Cache-Control": "no-store" };
  const fail = (status: number, error: string) => Response.json({ error }, { status, headers });
  const key = process.env.GROQ_API_KEY;
  if (!key) return fail(503, "unavailable");
  let body: Record<string, unknown>;
  try { const text = await request.text(); if (text.length > 8000) return fail(400, "invalid"); body = JSON.parse(text); } catch { return fail(400, "invalid"); }
  const lang = body.lang === "en" ? "en" : "he";
  const mode = body.mode === "shorter" ? "shorter" : "polish";
  const input = cleanOutreachInput(body.input);
  if (input.draftBody.length < 40) return fail(400, "no-draft");
  const q = quota.take(await visitorKey(request));
  if (q !== "ok") return fail(429, q);
  try {
    const res = await fetch("https://api.groq.com/openai/v1/chat/completions", {
      method: "POST",
      headers: { Authorization: `Bearer ${key}`, "Content-Type": "application/json" },
      body: JSON.stringify({ model: MODEL, messages: buildOutreachMessages(input, mode, lang), temperature: 0.4, reasoning_effort: "low", max_completion_tokens: 1200, response_format: { type: "json_object" } }),
      signal: AbortSignal.timeout(25000),
    });
    if (res.status === 429) return fail(503, "busy");
    if (!res.ok) return fail(502, "upstream");
    const data = await res.json();
    const checked = validateOutreach(input, parseOutreachJson(String(data?.choices?.[0]?.message?.content || "")), lang);
    if (!checked.ok) return fail(422, `rejected-${checked.reason}`);
    return Response.json({ subject: checked.result.subject, body: checked.result.body }, { headers });
  } catch { return fail(502, "upstream"); }
}
