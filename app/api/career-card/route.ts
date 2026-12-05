// Env: GROQ_API_KEY is set Preview-only, scoped to the career-card branch. Never enable it for Production without explicit approval.
import { buildCardMessages, parseAiCard, splitList, stripContact, type CardInput } from "@/lib/career-card";
import { makeQuota } from "@/lib/cv-ai-guard";

// Needs GROQ_API_KEY (Preview env only for now). Without it the route answers 503 and the card page falls back to the rule-based generator.
// Free-plan Groq limits are shared by the whole organization, so the caps stay low. In-memory counters are per server instance.
export const maxDuration = 30;
const quota = makeQuota(Number(process.env.CAREER_CARD_DAILY_PER_VISITOR) || 5, Number(process.env.CAREER_CARD_DAILY_TOTAL) || 40);
const MODEL = process.env.CAREER_CARD_MODEL || process.env.CV_AI_MODEL || "openai/gpt-oss-120b";

async function visitorKey(request: Request): Promise<string> {
  const raw = (request.headers.get("x-forwarded-for") || "").split(",")[0].trim() || "unknown";
  const digest = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(`cc:${raw}`));
  return Array.from(new Uint8Array(digest)).slice(0, 8).map(b => b.toString(16).padStart(2, "0")).join("");
}

export async function POST(request: Request) {
  const headers = { "Cache-Control": "no-store" };
  const fail = (status: number, error: string) => Response.json({ error }, { status, headers });
  const key = process.env.GROQ_API_KEY;
  if (!key) return fail(503, "unavailable");
  let body: { name?: unknown; roles?: unknown; about?: unknown; city?: unknown; lang?: unknown; avoid?: unknown };
  try { const text = await request.text(); if (text.length > 4000) return fail(400, "invalid"); body = JSON.parse(text); } catch { return fail(400, "invalid"); }
  const str = (v: unknown, max: number) => (typeof v === "string" ? stripContact(v).replace(/[\u0000-\u001f<>]/g, " ").replace(/\s+/g, " ").trim().slice(0, max) : "");
  const input: CardInput = {
    name: str(body.name, 40), roles: splitList(str(body.roles, 140), 3, 48).join(", "), about: str(body.about, 400), city: str(body.city, 40),
    photo: "", lang: body.lang === "he" ? "he" : "en",
  };
  if (!input.roles) return fail(400, "no-role");
  const q = quota.take(await visitorKey(request));
  if (q !== "ok") return fail(429, q);
  try {
    const res = await fetch("https://api.groq.com/openai/v1/chat/completions", {
      method: "POST",
      headers: { Authorization: `Bearer ${key}`, "Content-Type": "application/json" },
      body: JSON.stringify({ model: MODEL, messages: buildCardMessages(input, str(body.avoid, 60)), temperature: 0.8, reasoning_effort: "low", max_completion_tokens: 900, response_format: { type: "json_object" } }),
      signal: AbortSignal.timeout(20000),
    });
    if (res.status === 429) return fail(503, "busy");
    if (!res.ok) return fail(502, "upstream");
    const data = await res.json();
    const fields = parseAiCard(String(data?.choices?.[0]?.message?.content || ""), input);
    if (!fields) return fail(422, "rejected");
    return Response.json({ card: fields }, { headers });
  } catch { return fail(502, "upstream"); }
}
