export const AUTOSAVE_KEY = "motif.playground.autosave.v1";

export interface StorageLike {
  getItem(key: string): string | null;
  setItem(key: string, value: string): void;
}

function bytesToBase64(bytes: Uint8Array): string {
  let binary = "";
  bytes.forEach((byte) => { binary += String.fromCharCode(byte); });
  return btoa(binary);
}

function base64ToBytes(base64: string): Uint8Array {
  const binary = atob(base64);
  return Uint8Array.from(binary, (character) => character.charCodeAt(0));
}

function toBase64Url(base64: string): string {
  return base64.replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/g, "");
}

function fromBase64Url(value: string): string {
  const base64 = value.replace(/-/g, "+").replace(/_/g, "/");
  return base64 + "=".repeat((4 - base64.length % 4) % 4);
}

export function encodeShare(source: string): string {
  return toBase64Url(bytesToBase64(new TextEncoder().encode(source)));
}

export function decodeShare(payload: string): string {
  if (!payload || !/^[A-Za-z0-9_-]+$/.test(payload)) throw new Error("Invalid share payload.");
  return new TextDecoder("utf-8", { fatal: true }).decode(base64ToBytes(fromBase64Url(payload)));
}

export function readHashSource(hash: string): string | undefined {
  if (!hash.startsWith("#p=")) return undefined;
  return decodeShare(hash.slice(3));
}

export function shareUrl(baseUrl: string, source: string): string {
  const url = new URL(baseUrl);
  url.hash = `p=${encodeShare(source)}`;
  return url.toString();
}

export function saveAutosave(storage: StorageLike, source: string): void {
  storage.setItem(AUTOSAVE_KEY, JSON.stringify({
    version: 1,
    source,
    savedAt: Date.now(),
  }));
}

export function loadAutosave(storage: StorageLike): string | undefined {
  const raw = storage.getItem(AUTOSAVE_KEY);
  if (!raw) return undefined;
  try {
    const value = JSON.parse(raw) as { version?: unknown; source?: unknown };
    return value.version === 1 && typeof value.source === "string" ? value.source : undefined;
  } catch {
    return undefined;
  }
}
