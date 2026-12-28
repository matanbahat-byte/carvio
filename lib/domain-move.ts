import { SEO_ORIGIN } from "./israel-jobs-seo.ts";

// One-time carry-over of guest data when the site moves from the old Vercel host to carviojobs.com.
// Storage is per origin, so the old host hands its carvio.* keys to the new host in a URL fragment.
export const CANONICAL_ORIGIN = SEO_ORIGIN;
export const MOVE_MARKER = "carvio-move";
export const MOVE_STATE_KEY = "carvio.domain-move.v1";
export const MOVE_PREFIX = "carvio.";
export const MOVE_BUDGET_BYTES = 24000;
export const MOVE_VALUE_LIMIT = 8000;

const BUILT_IN_LEGACY_HOSTS = ["carvio-pi.vercel.app"];

export type MoveStorage = {
  length: number;
  key(index: number): string | null;
  getItem(key: string): string | null;
  setItem(key: string, value: string): void;
};

const envList = (value: string | undefined) =>
  (value || "")
    .split(",")
    .map((item) => item.trim().toLowerCase())
    .filter(Boolean);

export function legacyHosts(): string[] {
  return [...BUILT_IN_LEGACY_HOSTS, ...envList(process.env.NEXT_PUBLIC_CARVIO_LEGACY_HOSTS)];
}

export function isLegacyHost(hostname: string): boolean {
  const host = (hostname || "").toLowerCase();
  return host !== "" && legacyHosts().includes(host);
}

export function moveTarget(): string {
  const override = (process.env.NEXT_PUBLIC_CARVIO_MOVE_TARGET || "").trim().replace(/\/+$/, "");
  return override || CANONICAL_ORIGIN;
}

// Only carvio.* keys travel. Anything too large for a fragment is named, not dropped silently.
export function collectMove(storage: MoveStorage): { payload: Record<string, string>; skipped: string[] } {
  const payload: Record<string, string> = {};
  const skipped: string[] = [];
  const encoder = new TextEncoder();
  let used = 0;
  for (let index = 0; index < storage.length; index += 1) {
    const key = storage.key(index);
    if (!key || !key.startsWith(MOVE_PREFIX) || key === MOVE_STATE_KEY) continue;
    let value: string | null = null;
    try {
      value = storage.getItem(key);
    } catch {
      continue;
    }
    if (value === null || value === "") continue;
    const size = encoder.encode(key).length + encoder.encode(value).length;
    if (value.length > MOVE_VALUE_LIMIT || used + size > MOVE_BUDGET_BYTES) {
      skipped.push(key);
      continue;
    }
    payload[key] = value;
    used += size;
  }
  return { payload, skipped };
}

function toBase64Url(bytes: Uint8Array): string {
  let binary = "";
  for (let index = 0; index < bytes.length; index += 0x8000) {
    binary += String.fromCharCode(...bytes.subarray(index, index + 0x8000));
  }
  return btoa(binary).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
}

function fromBase64Url(text: string): Uint8Array {
  const padded = text.replace(/-/g, "+").replace(/_/g, "/") + "===".slice((text.length + 3) % 4);
  const binary = atob(padded);
  const bytes = new Uint8Array(binary.length);
  for (let index = 0; index < binary.length; index += 1) bytes[index] = binary.charCodeAt(index);
  return bytes;
}

export function encodeMove(payload: Record<string, string>): string {
  return toBase64Url(new TextEncoder().encode(JSON.stringify(payload)));
}

export function decodeMove(text: string): Record<string, string> | null {
  if (!text) return null;
  try {
    const parsed = JSON.parse(new TextDecoder().decode(fromBase64Url(text)));
    if (!parsed || typeof parsed !== "object" || Array.isArray(parsed)) return null;
    const payload: Record<string, string> = {};
    for (const [key, value] of Object.entries(parsed)) {
      if (typeof value !== "string" || !key.startsWith(MOVE_PREFIX) || key === MOVE_STATE_KEY) return null;
      payload[key] = value;
    }
    return payload;
  } catch {
    return null;
  }
}

export function buildMoveUrl(path: string, search: string, payload: Record<string, string>): string {
  return moveTarget() + (path || "/") + (search || "") + "#" + MOVE_MARKER + "=" + encodeMove(payload);
}

export function readMoveHash(hash: string): Record<string, string> | null {
  const prefix = "#" + MOVE_MARKER + "=";
  if (!hash || !hash.startsWith(prefix)) return null;
  return decodeMove(hash.slice(prefix.length));
}

// Local data wins: a key that already has a value on the new host is never overwritten.
export function mergeMove(storage: MoveStorage, payload: Record<string, string>): { imported: string[]; kept: string[] } {
  const imported: string[] = [];
  const kept: string[] = [];
  for (const [key, value] of Object.entries(payload)) {
    let current: string | null = null;
    try {
      current = storage.getItem(key);
    } catch {
      current = null;
    }
    if (current !== null && current !== "") {
      kept.push(key);
      continue;
    }
    try {
      storage.setItem(key, value);
      imported.push(key);
    } catch {
      kept.push(key);
    }
  }
  return { imported, kept };
}
