export const AUTOSAVE_KEY = "linefx.playground.autosave.v1";
export const MAX_SHARE_URL_LENGTH = 8000;
const GZIP_VERSION_PREFIX = "gz1.";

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

async function gzip(bytes: Uint8Array): Promise<Uint8Array> {
  const stream = new Blob([bytes.slice().buffer])
    .stream()
    .pipeThrough(new CompressionStream("gzip"));
  return new Uint8Array(await new Response(stream).arrayBuffer());
}

async function gunzip(bytes: Uint8Array): Promise<Uint8Array> {
  const stream = new Blob([bytes.slice().buffer])
    .stream()
    .pipeThrough(new DecompressionStream("gzip"));
  return new Uint8Array(await new Response(stream).arrayBuffer());
}

function validatePayload(payload: string): void {
  if (!payload || !/^[A-Za-z0-9_-]+$/.test(payload)) throw new Error("Invalid share payload.");
}

export async function encodeShare(source: string): Promise<string> {
  const compressed = await gzip(new TextEncoder().encode(source));
  return `${GZIP_VERSION_PREFIX}${toBase64Url(bytesToBase64(compressed))}`;
}

export async function decodeShare(payload: string): Promise<string> {
  const isGzip = payload.startsWith(GZIP_VERSION_PREFIX);
  const encoded = isGzip ? payload.slice(GZIP_VERSION_PREFIX.length) : payload;
  validatePayload(encoded);
  try {
    const bytes = base64ToBytes(fromBase64Url(encoded));
    const decoded = isGzip ? await gunzip(bytes) : bytes;
    return new TextDecoder("utf-8", { fatal: true }).decode(decoded);
  } catch {
    throw new Error("Invalid share payload.");
  }
}

export async function readHashSource(hash: string): Promise<string | undefined> {
  if (!hash.startsWith("#p=")) return undefined;
  return await decodeShare(hash.slice(3));
}

export async function shareUrl(baseUrl: string, source: string): Promise<string> {
  const url = new URL(baseUrl);
  url.hash = `p=${await encodeShare(source)}`;
  const link = url.toString();
  if (link.length > MAX_SHARE_URL_LENGTH) {
    throw new Error(`Share URL exceeds ${MAX_SHARE_URL_LENGTH} characters. Use a shorter program.`);
  }
  return link;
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

export function createStorageFailureNotifier(onNotify: () => void): () => void {
  let notified = false;
  return () => {
    if (notified) return;
    notified = true;
    onNotify();
  };
}
