import { describe, expect, it } from "vitest";
import {
  AUTOSAVE_KEY,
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
  it("round-trips Unicode source through share encoding", () => {
    const source = 'canvas 100 100\ntext label "MOTIF — ☀" at center';
    expect(decodeShare(encodeShare(source))).toBe(source);
  });

  it("rejects malformed share payloads", () => {
    expect(() => decodeShare("bad!")).toThrow("Invalid share payload");
    expect(() => readHashSource("#p=bad!")).toThrow("Invalid share payload");
  });

  it("creates hash share URLs and reads hash source", () => {
    const source = "canvas 10 10";
    const link = shareUrl("https://example.test/playground?mode=local#old", source);
    expect(link).toBe(`https://example.test/playground?mode=local#p=${encodeShare(source)}`);
    expect(readHashSource(new URL(link).hash)).toBe(source);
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
});
