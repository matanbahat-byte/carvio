import { INDEXED_SAVE_TTL_MS, isIndexedSaveFlow } from "./indexed-save-intent.ts";
export const MANUAL_SAVE_INTENT_KEY = "carvio.manual-save-intent.v1";
export type ManualSaveIntent = { flow: string; language: "he" | "en"; role: string; company: string; status: "Considering" | "Applied"; expiresAt: number; search: { q: string; country: string; city: string }; reviewDraft?: Record<string, unknown> };

export function parseManualSaveIntent(raw: string | null, now = Date.now()): ManualSaveIntent | null {
  if (!raw || raw.length > 64_000) return null;
  try {
    const { flow, language, role, company, status, expiresAt, search, reviewDraft } = JSON.parse(raw);
    const bounded = (x: unknown, max: number): x is string => typeof x === "string" && x.length <= max;
    if (!isIndexedSaveFlow(flow) || (language !== "he" && language !== "en") || (status !== "Considering" && status !== "Applied") || !bounded(role, 240) || !role.trim() || !bounded(company, 240) || !company.trim() || !Number.isSafeInteger(expiresAt) || expiresAt <= now || expiresAt > now + INDEXED_SAVE_TTL_MS || !bounded(search?.q,80) || !bounded(search?.country,80) || !bounded(search?.city,80)) return null;
    if (reviewDraft !== undefined && (!reviewDraft || typeof reviewDraft !== "object" || Array.isArray(reviewDraft))) return null;
    return { flow, language, role, company, status, expiresAt, search: {q:search.q,country:search.country,city:search.city}, ...(reviewDraft ? {reviewDraft} : {}) };
  } catch { return null; }
}

export function stageManualSave(storage: Pick<Storage,"setItem">, details: Omit<ManualSaveIntent,"flow"|"expiresAt">) {
  const flow=crypto.randomUUID().replaceAll("-", "");
  const raw=JSON.stringify({...details, flow, expiresAt:Date.now()+INDEXED_SAVE_TTL_MS});
  if (!parseManualSaveIntent(raw)) return null;
  storage.setItem(MANUAL_SAVE_INTENT_KEY,raw);
  return flow;
}
