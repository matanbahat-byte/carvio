// CV Studio persistent state. It lives inside the existing user profile, so it is saved in the same place as the rest of the
// workspace (this device for guests, cloud sync for signed-in users) and moves with it when a guest signs up.
import { type CvDocument } from "./cv-parse.ts";

export type FactKind = "achievement" | "management" | "skill" | "summary" | "story" | "preference";
export type CareerFact = { id: string; kind: FactKind; text: string; source: "cv" | "answer" | "manual"; addedAt: string };
export type Snapshot = { id: string; docId: string; at: string; label: string; doc: CvDocument };
export type CvStudioState = { version: 1; activeId: string; docs: CvDocument[]; history: Snapshot[]; firstSeenAt?: string; sessions?: number; guestCreated?: boolean; completed?: boolean };

export const emptyStudio: CvStudioState = { version: 1, activeId: "", docs: [], history: [] };
const MAX_DOCS = 8; const MAX_HISTORY = 20; const MAX_CHARS = 30000;
const uid = () => Math.random().toString(36).slice(2, 10);
export const docText = (d: CvDocument) => [d.name, d.contact, ...d.sections.map(s => s.heading + "\n" + s.body)].join("\n");

function validDoc(d: unknown): d is CvDocument {
  const v = d as CvDocument;
  return !!v && typeof v.id === "string" && typeof v.title === "string" && typeof v.name === "string" && typeof v.contact === "string" && Array.isArray(v.sections) && v.sections.every(s => s && typeof s.id === "string" && typeof s.heading === "string" && typeof s.body === "string" && typeof s.key === "string");
}
export function normalizeStudio(raw: unknown): CvStudioState {
  const v = raw as Partial<CvStudioState> | null | undefined;
  if (!v || v.version !== 1 || !Array.isArray(v.docs)) return { ...emptyStudio };
  const docs = v.docs.filter(validDoc).slice(0, MAX_DOCS).map(d => ({ ...d, templateId: d.templateId || "modern", density: d.density || "normal", contact: d.contact.slice(0, 600), sections: d.sections.map(s => ({ ...s, body: s.body.slice(0, MAX_CHARS) })) }));
  const history = (Array.isArray(v.history) ? v.history : []).filter(h => h && typeof h.id === "string" && typeof h.docId === "string" && validDoc(h.doc)).slice(-MAX_HISTORY * MAX_DOCS) as Snapshot[];
  return { version: 1, activeId: docs.some(d => d.id === v.activeId) ? (v.activeId as string) : docs[0]?.id || "", docs, history, firstSeenAt: v.firstSeenAt, sessions: v.sessions, guestCreated: v.guestCreated, completed: v.completed };
}

export function upsertDoc(s: CvStudioState, doc: CvDocument, makeActive = true): CvStudioState {
  const exists = s.docs.some(d => d.id === doc.id);
  const docs = exists ? s.docs.map(d => d.id === doc.id ? doc : d) : [...s.docs, doc].slice(-MAX_DOCS);
  return { ...s, docs, activeId: makeActive ? doc.id : s.activeId };
}
/** Saves a restorable snapshot when the text differs from the latest snapshot of this document. */
export function snapshot(s: CvStudioState, doc: CvDocument, label: string): CvStudioState {
  const mine = s.history.filter(h => h.docId === doc.id);
  if (mine.length && docText(mine[mine.length - 1].doc) === docText(doc)) return s;
  const kept = mine.length >= MAX_HISTORY ? mine.slice(mine.length - MAX_HISTORY + 1) : mine;
  const others = s.history.filter(h => h.docId !== doc.id);
  return { ...s, history: [...others, ...kept, { id: uid(), docId: doc.id, at: new Date().toISOString(), label, doc }] };
}
/** Restores a snapshot. The current text is snapshotted first, so a restore can itself be undone. */
export function restoreSnapshot(s: CvStudioState, snapshotId: string): CvStudioState {
  const snap = s.history.find(h => h.id === snapshotId); const cur = s.docs.find(d => d.id === snap?.docId);
  if (!snap || !cur) return s;
  const saved = snapshot(s, cur, "Before restore");
  return upsertDoc(saved, { ...snap.doc, id: cur.id, updatedAt: new Date().toISOString() });
}
export function duplicateDoc(s: CvStudioState, docId: string, title?: string): CvStudioState {
  const src = s.docs.find(d => d.id === docId); if (!src) return s;
  const copy: CvDocument = { ...src, id: "cv-" + uid(), title: title || src.title + " (copy)", sourceDocId: src.id, sections: src.sections.map(x => ({ ...x, id: "sec-" + uid() })), updatedAt: new Date().toISOString() };
  return upsertDoc(s, copy);
}
export function removeDoc(s: CvStudioState, docId: string): CvStudioState {
  const docs = s.docs.filter(d => d.id !== docId);
  return { ...s, docs, history: s.history.filter(h => h.docId !== docId), activeId: s.activeId === docId ? docs[0]?.id || "" : s.activeId };
}
export function normalizeFacts(raw: unknown): CareerFact[] {
  return (Array.isArray(raw) ? raw : []).filter((f): f is CareerFact => !!f && typeof f.id === "string" && typeof f.text === "string" && typeof f.kind === "string" && f.text.trim().length > 0).slice(0, 80).map(f => ({ ...f, text: f.text.slice(0, 400) }));
}
export const newFact = (kind: FactKind, text: string, source: CareerFact["source"]): CareerFact => ({ id: "fact-" + uid(), kind, text: text.trim().slice(0, 400), source, addedAt: new Date().toISOString() });
export function addFact(facts: CareerFact[], fact: CareerFact): CareerFact[] {
  const key = fact.text.toLowerCase().replace(/\W+/g, " ").trim();
  return facts.some(f => f.text.toLowerCase().replace(/\W+/g, " ").trim() === key) ? facts : [...facts, fact].slice(-80);
}
