import { readFileSync, readdirSync } from "node:fs";
import { describe, expect, it } from "vitest";

describe("Phase 6 documentation website", () => {
  it("has every required page and playground navigation", () => {
    const source = readFileSync(new URL("../website/src/main.ts", import.meta.url), "utf8");
    for (const page of ["install", "tutorial", "reference", "stdlib", "errors", "cookbook"]) {
      expect(source).toContain(`${page}:`);
    }
    expect(source).toContain('href="${import.meta.env.BASE_URL}playground/"');
  });
  it("contains at least 30 standalone example programs", () => {
    const examples = readdirSync(new URL("../examples/", import.meta.url))
      .filter((file) => file.endsWith(".lfx") && file !== "brand.lfx");
    expect(examples.length).toBeGreaterThanOrEqual(30);
  });
});
