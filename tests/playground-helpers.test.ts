import { describe, expect, it } from "vitest";
import {
  AUTOSAVE_KEY,
  MAX_SHARE_URL_LENGTH,
  createStorageFailureNotifier,
  decodeShare,
  encodeShare,
  loadAutosave,
  readHashSource,
  saveAutosave,
  shareUrl,
  type StorageLike,
} from "../src/playground-helpers.js";

class MemoryStorage implements StorageLike {
  values = new Map<string, string>();
  getItem(key: string): string | null {
    return this.values.get(key) ?? null;
  }
  setItem(key: string, value: string): void {
    this.values.set(key, value);
  }
}

describe("playground helpers", () => {
  it("round-trips Unicode source through gzip share encoding", async () => {
    const source = 'canvas 100 100\ntext label "LINEFX — ☀" at center';
    const payload = await encodeShare(source);
    expect(payload.startsWith("gz1.")).toBe(true);
    expect(await decodeShare(payload)).toBe(source);
  });

  it("decodes old uncompressed share payloads", async () => {
    const source = "canvas 10 10";
    const oldPayload = Buffer.from(source).toString("base64url");
    expect(await decodeShare(oldPayload)).toBe(source);
  });

  it("rejects malformed share payloads", async () => {
    await expect(decodeShare("bad!")).rejects.toThrow("Invalid share payload");
    await expect(readHashSource("#p=bad!")).rejects.toThrow("Invalid share payload");
  });

  it("creates hash share URLs and reads hash source", async () => {
    const source = "canvas 10 10";
    const link = await shareUrl("https://example.test/playground?mode=local#old", source);
    expect(link).toBe(`https://example.test/playground?mode=local#p=${await encodeShare(source)}`);
    expect(await readHashSource(new URL(link).hash)).toBe(source);
  });

  it("rejects share URLs over the maximum length", async () => {
    let seed = 123456789;
    const source = Array.from({ length: 12000 }, () => {
      seed = (seed * 1664525 + 1013904223) >>> 0;
      return String.fromCharCode(32 + seed % 95);
    }).join("");
    await expect(shareUrl("https://example.test/playground", source))
      .rejects.toThrow(`Share URL exceeds ${MAX_SHARE_URL_LENGTH} characters`);
  });

  it("saves and restores autosave source", () => {
    const storage = new MemoryStorage();
    saveAutosave(storage, "canvas 640 480");
    expect(loadAutosave(storage)).toBe("canvas 640 480");
    expect(storage.values.has(AUTOSAVE_KEY)).toBe(true);
  });

  it("ignores invalid autosave records", () => {
    const storage = new MemoryStorage();
    storage.setItem(AUTOSAVE_KEY, "{bad");
    expect(loadAutosave(storage)).toBeUndefined();
    storage.setItem(AUTOSAVE_KEY, JSON.stringify({ version: 2, source: "canvas 1 1" }));
    expect(loadAutosave(storage)).toBeUndefined();
  });

  it("propagates unavailable storage and notifies only once", () => {
    const unavailable = {
      getItem(): string | null { throw new Error("Storage unavailable"); },
      setItem(): void { throw new Error("Storage unavailable"); },
    };
    expect(() => loadAutosave(unavailable)).toThrow("Storage unavailable");
    expect(() => saveAutosave(unavailable, "canvas 1 1")).toThrow("Storage unavailable");
    let notices = 0;
    const notify = createStorageFailureNotifier(() => { notices += 1; });
    notify();
    notify();
    expect(notices).toBe(1);
  });
});
