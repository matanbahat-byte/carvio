import { buildMessages, cleanJobText, cleanLines, makeQuota, parseModelJson, validateSuggestions } from "@/lib/cv-ai-guard";
import { getServerUser } from "@/lib/supabase/auth";
import { isServerSupabaseConfigured } from "@/lib/supabase/server";

// Needs GROQ_API_KEY (Preview env, branch preview/cv-ai-groq-test). Without it the route answers 503 and the UI falls back.
export const maxDuration = 30;
// Free-plan Groq limits are org-wide (about 1,000 requests and 200K tokens a day), so the caps stay low. In-memory counters are per server instance, so the real total can be a few times the stated cap: keep the global cap at 30.
const quota = makeQuota(Number(process.env.CV_AI_DAILY_PER_USER) || 8, Number(process.env.CV_AI_DAILY_TOTAL) || 30);
const MODEL = process.env.CV_AI_MODEL || "openai/gpt-oss-120b";

export async function POST(request: Request) {
  const headers = { "Cache-Control": "no-store" };
  const fail = (status: number, error: string) => Response.json({ error }, { status, headers });
  const key = process.env.GROQ_API_KEY;
  if (!key) return fail(503, "unavailable");
  if (Number(request.headers.get("content-length")) > 16000) return fail(400, "invalid");
  let body: { lines?: unknown; job?: unknown; lang?: unknown; consent?: unknown };
  try { const text = await request.text(); if (text.length > 16000) return fail(400, "invalid"); body = JSON.parse(text); } catch { return fail(400, "invalid"); }
  if (body.consent !== true) return fail(400, "consent-required");
  if (!isServerSupabaseConfigured()) return fail(503, "unavailable");
  const { user } = await getServerUser().catch(() => ({ user: null }));
  if (!user) return fail(401, "sign-in-required");
  const lines = cleanLines(body.lines);
  if (!lines.length) return fail(400, "no-lines");
  const lang = body.lang === "en" ? "en" : "he";
  const q = quota.take(user.id);
  if (q !== "ok") return fail(429, q);
  try {
    const res = await fetch("https://api.groq.com/openai/v1/chat/completions", {
      method: "POST",
      headers: { Authorization: `Bearer ${key}`, "Content-Type": "application/json" },
      body: JSON.stringify({ model: MODEL, messages: buildMessages(lines, cleanJobText(body.job), lang), temperature: 0.2, reasoning_effort: "low", max_completion_tokens: 1800, response_format: { type: "json_object" } }),
      signal: AbortSignal.timeout(25000),
    });
    if (res.status === 429) return fail(503, "busy");
    if (!res.ok) return fail(502, "upstream");
    const data = await res.json();
    const content = String(data?.choices?.[0]?.message?.content || "");
    const { ok, rejected } = validateSuggestions(lines, parseModelJson(content));
    return Response.json({ items: ok, rejected }, { headers });
  } catch { return fail(502, "upstream"); }
}
